"""Offline synthetic smoke benchmark. No model responses or billing inferred."""

import csv
import json
import math
import random
import re
import statistics
import subprocess
import time
from collections import Counter
from pathlib import Path

import psutil

from datasets.generate import examples
from engine.constraints import NEG, NUM, repair, verify
from engine.pipeline import compress
from engine.runtime import MODEL, nli, tokenizer

cases = {
    "ordinary": "I would like you to create an application",
    "coding": "I would like you to explain this function.\n```python\ndef f(x):\n    return x+1\n```",
    "spec": "\n".join(
        f"I would like you to describe component {i}.\nNever delete file_{i}."
        for i in range(25)
    ),
    "json": json.dumps([{"name": "Ada", "city": "London"}] * 8, indent=2),
    "logs": "\n".join(["ERROR database unavailable"] * 8),
    "conditional": "If offline, never retry.\nOtherwise retry 3 times.",
    "mixed": "বাংলায় উত্তর দিন। Use Python 3.12.",
    "negation": "Do not use JWT. Use session authentication instead.",
    "duplicate": "Explain cats.\nExplain cats.",
    "extended": "It would be helpful if you could describe the architecture.",
}


def percentile(data: list, p: float):
    return sorted(data)[math.ceil(len(data) * p) - 1]


def main():
    output = Path("results")
    output.mkdir(exist_ok=True)
    prompts = list(cases.values()) * 5
    name, exact, count = tokenizer("OpenAI o200k")
    if not exact:
        raise RuntimeError("Install o200k assets first")
    basic = json.loads(
        subprocess.check_output(
            ["node", "benchmarks/basic.mjs"], input=json.dumps(prompts).encode()
        )
    )
    rows = []
    proc = psutil.Process()
    if MODEL.exists():
        nli.score("Explain clouds.", "Explain clouds.")
    summary = []
    for method in [
        "original",
        "Basic",
        "rules",
        "no_verification",
        "no_repair",
        "no_selection",
        "full",
    ]:
        start = time.perf_counter()
        proc.cpu_percent()
        runs = []
        for i, text in enumerate(prompts):
            if method == "Basic":
                r = basic[i]
            elif method == "original":
                r = {"text": text, "ms": 0, "repairs": 0}
            else:
                r = compress(text, variant=method, neural=method != "rules")
            candidate = r["text"]
            source = count(text)
            final = count(candidate)
            row = {
                "category": list(cases)[i % len(cases)],
                "repeat": i // len(cases),
                "method": method,
                "original": source,
                "final": final,
                "saved": source - final,
                "ms": r["ms"],
                "repairs": r["repairs"],
                "unchanged": candidate == text,
                "numbers": re.findall(NUM, text) == re.findall(NUM, candidate),
                "negation": re.findall(NEG, text, re.IGNORECASE)
                == re.findall(NEG, candidate, re.IGNORECASE),
                "python_rss_mb": proc.memory_info().rss / 1e6,
            }
            rows.append(row)
            runs.append(row)
        cpu = proc.cpu_percent()
        times = [r["ms"] for r in runs]
        # Resample paired case deltas, never repeated timings as independent prompts.
        rng = random.Random(42)
        diffs = [r["saved"] for r in runs[: len(cases)]]
        boot = [statistics.mean(rng.choices(diffs, k=len(diffs))) for _ in range(2000)]
        summary.append(
            {
                "method": method,
                "reduction_pct": round(
                    100
                    * sum(r["saved"] for r in runs)
                    / sum(r["original"] for r in runs),
                    2,
                ),
                "mean_saved_ci95": [percentile(boot, 0.025), percentile(boot, 0.975)],
                "p50_ms": round(statistics.median(times), 3),
                "p95_ms": round(percentile(times, 0.95), 3),
                "unchanged": sum(r["unchanged"] for r in runs),
                "python_cpu_pct": cpu,
                "wall_s": time.perf_counter() - start,
            }
        )
    synthetic = Counter()
    for example in examples():
        if example["split"] != "test":
            continue
        a, b = example["original"], example["candidate"]
        errors = verify(a, b)
        synthetic["cases"] += 1
        synthetic["correct"] += int((not errors) == example["expected"])
        if not example["expected"]:
            synthetic["negative"] += 1
            synthetic["gold_repairs"] += int(repair(a, b)[0] == example["gold"])
    report = {
        "tokenizer": name,
        "model": MODEL.exists(),
        "load_ms": nli.load_ms,
        "verification": synthetic,
        "summary": summary,
        "rows": rows,
    }
    (output / "metrics.json").write_text(json.dumps(report, indent=2))
    with (output / "metrics.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    md = [
        "# Synthetic local smoke test",
        "",
        "10 cases × 5 warm runs. Basic enables compact representations. CI resamples paired token differences versus unchanged input. No downstream accuracy or billing measurements.",
        "",
        f"Model installed {MODEL.exists()}. Session initialization {nli.load_ms:.1f} ms. Held-out mutation counts {dict(synthetic)}.",
        "",
        "| Method | Input reduction % | Mean tokens saved 95% CI | p50 ms | p95 ms | Unchanged / 50 |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for r in summary:
        md.append(
            "| {method} | {reduction_pct} | {mean_saved_ci95} | {p50_ms} | {p95_ms} | {unchanged} |".format(
                **r
            )
        )
    (output / "report.md").write_text("\n".join(md) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
