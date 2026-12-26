import os
import re
import secrets
import threading

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from engine.constraints import graph, verify
from engine.pipeline import compress
from engine.runtime import MODEL, nli, tokenizer


class Prompt(BaseModel):
    text: str = Field(min_length=1, max_length=16000)
    profile: str = Field(default="OpenAI o200k", max_length=60)
    min: int = Field(default=2, ge=1, le=10000)
    attempts: int = Field(default=2, ge=0, le=4)
    budget: int = Field(default=500, ge=50, le=5000)


class Pair(Prompt):
    candidate: str = Field(max_length=16000)


PAIR_ORIGIN = (
    r"(?:chrome-extension://[a-p]{32}|moz-extension://[0-9a-f-]{36}|userscript)"
)


def create_app(key: str, origin: str) -> FastAPI:
    if len(key) < 32 or not re.fullmatch(PAIR_ORIGIN, origin):
        raise ValueError("Configure extension origin and pairing key")
    app = FastAPI(
        docs_url=None, redoc_url=None, openapi_url=None, redirect_slashes=False
    )
    stats = {"requests": 0, "saved": 0, "repairs": 0}
    lock = threading.Lock()

    @app.middleware("http")
    async def guard(request: Request, call_next):
        h = request.headers
        if (
            h.get("host") != "127.0.0.1:8765"
            or (
                h.get("origin") is not None
                and (
                    h["origin"] != origin
                    if origin != "userscript"
                    else not re.fullmatch(PAIR_ORIGIN, h["origin"])
                    or h["origin"] == "userscript"
                )
            )
            or not secrets.compare_digest(
                h.get("authorization", "").encode(), ("Bearer " + key).encode()
            )
        ):
            return JSONResponse({}, 403)
        if request.method == "POST":
            if (
                not h.get("content-length", "").isdigit()
                or len(h["content-length"]) > 6
                or int(h["content-length"]) > 65536
                or "transfer-encoding" in h
            ):
                return JSONResponse({}, 413)
            if h.get("content-type", "").split(";")[0] != "application/json":
                return JSONResponse({}, 415)
        return await call_next(request)

    @app.get("/v1/health")
    def health():
        return {"model": MODEL.exists(), "ready": True}

    @app.get("/v1/models")
    def models():
        return {
            "available": MODEL.exists(),
            "loaded": nli.session is not None,
            "load_ms": nli.load_ms,
        }

    @app.get("/v1/capabilities")
    def capabilities():
        return {
            "version": 1,
            "max_chars": 16000,
            "languages": ["en"],
            "nli": MODEL.exists(),
        }

    @app.get("/v1/stats")
    def reports():
        return dict(stats)

    @app.post("/v1/tokenize")
    def tokenize(p: Prompt):
        name, exact, count = tokenizer(p.profile)
        return {"tokenizer": name, "exact": exact, "tokens": count(p.text)}

    @app.post("/v1/verify")
    def check(p: Pair):
        issues = verify(p.text, p.candidate)
        return {"valid": not issues, "issues": issues, "constraints": graph(p.text)}

    @app.post("/v1/compress")
    def optimize(p: Prompt):
        if not lock.acquire(False):
            return JSONResponse({}, 429)
        try:
            result = compress(p.text, p.profile, p.min, p.attempts, p.budget)
            stats["requests"] += 1
            for k in ["saved", "repairs"]:
                stats[k] += result[k]
            return result
        except Exception:  # noqa: BLE001 - never echo model errors or prompt fragments
            return JSONResponse({"detail": "Engine unavailable"}, 503)
        finally:
            lock.release()

    return app


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        create_app(os.environ["COMPRESIX_KEY"], os.environ["COMPRESIX_ORIGIN"]),
        host="127.0.0.1",
        port=8765,
        access_log=False,
        proxy_headers=False,
        timeout_keep_alive=3,
        limit_concurrency=12,
    )
