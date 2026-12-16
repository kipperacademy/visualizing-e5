"""Public training splits. Only explicit downloads touch the network."""

import gzip
import hashlib
import json
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory

import requests


@dataclass(frozen=True)
class Corpus:
    name: str
    task: str
    pairs: int
    size: int
    source: str
    url: str
    sha256: str


PARALLEL = "https://huggingface.co/datasets/sentence-transformers/parallel-sentences"
CORPORA = {
    "voices": Corpus(
        "Global Voices",
        "Translation · EN → PT",
        71489,
        7129982,
        PARALLEL,
        "https://huggingface.co/datasets/sentence-transformers/parallel-sentences/resolve/767e169873643dc102321cbb83bf5798efdc7d0f/GlobalVoices/GlobalVoices-en-pt-train.tsv.gz",
        "782519118784b30677533a7dc67b17eaab6b27a11f3ff426304429116fc96d1f",
    ),
    "tatoeba": Corpus(
        "Tatoeba",
        "Translation · EN → ES",
        179702,
        5380836,
        PARALLEL,
        "https://huggingface.co/datasets/sentence-transformers/parallel-sentences/resolve/767e169873643dc102321cbb83bf5798efdc7d0f/Tatoeba/Tatoeba-en-es-train.tsv.gz",
        "7bcb9d46b80483703add0e7ff77b4342f56588aeee54c80b2d025d82f36aba1e",
    ),
    "squad": Corpus(
        "SQuAD 1.1",
        "Question → paragraph · EN",
        87599,
        30288272,
        "https://rajpurkar.github.io/SQuAD-explorer/",
        "https://rajpurkar.github.io/SQuAD-explorer/dataset/train-v1.1.json",
        "3527663986b8295af4f7fcdff1ba1ff3f72d07d61a20f487cb238a6ef92fd955",
    ),
    "nli": Corpus(
        "AllNLI",
        "Entailment · EN",
        314315,
        40794454,
        "https://huggingface.co/datasets/sentence-transformers/all-nli",
        "https://public.ukp.informatik.tu-darmstadt.de/reimers/sentence-transformers/datasets/AllNLI.tsv.gz",
        "60abeaa8f94820954297520a759e677cce6931f524cf535408dee0aab5ae7b54",
    ),
}


def path_for(root: Path, key: str):
    if key not in CORPORA:
        raise ValueError("Unknown dataset.")
    return root / "data" / (key + (".json" if key == "squad" else ".tsv.gz"))


def ready(root, key):
    path = path_for(root, key)
    if not path.is_file() or path.stat().st_size != CORPORA[key].size:
        return False
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest() == CORPORA[key].sha256


def catalog(root):
    return [
        {
            "id": key,
            "name": c.name,
            "task": c.task,
            "pairs": c.pairs,
            "size": c.size,
            "source": c.source,
            "ready": ready(root, key),
        }
        for key, c in CORPORA.items()
    ]


def download(root, key):
    path = path_for(root, key)
    if ready(root, key):
        return
    corpus = CORPORA[key]
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with TemporaryDirectory(dir=path.parent) as folder:
            temp = Path(folder) / path.name
            digest = hashlib.sha256()
            with temp.open("wb") as tmp, requests.get(corpus.url, stream=True, timeout=(10, 60)) as response:
                response.raise_for_status()
                for chunk in response.iter_content(128 * 1024):
                    tmp.write(chunk)
                    digest.update(chunk)
                    if tmp.tell() > corpus.size:
                        raise ValueError("The dataset size changed. Check the source.")
            if digest.hexdigest() != corpus.sha256:
                raise ValueError("Dataset verification failed. Please retry the download.")
            temp.replace(path)
    except requests.RequestException as e:
        raise ValueError(f"Could not download {corpus.name}. Check your connection and retry.") from e


def pairs(root, key):
    if not ready(root, key):
        raise ValueError(f"Download {CORPORA[key].name} before training.")
    path = path_for(root, key)
    if key == "squad":
        with path.open(encoding="utf-8") as f:
            for article in json.load(f)["data"]:
                for paragraph in article["paragraphs"]:
                    for qa in paragraph["qas"]:
                        yield key, qa["question"], paragraph["context"]
        return
    with gzip.open(path, "rt", encoding="utf-8") as f:
        for row in f:
            cols = row.rstrip("\n").split("\t")
            if key == "nli":
                if len(cols) != 6 or cols[0] != "train" or cols[5] != "entailment":
                    continue
                cols = cols[3:5]
            # Some parallel sentences have multiple translations. Use the first.
            if len(cols) >= 2 and cols[0].strip() and cols[1].strip():
                yield key, cols[0].strip(), cols[1].strip()
