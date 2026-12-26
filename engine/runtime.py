import os
import threading
import time
from functools import lru_cache
from pathlib import Path

import tiktoken

ROOT = Path(".local")
MODEL = ROOT / "model/model_quint8_avx2.onnx"
os.environ["TIKTOKEN_CACHE_DIR"] = str(ROOT.absolute() / "tokens")


@lru_cache(maxsize=5)
def tokenizer(profile: str):
    if profile in {"DeepSeek", "Qwen", "Llama"}:
        path = ROOT / profile / "tokenizer.json"
        if path.exists():
            from tokenizers import Tokenizer

            tok = Tokenizer.from_file(str(path))
            tok.no_padding()
            tok.no_truncation()
            return (
                profile,
                True,
                lambda s: len(tok.encode(s, add_special_tokens=False).ids),
            )
    cache = ROOT / "tokens/fb374d419588a4632f3f557e76b4b70aebbca790"
    if cache.exists():
        enc = tiktoken.get_encoding("o200k_base")
        return (
            "o200k_base",
            profile == "OpenAI o200k",
            lambda s: len(enc.encode_ordinary(s)),
        )
    return "utf8/4", False, lambda s: (len(s.encode()) + 3) // 4


class NLI:
    def __init__(self):
        self.session = None
        self.lock = threading.Lock()
        self.timer = None
        self.load_ms = 0.0

    def unload(self):
        with self.lock:
            self.session = None

    def score(self, a: str, b: str) -> float:
        import numpy as np
        import onnxruntime as ort
        from tokenizers import Tokenizer

        with self.lock:
            if self.session is None:
                start = time.perf_counter()
                options = ort.SessionOptions()
                options.intra_op_num_threads = int(os.getenv("COMPRESIX_THREADS", "2"))
                self.tok = Tokenizer.from_file(str(MODEL.with_name("tokenizer.json")))
                providers = ["CPUExecutionProvider"]
                if (
                    os.getenv("COMPRESIX_CUDA") == "1"
                    and "CUDAExecutionProvider" in ort.get_available_providers()
                ):
                    providers.insert(
                        0, ("CUDAExecutionProvider", {"gpu_mem_limit": 1024**3})
                    )
                self.session = ort.InferenceSession(
                    str(MODEL), options, providers=providers
                )
                self.load_ms = (time.perf_counter() - start) * 1000
            if self.timer:
                self.timer.cancel()
            self.timer = threading.Timer(
                float(os.getenv("COMPRESIX_IDLE", "300")), self.unload
            )
            self.timer.daemon = True
            self.timer.start()
            ids = np.array(
                [self.tok.encode(a, b).ids, self.tok.encode(b, a).ids], dtype=np.int64
            )
            if ids.shape[1] > 512:
                return 0
            logits = self.session.run(
                None, {"input_ids": ids, "attention_mask": np.ones_like(ids)}
            )[0]
            p = np.exp(logits - logits.max(axis=1, keepdims=True))
            return float((p[:, 1] / p.sum(axis=1)).min())


nli = NLI()
