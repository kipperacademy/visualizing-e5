"""Replay the public score row without overwriting the checked-in evidence."""

import json
from pathlib import Path

import pytest

from geo.example.regenerate import measure

RESULT = Path(__file__).resolve().parents[3] / "geo/example/result.json"


def test_public_pretrain_scores_and_ranks():
    expected = json.loads(RESULT.read_text(encoding="utf-8"))
    actual = measure()
    assert actual["pairs"][0] == {
        "query": ["EN", "Why is the sky blue?"],
        "passage": ["ES", "La atmósfera dispersa más la luz azul que la roja."],
    }
    for updates, key in enumerate(("before", "after")):
        replay = actual.pop(key)
        recorded = expected.pop(key)
        assert replay["updates"] == recorded["updates"] == updates
        assert replay["rank"] == recorded["rank"] == 3
        assert replay["scores"] == pytest.approx(recorded["scores"], abs=1e-5, rel=0)
        for scores in (replay["scores"], recorded["scores"]):
            assert len(scores) == 4
            assert scores[1] > scores[2] > scores[0] > scores[3]
    assert actual == expected
