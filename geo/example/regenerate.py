"""Measure the first public pre-training query, before and after one update."""

import hashlib
import json
from pathlib import Path

from huggingface_hub import try_to_load_from_cache

from engine import EXAMPLES, MODEL, REVISION, ROOT, Experiment

STAGE = "pretrain"


def measure():
    # A local directory disables Experiment's Hub fallback even on a partial cache.
    weights = try_to_load_from_cache(MODEL, "model.safetensors", revision=REVISION)
    if not isinstance(weights, str):
        raise FileNotFoundError(f"Cache required for {MODEL} at {REVISION}")
    lab = Experiment(model_dir=Path(weights).parent)
    before = lab.training(STAGE, 0)
    after = lab.training(STAGE, 1)

    def snapshot(run):
        scores = run["scores"][0]
        return {
            "updates": len(run["training"]["history"]) - 1,
            "scores": scores,
            "rank": 1 + sum(score > scores[0] for score in scores),
        }

    # Identify the actual implementation even when the checkout contains local edits.
    return {
        "codeRef": "sha256:" + hashlib.sha256((ROOT / "engine.py").read_bytes()).hexdigest(),
        "model": MODEL,
        "revision": REVISION,
        "tokenizer": type(lab.tokenizer).__name__,
        "stage": STAGE,
        "optimizer": "SGD",
        "learningRate": after["training"]["lr"],
        "trainableLayer": lab.encoder.config.num_hidden_layers,
        "temperature": after["training"]["temperature"],
        "metric": "cosine similarity",
        "pairs": EXAMPLES[STAGE],
        "before": snapshot(before),
        "after": snapshot(after),
    }


if __name__ == "__main__":
    result = measure()
    Path(__file__).with_name("result.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8"
    )
