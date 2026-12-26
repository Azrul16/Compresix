import itertools
import re
import time

from .constraints import graph, repair, rewrite, verify
from .runtime import MODEL, nli, tokenizer
from .structured import minify


def compress(
    text: str,
    profile: str = "OpenAI o200k",
    minimum: int = 2,
    attempts: int = 2,
    budget: int = 500,
    variant: str = "full",
    neural: bool = True,
) -> dict:
    start = time.perf_counter()
    elapsed = lambda: 1000 * (time.perf_counter() - start)
    name, exact, count = tokenizer(profile)
    original = count(text)
    best = text
    method = "original"
    repairs = 0
    fallback = "no verified savings"
    simple = rewrite(text)
    candidates = (
        [("JSON", minify(text))]
        if text.lstrip().startswith(("[", "{"))
        else [("phrasing", simple)]
    )
    constraints = graph(text)
    risk = sum(
        bool(
            node["condition"] or node["dependencies"] or node["polarity"] == "negative"
        )
        for node in constraints
    )
    # Extract a shorter alternative only for adjacent prose instructions.
    lines = simple.split("\n")
    use_model = neural and MODEL.exists()
    if use_model and not risk and len(lines) <= 64 and "`" not in text:
        for i, (left, right) in enumerate(itertools.pairwise(lines)):
            if (
                all(
                    re.fullmatch(r"(Explain|Describe|List|Summarize) [a-z ]+\.?", x)
                    for x in (left, right)
                )
                and elapsed() < budget
                and len(left + right) < 500
                and nli.score(left, right) >= 0.95
            ):
                candidates.insert(
                    0,
                    (
                        "neural extraction",
                        "\n".join(lines[: i + 1] + lines[i + 2 :]),
                    ),
                )
                break
    if variant == "no_selection":
        candidates = candidates[:1]
    for technique, candidate in candidates:
        if elapsed() > budget:
            fallback = "timeout"
            break
        if candidate == text:
            continue
        fixed = 0
        if variant != "no_verification":
            issues = verify(text, candidate)
            if issues:
                if variant == "no_repair":
                    continue
                candidate, fixed = repair(text, candidate, attempts)
                if verify(text, candidate):
                    continue
            if use_model and candidate != text and technique != "JSON":
                if len(text + candidate) > 2200 or nli.score(text, candidate) < (
                    0.96 if risk else 0.85
                ):
                    fallback = "uncertain entailment"
                    continue
                technique += " + NLI"
        size = count(candidate)
        if elapsed() <= budget and size < count(best) and original - size >= minimum:
            best, method, repairs = candidate, technique, fixed
    final = count(best)
    return {
        "text": best,
        "original": original,
        "tokens": final,
        "saved": original - final,
        "percentage": 100 * (original - final) / max(original, 1),
        "method": method,
        "valid": variant != "no_verification",
        "repairs": repairs,
        "ms": elapsed(),
        "tokenizer": name,
        "exact": exact,
        "fallback": (fallback if elapsed() <= budget else "timeout")
        if best == text
        else None,
    }
