"""Integration checks using the actual pinned checkpoint, not synthetic vectors."""

import math

import pytest
import torch
from fastapi.testclient import TestClient

from app import app
from engine import EXAMPLES, MAX_UPDATES, TEACHER


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_inference_trace(client):
    query = "What causes ocean tides?"
    passage = "Ocean tides come from the gravitational pull of the Moon and Sun."
    r = client.post("/api/inference", json={"query": query, "passages": [passage, "Café."]})
    assert r.status_code == 200
    data = r.json()
    q, p, _ = data["traces"]
    assert data["scores"][0][0] > data["scores"][0][1]
    assert data["scores"][0][0] == pytest.approx(sum(a * b for a, b in zip(q["vector"], p["vector"])))
    for t in data["traces"]:
        assert len(t["vector"]) == 384
        assert math.hypot(*t["vector"]) == pytest.approx(1)
        assert len(t["tokens"]) == len(t["hidden"]) == len(t["ids"])
        assert len(t["attention"]) == 12
        for layer in t["attention"]:
            assert len(layer) == len(t["tokens"])
            for row in layer:
                assert sum(row) == pytest.approx(1)
        mean = torch.tensor(t["hidden"]).mean(0)
        torch.testing.assert_close(mean, torch.tensor(t["mean"]))
        torch.testing.assert_close(mean / mean.norm(), torch.tensor(t["vector"]))


@pytest.mark.parametrize("stage", ["pretrain", "finetune"])
def test_training_is_replayable_and_isolated(client, stage):
    path = f"/api/training/{stage}"
    before = client.get(path).json()
    start = before["training"]
    after = client.get(path, params={"updates": 1}).json()["training"]
    assert after["history"] == [start["loss"], after["loss"]]
    assert after["loss"] < start["loss"]
    assert after["positiveHistory"][1] > start["positiveHistory"][0]
    sample = start["sample"]
    assert sample["index"] == after["sample"]["index"]
    assert after["sample"]["weight"] == pytest.approx(sample["weight"] - start["lr"] * sample["grad"])
    scores = torch.tensor(before["scores"])
    p = torch.softmax(scores / start["temperature"], dim=1)
    torch.testing.assert_close(p, torch.tensor(start["probabilities"]))
    nce = -p.diagonal().log().mean().item()
    assert nce == pytest.approx(start["nce"])
    if stage == "finetune":
        assert scores.shape == (4, 5)
        for i, result in enumerate(start["mining"]):
            win = result["winner"]
            assert max(result["scores"]) == pytest.approx(scores[i, 4].item())
            assert before["traces"][8 + i]["text"] == result["options"][win][1]
            logits = torch.tensor(TEACHER["logits"][i])[[0, 1, 2, 3, 4 + win]]
            torch.testing.assert_close(logits.softmax(0), torch.tensor(start["teacher"][i]))
        teacher = torch.tensor(start["teacher"])
        kl = (teacher * (teacher.log() - p.log())).sum(1).mean().item()
        assert start["loss"] == pytest.approx((nce + kl) / 2)
    else:
        assert scores.shape == (4, 4)
        assert start["loss"] == pytest.approx(nce)
        assert start["teacher"] is None
    # The short training forward pass must match standard inference before updates.
    pair = EXAMPLES[stage][0]
    result = client.post(
        "/api/inference", json={"query": pair["query"][1], "passages": [pair["passage"][1]]}
    ).json()
    assert before["scores"][0][0] == pytest.approx(result["scores"][0][0], abs=2e-6)
    assert client.get(path).json()["scores"] == before["scores"]


def test_limits(client):
    assert client.get(f"/api/training/pretrain?updates={MAX_UPDATES + 1}").status_code == 422
    assert client.get("/api/training/unknown").status_code == 422
    for query, passages in [(" ", ["test"]), ("test", []), ("test", ["x"] * 5), ("a " * 80, ["x"])]:
        assert client.post("/api/inference", json={"query": query, "passages": passages}).status_code == 422
