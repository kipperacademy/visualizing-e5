"""Serve the visualizer and its local-only model API on one port."""

from contextlib import asynccontextmanager
from threading import Lock
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints

from corpora import catalog, download
from engine import MAX_UPDATES, ROOT, Experiment
from full_training import Settings, TrainingRun, model_files, model_path, restore


@asynccontextmanager
async def lifespan(app):
    app.state.engine = Experiment()
    app.state.root = ROOT / ".e5-lab"
    app.state.run = None
    yield
    app.state.run = None


app = FastAPI(lifespan=lifespan)
model_lock = Lock()


@app.get("/api/training/{stage}")
def training(stage: Literal["pretrain", "finetune"], updates: int = Query(0, ge=0, le=MAX_UPDATES)):
    with model_lock:
        result = app.state.engine.training(stage, updates)
    return JSONResponse(result)


Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


class Inputs(BaseModel):
    checkpoint: str | None = None
    query: Text
    passages: list[Text] = Field(min_length=1, max_length=4)


@app.exception_handler(ValueError)
async def invalid_input(request, err):
    return JSONResponse({"detail": str(err)}, status_code=422)


@app.post("/api/inference")
def inference(body: Inputs):
    with model_lock:
        encoder = None
        if body.checkpoint is not None:
            encoder, _ = restore(app.state.root, app.state.engine, body.checkpoint)
            encoder.eval()
        result = app.state.engine.inference(body.query, body.passages, encoder)
    return JSONResponse(result)


class Version(BaseModel):
    version: str


class Advance(Version):
    wholeBatch: bool = False


class Selection(BaseModel):
    name: str


def current(version: str | None):
    # A single in-memory run per local server. Never apply duplicate/stale
    # requests to a different batch (e.g. two tabs, or a lost HTTP response).
    run = app.state.run
    if (run.version if run else None) != version:
        raise HTTPException(409, "The active run changed. Refresh to see the current training state.")
    return run


@app.get("/api/full")
def full_state():
    datasets = catalog(app.state.root)
    with model_lock:
        run = app.state.run
        return JSONResponse(
            {
                "datasets": datasets,
                "models": model_files(app.state.root),
                "run": run.snapshot() if run else None,
            }
        )


@app.post("/api/full/download")
def download_dataset(body: Selection):
    try:
        download(app.state.root, body.name)
    except OSError as e:
        raise HTTPException(507, "Could not write the dataset. Check free space and permissions.") from e
    return {"ready": True}


@app.post("/api/full/start")
def start(settings: Settings):
    with model_lock:
        current(None)
        app.state.run = TrainingRun.start(app.state.root, app.state.engine, settings)
        return JSONResponse(app.state.run.snapshot())


@app.post("/api/full/advance")
def advance(body: Advance):
    with model_lock:
        return JSONResponse(current(body.version).advance(body.wholeBatch))


@app.post("/api/full/discard")
def discard(body: Version):
    with model_lock:
        current(body.version)
        app.state.run = None
    return {"discarded": True}


@app.get("/api/full/models")
def checkpoints():
    return model_files(app.state.root)


@app.get("/api/full/models/{name}")
def file(name: str):
    return FileResponse(model_path(app.state.root, name), filename=name)


@app.post("/api/full/save")
def save(body: Version):
    with model_lock:
        return {"name": current(body.version).save(app.state.root)}


@app.post("/api/full/resume")
def resume(body: Selection):
    with model_lock:
        current(None)
        encoder, progress = restore(app.state.root, app.state.engine, body.name)
        app.state.run = TrainingRun(app.state.root, app.state.engine, progress, encoder)
        return JSONResponse(app.state.run.snapshot())


if (ROOT / "dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
