"""One local, resumable scratch run. Each phase does real work on the same batch."""

import math
import random
import secrets
from copy import deepcopy
from datetime import datetime
from pathlib import Path
from uuid import uuid4

import torch
from pydantic import BaseModel, Field, FiniteFloat, field_validator
from safetensors import SafetensorError, safe_open
from safetensors.torch import load_model, save_file
from transformers import BertModel

from corpora import CORPORA, pairs
from engine import EXAMPLES, MODEL, REVISION, TEMPERATURE, TOKEN_LIMIT, objective, pool


class Settings(BaseModel):
    datasets: list[str] = Field(min_length=1, max_length=len(CORPORA))
    batchSize: int = Field(ge=2, le=16)
    lr: float = Field(gt=0, le=0.001)

    @field_validator("datasets")
    @classmethod
    def distinct_sources(cls, keys):
        if keys == ["examples"]:
            return keys
        if not set(keys) <= CORPORA.keys() or len(set(keys)) != len(keys):
            raise ValueError("Select distinct datasets from the catalog.")
        return keys


class Progress(BaseModel):
    settings: Settings
    seed: int = Field(ge=0, lt=2**32)
    history: list[FiniteFloat] = Field(default_factory=list)


def new_encoder(engine, seed):
    # Copy architecture only, never the released weights. The tokenizer's actual
    # pad id is 1; 0 is <s> and should receive gradients. Mean pooling needs no CLS head.
    config = deepcopy(engine.encoder.config)
    config.pad_token_id = engine.tokenizer.pad_token_id
    with torch.random.fork_rng(devices=[]):
        torch.random.default_generator.manual_seed(seed)
        return BertModel(config, add_pooling_layer=False).train()


def model_files(root: Path):
    return sorted(
        (p.name for p in (root / "models").glob("*.safetensors") if p.is_file() and not p.is_symlink()),
        reverse=True,
    )


def model_path(root, name):
    if name not in model_files(root):
        raise ValueError("Checkpoint not found in .e5-lab/models/.")
    return root / "models" / name


def restore(root, engine, name):
    path = model_path(root, name)
    try:
        with safe_open(path, framework="pt", device="cpu") as f:
            meta = f.metadata() or {}
            if meta.get("e5_lab") != "1" or meta.get("revision") != REVISION:
                raise ValueError("Incompatible E5 Lab checkpoint.")
            progress = Progress.model_validate_json(meta["progress"])
        encoder = new_encoder(engine, progress.seed)
        load_model(encoder, path, strict=True)
        return encoder, progress
    except (SafetensorError, ValueError, KeyError, RuntimeError, OSError) as e:
        raise ValueError("Invalid checkpoint. Select a model saved by Full training.") from e


