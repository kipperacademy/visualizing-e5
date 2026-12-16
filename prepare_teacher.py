"""Optional: regenerate the cross-encoder scores shipped with the fine-tuning lesson."""

import hashlib
import json
from pathlib import Path

import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

ROOT = Path(__file__).parent
REPO = "cross-encoder/mmarco-mMiniLMv2-L12-H384-v1"
VERSION = "1427fd652930e4ba29e8149678df786c240d8825"


def main():
    rows = json.loads((ROOT / "examples.json").read_text())["finetune"]
    tokenizer = AutoTokenizer.from_pretrained(REPO, revision=VERSION)
    model = AutoModelForSequenceClassification.from_pretrained(REPO, revision=VERSION).eval()
    # Score all positives plus both potential hard negatives for each query.
    positives = [r["passage"] for r in rows]
    pairs = [(r["query"][1], p[1]) for r in rows for p in positives + r["negatives"]]
    batch = tokenizer(pairs, padding=True, return_tensors="pt")
    with torch.no_grad():
        scores = model(**batch).logits.reshape(len(rows), -1)
    result = {
        "model": REPO,
        "revision": VERSION,
        "rows_sha256": hashlib.sha256(json.dumps(rows).encode()).hexdigest(),
        "logits": scores.tolist(),
    }
    (ROOT / "teacher.json").write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
