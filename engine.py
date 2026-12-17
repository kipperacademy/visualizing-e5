"""Repeatable E5 lessons and shared embedding operations."""

import hashlib
import json
import os
from copy import deepcopy
from pathlib import Path

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

import torch
import torch.nn.functional as F
from transformers import AutoModel, AutoTokenizer

ROOT = Path(__file__).parent
MODEL = "intfloat/multilingual-e5-small"
REVISION = "614241f622f53c4eeff9890bdc4f31cfecc418b3"
EXAMPLES = json.loads((ROOT / "examples.json").read_text())
TEACHER = json.loads((ROOT / "teacher.json").read_text())
TEMPERATURE = 0.01
LEARNING_RATE = 0.001
MAX_UPDATES = 12
TOKEN_LIMIT = 64


def pool(hidden, mask):
    masked = hidden.masked_fill(~mask[..., None].bool(), 0.0)
    mean = masked.sum(dim=1) / mask.sum(dim=1, keepdim=True)
    return mean, F.normalize(mean, p=2, dim=-1)


def objective(scores, teacher):
    target = torch.arange(len(scores))
    log_probs = (scores / TEMPERATURE).log_softmax(dim=1)
    nce = F.nll_loss(log_probs, target)
    kd = F.kl_div(log_probs, teacher, reduction="batchmean") if teacher is not None else None
    loss = nce if kd is None else (nce + kd) / 2
    return loss, {
        "probabilities": log_probs.detach().exp().tolist(),
        "nce": nce.item(),
        "terms": (-log_probs.detach().diagonal()).tolist(),
        "kd": kd.item() if kd is not None else None,
        "loss": loss.item(),
    }


def mine(rows, vectors):
    """Pick one hard negative per row using the initial E5 checkpoint, before updates."""
    if TEACHER["rows_sha256"] != hashlib.sha256(json.dumps(rows).encode()).hexdigest():
        raise ValueError("Examples changed. Run uv run python prepare_teacher.py first.")
    n = len(rows)
    extra = vectors[2 * n :].reshape(n, 2, -1)
    scores = torch.einsum("id,ijd->ij", vectors[:n], extra)
    winners = scores.argmax(dim=1)
    logits = torch.tensor(TEACHER["logits"])
    teacher = torch.cat([logits[:, :n], logits[:, n:].gather(1, winners[:, None])], dim=1)
    candidates = [
        {"options": row["negatives"], "scores": sim, "winner": pick}
        for row, sim, pick in zip(rows, scores.tolist(), winners.tolist())
    ]
    return candidates, 2 * n + 2 * torch.arange(n) + winners, teacher.softmax(dim=1)


