# One guided update: why is the sky blue?

Use the first `pretrain` pair in `examples.json` and the first update, not the best
step. For “Why is the sky blue?”, the Spanish match “La atmósfera dispersa más la
luz azul que la roja.” went from **0.820616 to 0.827195**, still **third of four**.
All four scores rose. Both times the sunset passage ranked first, then Moon phases,
the Spanish answer and tides. This is a training-batch illustration, not a held-out
benchmark or evidence that retrieval improved.

`result.json` records the SHA-256 of `engine.py` (`codeRef`), checkpoint, tokenizer
and settings. `pairs` lists all four training inputs as `[language, text]` for each
query and passage. `before` and `after` each contain `updates`, `scores` for the
first query in **fixture passage order** and `rank` for passage zero (one plus the
number of higher scores). These are cosines, not probabilities.

`engine.Experiment.training` starts both runs at the same pretrained revision. It
adds `query: ` and `passage: `, uses the checkpoint tokenizer, averages non-padding
hidden states and takes dot products of L2-normalized vectors. Dropout is off. The
second run applies one plain SGD step to a private copy of layer 12 using all four
pairs and in-batch InfoNCE (temperature 0.01, learning rate 0.001). The stored model
and inference are unchanged.

## Reproduce offline

From the repository root with the project environment active, use the existing
Hugging Face cache for the exact revision in `result.json` (including tokenizer and
safetensors). Missing files are an error; no downloads or model saves. The original
run used arm64 CPU, Python 3.12.13, PyTorch 2.9.1 and Transformers 4.57.6.

```sh
# Check the saved evidence first, without replacing it.
HF_HUB_OFFLINE=1 python -m pytest -q tests/geo/example
# Optional: rewrite only result.json from a clean source checkout.
HF_HUB_OFFLINE=1 python -m geo.example.regenerate
```

Regeneration fingerprints the actual engine source, including uncommitted edits. The test allows absolute cosine differences up to `1e-5` (no relative
tolerance) for CPU rounding, but requires the same ordering and ranks. Neither
command is part of the web build.
