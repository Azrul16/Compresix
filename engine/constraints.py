"""Source-aligned constraints. The full clause is authoritative."""

import itertools
import re
from difflib import SequenceMatcher

from .structured import minify

NEG = r"\b(?:no|not|never|without|cannot|don't|avoid|forbidden)\b"
COND = r"\b(?:if|unless|except|when|otherwise|until)\b"
NUM = r"\d+(?:\.\d+)*"
PREFIX = re.compile(
    r"^(?:I would like you to |Could you please |Please |I am writing to ask you to |It would be helpful if you could )(create|build|describe|explain|summarize|write|list|generate|compare|show|analyze|design|implement|use) ",
    re.IGNORECASE,
)
LOCK = re.compile(
    r"[^\x20-\x7e]|[{}<>\x60=;]|\b(?:literal|quote|repeat|verbatim|translate|exact|reproduce|unchanged|preserve|whitespace|transcribe)\b",
    re.IGNORECASE,
)


def simplify(line: str) -> str:
    if LOCK.search(line) or re.search(NEG + "|" + COND, line, re.IGNORECASE):
        return line
    return PREFIX.sub(lambda m: m[1].capitalize() + " ", line)


def clauses(text: str) -> list[str]:
    if re.search(
        r'```|~~~|"""|\n\s*[\[{<]|^\s*[\[{<]|\b(?:verbatim|translate|literal|repeat|quote|transcribe|reproduce|unchanged|preserve)\b',
        text,
        re.IGNORECASE,
    ):
        return [text]
    return re.split(r"(?<=[.!?]) (?=[A-Z])|\n", text)


def graph(text: str) -> list[dict]:
    result = []
    offset = 0
    for i, line in enumerate(clauses(text)):
        start = offset + (1 if i else 0)
        offset = start + len(line)
        condition = re.search(COND + r".*?(?=,|$)", line, re.IGNORECASE)
        tags = [
            k
            for k, r in {
                "prohibition": NEG,
                "mandatory": r"\b(must|shall|required)\b",
                "conditional": COND,
                "preference": r"\b(prefer|should)\b",
                "format": r"\b(output|format|json|markdown)\b",
                "version": r"\d+\.\d+",
                "dependency": r"\b(after|before|requires|instead|then)\b",
                "ordered": r"^(first|next|finally|\d+\.)",
                "technology": r"\b(django|postgresql|jwt|authentication|python|react|flask)\b",
            }.items()
            if re.search(r, line, re.IGNORECASE)
        ]
        words = re.sub(
            r"^(?:do not |must |never |please )",
            "",
            simplify(line),
            flags=re.IGNORECASE,
        ).split(maxsplit=1)
        result.append(
            {
                "id": i,
                "type": tags or ["instruction"],
                "subject": "implicit",
                "action": words[0] if words else "",
                "object": words[1] if len(words) > 1 else "",
                "condition": condition[0] if condition else "",
                "polarity": "negative" if "prohibition" in tags else "positive",
                "scope": line,
                "priority": "preferred" if "preference" in tags else "normal",
                "numbers": re.findall(NUM, line),
                "dependencies": [i - 1]
                if i and set(tags) & {"dependency", "ordered", "conditional"}
                else [],
                "span": [start, offset],
                "confidence": "heuristic" if tags else "uncertain",
            }
        )
    return result


def reason(a: str, b: str) -> str:
    if re.findall(NUM, a) != re.findall(NUM, b):
        return "numbers"
    if re.findall(NEG, a, re.IGNORECASE) != re.findall(NEG, b, re.IGNORECASE):
        return "negation"
    if re.search(COND, a + " " + b, re.IGNORECASE):
        return "condition"
    if re.search(r"\b(must|shall|required|forbidden)\b", a + " " + b, re.IGNORECASE):
        return "contradiction_or_modality"
    return "uncertain"


def verify(original: str, candidate: str) -> list[dict]:
    a, b = clauses(original), clauses(candidate)
    if original == candidate or minify(original) == candidate:
        return []
    lines = rewrite(original).split("\n")
    if (
        len(lines) <= 64
        and not re.search(
            r"\b(each|twice|repeat|every|again|verbatim|only|never|if|unless|not|first|then)\b",
            original,
            re.IGNORECASE,
        )
        and all(
            re.fullmatch(r"(Explain|Describe|List|Summarize) [a-z ]+\.?", x)
            for x in lines
        )
        and any(
            left == right and candidate == "\n".join(lines[: i + 1] + lines[i + 2 :])
            for i, (left, right) in enumerate(itertools.pairwise(lines))
        )
    ):
        return []
    if len(a) + len(b) > 512:
        return [{"kind": "uncertain", "source": [0, len(a)], "target": [0, len(b)]}]
    issues = []
    aligned = list(map(simplify, a))
    reordered = sorted(aligned) == sorted(b)
    ops = (
        [("replace", 0, len(a), 0, len(b))]
        if len(a) == len(b)
        else SequenceMatcher(None, aligned, b, autojunk=False).get_opcodes()
    )
    for op, i, j, x, y in ops:
        if op == "equal":
            continue
        if op == "replace" and j - i == y - x:
            for p, q in zip(range(i, j), range(x, y)):
                if a[p] == b[q] or simplify(a[p]) == b[q]:
                    continue
                issues.append(
                    {
                        "kind": "relationship" if reordered else reason(a[p], b[q]),
                        "source": [p, p + 1],
                        "target": [q, q + 1],
                    }
                )
        else:
            kind = (
                "relationship"
                if sorted(a) == sorted(b)
                else {
                    "delete": "missing",
                    "insert": "unsupported",
                    "replace": "uncertain",
                }[op]
            )
            issues.append({"kind": kind, "source": [i, j], "target": [x, y]})
    if not issues and rewrite(original) != candidate:
        return [{"kind": "structure", "source": [0, len(a)], "target": [0, len(b)]}]
    return issues


def rewrite(text: str) -> str:
    parts = clauses(text)
    if len(parts) == 1 and ("\n" in text or LOCK.search(text)):
        return text
    if re.search(
        r"(?m)^\s*(?:[\w-]+:\s*[|>]|<)|\b(?:verbatim|literal|repeat|translate|quote|preserve|unchanged|transcribe|reproduce)\b",
        text,
        re.IGNORECASE,
    ):
        return text
    return "\n".join(simplify(line) for line in text.split("\n"))


def repair(original: str, candidate: str, limit: int = 2) -> tuple[str, int]:
    attempts = 0
    while attempts < limit and (issues := verify(original, candidate)):
        a, b = graph(original), graph(candidate)
        for issue in reversed(issues):
            i, j = issue["source"]
            x, y = issue["target"]
            if i == j or x == y:
                # Include one adjacent anchor so insertion restores the separator too.
                if i and x:
                    i -= 1
                    x -= 1
                elif j < len(a) and y < len(b):
                    j += 1
                    y += 1
                else:
                    return original, attempts + 1
            candidate = (
                candidate[: b[x]["span"][0]]
                + original[a[i]["span"][0] : a[j - 1]["span"][1]]
                + candidate[b[y - 1]["span"][1] :]
            )
        attempts += 1
    return candidate, attempts