class Experiment:
    def __init__(self, model_dir=None):
        torch.set_num_threads(min(torch.get_num_threads(), 4))
        # Prefer the pinned local snapshot, even without a network connection.
        for offline in [True, False]:
            try:
                args = {"revision": REVISION, "local_files_only": offline}
                self.tokenizer = AutoTokenizer.from_pretrained(model_dir or MODEL, **args)
                self.encoder = (
                    AutoModel.from_pretrained(
                        model_dir or MODEL, **args, attn_implementation="eager", use_safetensors=True
                    )
                    .eval()
                    .requires_grad_(False)
                )
                break
            except OSError:
                if model_dir or not offline:
                    raise

    def encode(self, texts, n, encoder=None):
        inputs = [("query: " if i < n else "passage: ") + t for i, (_, t) in enumerate(texts)]
        batch = self.tokenizer(inputs, padding=True, return_tensors="pt")
        if batch.input_ids.size(1) > TOKEN_LIMIT:
            raise ValueError(
                f"Shorten the longest text. This viewer supports {TOKEN_LIMIT} tokens per input, including its prefix and special tokens."
            )
        model = self.encoder if encoder is None else encoder
        out = model(**batch, output_attentions=True, output_hidden_states=True)
        return batch, out

    def training(self, stage, updates):
        rows = EXAMPLES[stage]
        n = len(rows)
        texts = [r[key] for key in ("query", "passage") for r in rows]
        texts.extend(option for row in rows for option in row.get("negatives", []))
        batch, out = self.encode(texts, n)
        mask = batch.attention_mask
        indices = torch.arange(2 * n)
        candidates, teacher = [], None
        if stage == "finetune":
            candidates, hard, teacher = mine(rows, pool(out.last_hidden_state, mask)[1])
            indices = torch.cat([indices, hard])

        # Freeze layers 1–11. Replay a few deterministic SGD updates on a private
        # layer 12, so a reset, a new browser tab or inference never sees a mutation.
        block = deepcopy(self.encoder.encoder.layer[-1]).requires_grad_(True)
        weights = list(block.parameters())
        frozen = out.hidden_states[-2][indices]
        mask = mask[indices]
        extended_mask = self.encoder.get_extended_attention_mask(mask, mask.shape)
        projection = block.output.dense.weight
        projection_idx = next(i for i, w in enumerate(weights) if w is projection)
        history = []
        positive_history = []
        for step in range(updates + 1):
            hidden, attention = block(frozen, attention_mask=extended_mask, output_attentions=True)
            means, vectors = pool(hidden, mask)
            queries = vectors[:n]
            scores = queries @ vectors[n : 2 * n].T
            if teacher is not None:
                hard_scores = (queries * vectors[2 * n :]).sum(dim=1, keepdim=True)
                scores = torch.cat([scores, hard_scores], dim=1)
            loss, metrics = objective(scores, teacher)
            history.append(loss.item())
            positive_history.append(sum(row[i] for i, row in enumerate(metrics["probabilities"])) / n)
            grads = torch.autograd.grad(loss, weights)
            # Follow the same scalar through the entire run.
            grad = grads[projection_idx]
            if step == 0:
                coord = divmod(grad.abs().argmax().item(), grad.shape[1])
            if step < updates:
                with torch.no_grad():
                    for weight, gradient in zip(weights, grads):
                        weight.add_(gradient, alpha=-LEARNING_RATE)

        metrics.update(
            {
                "history": history,
                "positiveHistory": positive_history,
                "lr": LEARNING_RATE,
                "temperature": TEMPERATURE,
                "limit": MAX_UPDATES,
                "trainable": sum(w.numel() for w in weights),
                "gradientNorm": torch.stack([g.norm() for g in grads]).norm().item(),
                "sample": {"index": coord, "weight": projection[coord].item(), "grad": grad[coord].item()},
                "teacher": teacher.tolist() if teacher is not None else None,
                "mining": candidates,
            }
        )
        attentions = [a[indices] for a in out.attentions[:-1]] + [attention.detach()]
        return {
            "scores": scores.detach().tolist(),
            "training": metrics,
            "traces": self.traces(
                texts, batch, indices, attentions, hidden.detach(), means.detach(), vectors.detach()
            ),
        }

    @torch.no_grad()
    def inference(self, query, passages, encoder=None):
        texts = [("", t) for t in [query, *passages]]
        batch, out = self.encode(texts, 1, encoder)
        hidden = out.last_hidden_state
        means, vectors = pool(hidden, batch.attention_mask)
        return {
            "scores": [(vectors[0] @ vectors[1:].T).tolist()],
            "traces": self.traces(texts, batch, range(len(texts)), out.attentions, hidden, means, vectors),
        }

    def traces(self, texts, batch, indices, attentions, hidden, means, vectors):
        # Retain the actual tokens and all 384 coordinates, never padded rows.
        mean_attention = torch.stack([a.mean(dim=1) for a in attentions], dim=1)
        traces = []
        for i, original in enumerate(indices):
            lang, text = texts[original]
            length = int(batch.attention_mask[original].sum())
            ids = batch.input_ids[original, :length].tolist()
            traces.append(
                {
                    "text": text,
                    "language": lang,
                    "tokens": self.tokenizer.convert_ids_to_tokens(ids),
                    "ids": ids,
                    "attention": mean_attention[i, :, :length, :length].tolist(),
                    "hidden": hidden[i, :length].tolist(),
                    "mean": means[i].tolist(),
                    "vector": vectors[i].tolist(),
                }
            )
        return traces
