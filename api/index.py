"""Public, stateless lessons. Never import or expose the local training server."""

import os
from base64 import b64encode
from itertools import chain
from struct import pack
from threading import Lock
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from starlette.middleware.gzip import GZipMiddleware

os.environ.setdefault("HF_HOME", "/tmp/huggingface")
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

from engine import MAX_UPDATES, ROOT, Experiment
from full_training import Settings, TrainingRun

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(GZipMiddleware, minimum_size=2048, compresslevel=2)
lock = Lock()
exercise_slot = Lock()
engine = None


def model():
    global engine
    if engine is None:
        engine = Experiment(ROOT / "web-model")
    return engine


def encode_matrix(matrix: list[list[float]]) -> str:
    # The checkpoint emits float32. Keep row-major order and omit padded tokens as in traces().
    count = len(matrix) * len(matrix[0])
    return b64encode(pack(f"<{count}f", *chain.from_iterable(matrix))).decode("ascii")


@app.get("/api/training/{stage}")
def training(
    stage: Literal["pretrain", "finetune"],
    updates: int = Query(0, ge=0, le=MAX_UPDATES),
    encoding: Literal["f32le"] | None = None,
):
    with lock:
        result = model().training(stage, updates)
    if encoding == "f32le":
        result["encoding"] = encoding
        for trace in result["traces"]:
            trace["hidden"] = encode_matrix(trace["hidden"])
            trace["attention"] = [encode_matrix(layer) for layer in trace["attention"]]
    return JSONResponse(result, headers={"Cache-Control": "public, max-age=300, s-maxage=86400"})


Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


class Inputs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    query: Text
    passages: list[Text] = Field(min_length=1, max_length=4)


@app.post("/api/inference")
def inference(body: Inputs):
    headers = {"Cache-Control": "private, no-store"}
    try:
        with lock:
            result = model().inference(body.query, body.passages)
    except ValueError as e:
        return JSONResponse({"detail": str(e)}, status_code=422, headers=headers)
    return JSONResponse(result, headers=headers)


class Exercise(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lr: Literal[0.0001, 0.0005, 0.001]


@app.post("/api/exercise")
def exercise(body: Exercise):
    # One bounded job per request. A new encoder and seed are private to this
    # request, never a shared session, and no files are downloaded or saved.
    settings = Settings(datasets=["examples"], batchSize=4, lr=body.lr)
    if not exercise_slot.acquire(blocking=False):
        raise HTTPException(429, "The training CPU is busy. Try again in a few seconds.")
    try:
        with lock:
            run = TrainingRun.start(None, model(), settings)
            steps = [run.advance(True) for _ in range(20)]
            del run
        return JSONResponse(steps, headers={"Cache-Control": "private, no-store"})
    finally:
        exercise_slot.release()
