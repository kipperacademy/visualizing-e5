"""Bundle the public checkpoint at deployment time, not on a visitor's first request."""

from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

REVISION = "614241f622f53c4eeff9890bdc4f31cfecc418b3"
FILES = {
    "config.json": "69137736cab8b8903a07fe8afaafdda25aac55415a12a55d1bffa9f581abf959",
    "tokenizer_config.json": "a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b",
    "special_tokens_map.json": "d05497f1da52c5e09554c0cd874037a083e1dc1b9cfd48034d1c717f1afc07a7",
    "tokenizer.json": "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
    "model.safetensors": "1a55775f53449dac10a2bcbc312469fac40b96d53198c407081a831f81c98477",
}
DIR = Path("web-model")


def download(name):
    url = f"https://huggingface.co/intfloat/multilingual-e5-small/resolve/{REVISION}/{name}"
    digest = sha256()
    path = DIR / name
    with urlopen(url, timeout=90) as response, path.open("wb") as out:
        while chunk := response.read(1024 * 1024):
            digest.update(chunk)
            out.write(chunk)
    if digest.hexdigest() != FILES[name]:
        raise ValueError(f"Bad checksum for {name}")
    print(f"Verified {name}")


if __name__ == "__main__":
    DIR.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as workers:
        list(workers.map(download, FILES))
