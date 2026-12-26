from datasets.generate import examples
from engine.constraints import repair, verify


def test_mutations():
    groups = {}
    for row in examples():
        assert groups.setdefault(row["group"], row["split"]) == row["split"]
        a, b = row["original"], row["candidate"]
        assert (not verify(a, b)) == row["expected"], row["mutation"]
        result, _ = repair(a, b)
        assert result == row["gold"], row["mutation"]
