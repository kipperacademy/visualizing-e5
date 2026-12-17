"""Check that the Vercel API is stateless and cannot access a local session."""

from base64 import b64decode
from struct import iter_unpack

import pytest
from fastapi.testclient import TestClient

from engine import MAX_UPDATES, Experiment


def decode_matrix(encoded, columns):
    rows = iter_unpack(f"<{columns}f", b64decode(encoded, validate=True))
    return [list(row) for row in rows]


def test_compact_guided_training(monkeypatch):
    from api import index

    monkeypatch.setattr(index, "engine", Experiment())
    with TestClient(index.app, headers={"accept-encoding": "gzip"}) as client:
        for stage in ("pretrain", "finetune"):
            for updates in (0, 1, MAX_UPDATES):
                path = f"/api/training/{stage}?updates={updates}"
                original = client.get(path)
                compact = client.get(path + "&encoding=f32le")
                assert compact.status_code == original.status_code == 200
                assert compact.headers["cache-control"] == original.headers["cache-control"]
                assert "public" in compact.headers["cache-control"]
                assert compact.headers["content-encoding"] == original.headers["content-encoding"] == "gzip"
                # TestClient decompresses .content; Content-Length is the actual compressed body.
                assert int(compact.headers["content-length"]) < 0.6 * int(original.headers["content-length"])
                assert len(compact.content) < 0.4 * len(original.content)

                result = compact.json()
                assert result.pop("encoding") == "f32le"
                for trace in result["traces"]:
                    trace["hidden"] = decode_matrix(trace["hidden"], len(trace["vector"]))
                    n = len(trace["tokens"])
                    trace["attention"] = [decode_matrix(layer, n) for layer in trace["attention"]]
                assert result == original.json()

        assert client.get("/api/training/pretrain?encoding=f32le&updates=-1").status_code == 422
        assert client.get("/api/training/other?encoding=f32le").status_code == 422


def test_public_exercise(monkeypatch):
    from api import index

    # Use the same pinned checkpoint from the local cache, not the deployment bundle.
    monkeypatch.setattr(index, "engine", Experiment())
    with TestClient(index.app) as client:
        assert client.get("/api/full/models").status_code == 404
        assert client.post("/api/full/download", json={"name": "voices"}).status_code == 404
        assert client.post("/api/exercise", json={"lr": 0.2}).status_code == 422
        assert client.post("/api/exercise", json={"lr": 0.001, "steps": 25}).status_code == 422
        body = {"query": "Qual é a capital do Brasil?", "passages": ["Brasília", "Paris"]}
        assert client.post("/api/inference", json={**body, "checkpoint": "x"}).status_code == 422
        before = client.post("/api/inference", json=body)
        assert "no-store" in before.headers["cache-control"]
        result = client.post("/api/exercise", json={"lr": 0.0001})
        assert "no-store" in result.headers["cache-control"]
        steps = result.json()
        assert len(steps) == 20
        for i, step in enumerate(steps):
            assert step["step"] == i + 1 and step["phase"] == "update"
            assert step["trainable"] == 117505920
            trace = step["trace"]
            assert trace["epoch"] == i // 2 + 1 and trace["batch"] == i % 2 + 1
            assert len(trace["norms"]) == 13
            assert trace["loss"] == pytest.approx(sum(trace["terms"]) / 4)
            sample = trace["sample"]
            assert sample["after"] == pytest.approx(sample["before"] - 0.0001 * sample["grad"])
        assert client.post("/api/inference", json=body).json() == before.json()
