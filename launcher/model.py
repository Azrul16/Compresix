"""Explicit installation only. Never downloads during inference."""

import argparse
import hashlib
import os
from pathlib import Path
from urllib.request import urlretrieve

root = Path(".local/model")
base = "https://huggingface.co/cross-encoder/nli-MiniLM2-L6-H768/resolve/b95119ce93d3e065de6214e38cd4a97b0f2f2c6d/"
files = {
    "config.json": "8b0e41caff7567c0f53e6983f35591c3dec59507c9173ab125c5823394fb57f3",
    "tokenizer.json": "82139106e603ee4e1d5bc99d056ccbed5a92bc24848b1b5a7137c26e00d0dbf6",
    "onnx/model_quint8_avx2.onnx": "44391a5241a62e0083c1a8899a71e69a092b95aea5ba89e14062925468eceac7",
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["install", "remove", "status", "tokens"])
    action = parser.parse_args().action
    if action == "tokens":
        import tiktoken

        os.environ["TIKTOKEN_CACHE_DIR"] = str(root.parent.absolute() / "tokens")
        tiktoken.get_encoding("o200k_base")
        return
    root.mkdir(parents=True, exist_ok=True)
    for name, digest in files.items():
        target = root / Path(name).name
        if action == "remove":
            target.unlink(missing_ok=True)
            continue
        if action == "install" and not target.exists():
            tmp = target.with_suffix(".part")
            urlretrieve(base + name, tmp)
            with tmp.open("rb") as f:
                if hashlib.file_digest(f, "sha256").hexdigest() != digest:
                    raise ValueError("Unexpected download")
            tmp.replace(target)
        if target.exists():
            with target.open("rb") as f:
                if hashlib.file_digest(f, "sha256").hexdigest() != digest:
                    raise ValueError("Unexpected model file")
            print(name, target.stat().st_size)
        else:
            print(name, "absent")


if __name__ == "__main__":
    main()
