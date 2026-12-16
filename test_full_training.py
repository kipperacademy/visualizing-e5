"""Offline integration tests: real CPU training, synthetic tiny download, actual disk round trip."""

import gzip
import hashlib
from dataclasses import replace

import pytest
import torch
from fastapi.testclient import TestClient

from app import app
from corpora import CORPORA, path_for


@pytest.fixture
def lab(tmp_path, monkeypatch):
    data = gzip.compress("".join(f"Question {i}?\tAnswer {i}.\n" for i in range(13)).encode())
    key = "voices"
    monkeypatch.setitem(
        CORPORA, key, replace(CORPORA[key], pairs=13, size=len(data), sha256=hashlib.sha256(data).hexdigest())
    )

    class Response:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def raise_for_status(self):
            pass

        def iter_content(self, size):
            yield data

    with TestClient(app) as c:
        app.state.root = tmp_path
        monkeypatch.setattr("corpora.requests.get", lambda url, **kwargs: Response())
        yield c
        # Don't retain ~470 MB of weights in pytest's temporary directory.
        for file in (tmp_path / "models").glob("*.safetensors"):
            file.unlink()


def test_invalid_files(lab, tmp_path, monkeypatch):
    key = "voices"
    monkeypatch.setitem(CORPORA, key, replace(CORPORA[key], sha256="0" * 64))
    assert lab.post("/api/full/download", json={"name": key}).status_code == 422
    assert not path_for(tmp_path, key).exists()
    path = tmp_path / "models" / "broken.safetensors"
    path.parent.mkdir()
    path.write_bytes(b"not a checkpoint")
    assert lab.post("/api/full/resume", json={"name": path.name}).status_code == 422
    assert lab.get("/api/full").json()["run"] is None


def test_scratch_run(lab, tmp_path):
    settings = {"datasets": ["voices"], "batchSize": 4, "lr": 0.0001}
    assert lab.post("/api/full/start", json=settings).status_code == 422
    assert lab.post("/api/full/download", json={"name": "../x"}).status_code == 422
    assert lab.post("/api/full/download", json={"name": "voices"}).is_success
    assert lab.get("/api/full").json()["datasets"][0]["ready"]
    run = lab.post("/api/full/start", json=settings).json()
    assert run["phase"] == "batch" and run["batches"] == 3
    assert run["trainable"] == 117505920
    assert lab.post("/api/full/start", json=settings).status_code == 409

    engine = app.state.engine
    model = app.state.run.encoder
    assert all(p.requires_grad for p in model.parameters())
    assert model is not engine.encoder
    assert not torch.equal(
        model.encoder.layer[0].output.dense.weight, engine.encoder.encoder.layer[0].output.dense.weight
    )
    assert model.embeddings.word_embeddings.padding_idx == engine.tokenizer.pad_token_id
    params = [
        model.embeddings.word_embeddings.weight[0],
        *[g.output.dense.weight for g in model.encoder.layer],
    ]
    initial = [w.detach().clone() for w in params]

    def advance(state, whole=False):
        r = lab.post("/api/full/advance", json={"version": state["version"], "wholeBatch": whole})
        assert r.status_code == 200, r.text[:150]
        return r.json()

    def discard(state):
        assert lab.post("/api/full/discard", json={"version": state["version"]}).is_success

    words = model.embeddings.word_embeddings.weight
    inputs = app.state.run.inputs
    used = inputs.input_ids[inputs.attention_mask.bool()].unique()
    untouched = words[engine.tokenizer.pad_token_id].detach().clone()
    first = run["version"]
    for phase in ["encode", "loss", "backward", "update"]:
        run = advance(run)
        assert run["phase"] == phase and run["step"] == int(phase == "update")
        if phase != "update":
            assert all(torch.equal(a, b) for a, b in zip(initial, params))
        if phase == "backward":
            # Repeated tokens (including <s> in every text) must have one summed
            # gradient each. Rows absent from the batch have no SGD step.
            grad = words.grad
            assert grad.is_sparse and grad.is_coalesced()
            assert torch.equal(grad.indices()[0], used)
            expected_words = words.detach()[used] - settings["lr"] * grad.values()
    torch.testing.assert_close(words.detach()[used], expected_words)
    assert torch.equal(words[engine.tokenizer.pad_token_id], untouched)
    assert lab.post("/api/full/advance", json={"version": first}).status_code == 409
    assert all(not torch.equal(a, b) for a, b in zip(initial, params))
    trace = run["trace"]
    assert len(trace["norms"]) == 13 and min(trace["norms"]) > 0
    sample = trace["sample"]
    assert sample["after"] == pytest.approx(sample["before"] - settings["lr"] * sample["grad"])
    logp = (torch.tensor(trace["scores"]) / trace["temperature"]).log_softmax(1)
    torch.testing.assert_close(-logp.diagonal(), torch.tensor(trace["terms"]))
    assert trace["loss"] == pytest.approx(sum(trace["terms"]) / 4)
    assert lab.get("/api/full").json()["run"]["history"] == [trace["loss"]]

    saved = lab.post("/api/full/save", json={"version": run["version"]}).json()["name"]
    assert lab.get("/api/full/models").json() == [saved]
    path = tmp_path / "models" / saved
    assert path.stat().st_size > 470_000_000
    download = lab.get(f"/api/full/models/{saved}", headers={"Range": "bytes=0-127"})
    assert download.status_code == 206
    with path.open("rb") as file:
        assert download.content == file.read(128)
    body = {"query": "hello", "passages": ["world", "olá"]}
    original = lab.post("/api/inference", json=body).json()["scores"]
    model.eval()
    expected = engine.inference(body["query"], body["passages"], model)["scores"]
    model.train()
    assert expected != original
    next_step = advance(run, True)
    discard(next_step)
    # Inference must work even if the student no longer has the dataset.
    path_for(tmp_path, "voices").unlink()
    assert lab.post("/api/inference", json={**body, "checkpoint": saved}).json()["scores"] == expected
    assert lab.post("/api/full/resume", json={"name": saved}).status_code == 422
    assert lab.post("/api/full/download", json={"name": "voices"}).is_success
    assert lab.post("/api/inference", json=body).json()["scores"] == original
    assert lab.post("/api/full/resume", json={"name": "../" + saved}).status_code == 422
    resumed = lab.post("/api/full/resume", json={"name": saved}).json()
    assert resumed["history"] == [trace["loss"]]
    repeated = advance(resumed, True)
    assert repeated["step"] == 2 and repeated["trace"] == next_step["trace"]
    epoch2 = advance(advance(repeated, True), True)
    assert epoch2["trace"]["epoch"] == 2 and epoch2["trace"]["batch"] == 1
    discard(epoch2)