class TrainingRun:
    def __init__(self, root, engine, progress, encoder=None):
        self.progress = progress
        self.settings = progress.settings
        self.tokenizer = engine.tokenizer
        if self.settings.datasets == ["examples"]:
            self.data = [
                ("Lab examples", pair["query"][1], pair["passage"][1])
                for stage in EXAMPLES.values()
                for pair in stage
            ]
        else:
            self.data = [
                (CORPORA[key].name, q, p) for key in self.settings.datasets for _, q, p in pairs(root, key)
            ]
        self.batches = len(self.data) // self.settings.batchSize
        if not self.batches:
            raise ValueError("Not enough pairs for one batch.")
        self.encoder = new_encoder(engine, progress.seed) if encoder is None else encoder.train()
        # Plain SGD never changes unused vocabulary rows. Avoid building and scanning
        # a dense 250,037 × 384 gradient for a few hundred token IDs per batch.
        self.encoder.embeddings.word_embeddings.sparse = True
        self.trainable = sum(w.numel() for w in self.encoder.parameters() if w.requires_grad)
        self.version = uuid4().hex
        self.epoch = 0
        self._batch()

    @classmethod
    def start(cls, root, engine, settings):
        return cls(root, engine, Progress(seed=secrets.randbits(32), settings=settings))

    def _batch(self):
        n = self.settings.batchSize
        epoch, index = divmod(len(self.progress.history), self.batches)
        if self.epoch != epoch + 1:
            self.epoch = epoch + 1
            self.order = list(range(len(self.data)))
            random.Random(self.progress.seed + epoch).shuffle(self.order)
        rows = [self.data[i] for i in self.order[index * n : (index + 1) * n]]
        texts = [prefix + row[i] for i, prefix in [(1, "query: "), (2, "passage: ")] for row in rows]
        self.inputs = self.tokenizer(
            texts, padding=True, truncation=True, max_length=TOKEN_LIMIT, return_tensors="pt"
        )
        self.trace = {
            "epoch": self.epoch,
            "batch": index + 1,
            "rows": [{"source": name, "query": q, "passage": p} for name, q, p in rows],
            "tokens": [
                self.tokenizer.convert_ids_to_tokens(ids[mask.bool()].tolist())
                for ids, mask in zip(self.inputs.input_ids, self.inputs.attention_mask)
            ],
        }
        self.phase = "batch"

    def _encode(self):
        # Make training dropout repeatable at a checkpoint boundary, independently
        # of inference requests and any intervening steps in the other lessons.
        with torch.random.fork_rng(devices=[]):
            torch.random.default_generator.manual_seed(self.progress.seed + len(self.progress.history))
            hidden = self.encoder(**self.inputs).last_hidden_state
        _, vectors = pool(hidden, self.inputs.attention_mask)
        q, p = vectors.chunk(2)
        self.scores = q @ p.T
        self.trace.update(vectors=vectors.detach().tolist(), scores=self.scores.detach().tolist())
        self.phase = "encode"

    def _loss(self):
        self.loss, metrics = objective(self.scores, None)
        self.trace.update(
            loss=metrics["loss"],
            probabilities=metrics["probabilities"],
            temperature=TEMPERATURE,
            terms=metrics["terms"],
        )
        self.phase = "loss"

    def _backward(self):
        self.encoder.zero_grad(set_to_none=True)
        self.loss.backward()
        # Sum repeated tokens before computing the norm and applying SGD once per row.
        words = self.encoder.embeddings.word_embeddings.weight
        words.grad = words.grad.coalesce()
        groups = [self.encoder.embeddings, *self.encoder.encoder.layer]
        norms = [torch.stack([p.grad.norm() for p in g.parameters()]).norm().item() for g in groups]
        if not all(map(math.isfinite, norms)):
            raise ValueError("Non-finite gradients. Start again with a lower learning rate.")
        # Inspect one real coordinate of the first block's output projection.
        weight = self.encoder.encoder.layer[0].output.dense.weight
        self.coord = divmod(weight.grad.abs().argmax().item(), weight.shape[1])
        self.trace.update(
            norms=norms,
            sample={
                "coord": self.coord,
                "before": weight[self.coord].item(),
                "grad": weight.grad[self.coord].item(),
            },
        )
        del self.loss, self.scores
        self.phase = "backward"

    @torch.no_grad()
    def _update(self):
        # Plain SGD has no momentum or per-weight optimizer state to serialize.
        for w in self.encoder.parameters():
            w.add_(w.grad, alpha=-self.settings.lr)
        self.encoder.zero_grad(set_to_none=True)
        self.trace["sample"]["after"] = self.encoder.encoder.layer[0].output.dense.weight[self.coord].item()
        self.progress.history.append(self.trace["loss"])
        self.phase = "update"

    def advance(self, whole_batch):
        transitions = {
            "batch": self._encode,
            "encode": self._loss,
            "loss": self._backward,
            "backward": self._update,
            "update": self._batch,
        }
        while True:
            transitions[self.phase]()
            self.version = uuid4().hex
            if not whole_batch or self.phase == "update":
                return self.snapshot(include_history=False)

    def snapshot(self, include_history=True):
        result = {
            "settings": self.settings.model_dump(),
            "trainable": self.trainable,
            "version": self.version,
            "step": len(self.progress.history),
            "batches": self.batches,
            "phase": self.phase,
            "trace": self.trace,
        }
        if include_history:
            result["history"] = self.progress.history
        return result

    def save(self, root):
        folder = root / "models"
        name = f"e5-{datetime.now():%Y%m%d-%H%M%S}-{uuid4().hex[:6]}-step-{len(self.progress.history)}.safetensors"
        tmp = folder / (name + ".tmp")
        try:
            folder.mkdir(parents=True, exist_ok=True)
            save_file(
                self.encoder.state_dict(),
                tmp,
                metadata={
                    "e5_lab": "1",
                    "model": MODEL,
                    "revision": REVISION,
                    "progress": self.progress.model_dump_json(),
                },
            )
            tmp.replace(folder / name)
        except (OSError, SafetensorError) as e:
            raise ValueError(
                "Could not save the model. Check permissions and free disk space (~470 MB)."
            ) from e
        finally:
            tmp.unlink(missing_ok=True)
        return name
