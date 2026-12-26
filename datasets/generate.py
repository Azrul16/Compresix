import json
from pathlib import Path

from engine.constraints import graph, rewrite


def examples():
    for i, topic in enumerate(
        [
            "cats",
            "rivers",
            "forests",
            "cities",
            "languages",
            "stars",
            "lakes",
            "planets",
            "mountains",
            "trees",
        ]
    ):
        split = "test" if i >= 8 else "validation" if i >= 6 else "train"
        prefix = f"I would like you to describe {topic}.\n"
        clauses = [
            "Do not use JWT.",
            "You must validate input.",
            f"Return {i + 3} items.",
            "Use Python 3.12.",
            "Use Django.",
            "Retry except on failure.",
            "If online, sync.",
            "First build. Then test.",
            "Keep user_id.",
        ]
        replacements = [
            "Do use JWT.",
            "You must not validate input.",
            f"Return {i + 4} items.",
            "Use Python 3.11.",
            "Use Flask.",
            "Retry.",
            "If offline, sync.",
            "Then test. First build.",
            "Keep user.",
        ]
        source = prefix + "\n".join(clauses)
        for j, kind in enumerate(
            [
                "negation",
                "modality",
                "number",
                "version",
                "framework",
                "exception",
                "condition",
                "order",
                "identifier",
                "unsupported",
                "positive",
            ]
        ):
            candidate = rewrite(source)
            if j < 9:
                candidate = candidate.replace(clauses[j], replacements[j])
            if j == 9:
                candidate += "\nInstall Docker."
            yield {
                "group": topic,
                "split": split,
                "original": source,
                "candidate": candidate,
                "constraints": graph(source),
                "mutation": kind,
                "expected": j == 10,
                "gold": rewrite(source),
            }


if __name__ == "__main__":
    Path("results").mkdir(exist_ok=True)
    Path("results/synthetic.jsonl").write_text(
        "".join(json.dumps(row) + "\n" for row in examples())
    )
