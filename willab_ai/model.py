"""Answer with a model saved by the willab-ai page.

The maths matches static/lab.js line for line, so a model gives the same
answers in the page, in Python and through POST /predict.
"""
from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any

FORMAT = "willab-ai/1"
_WORD = re.compile(r"[a-z']+")


def tok(text: str) -> list[str]:
    return _WORD.findall(str(text).lower())


def _sig(z: float) -> float:
    return 1 / (1 + math.exp(-z))


def _round(x: float) -> int:
    # JavaScript's Math.floor(x + 0.5), not Python's round-half-to-even.
    return int(math.floor(x + 0.5))


def _sure(z: float) -> int:
    p = _sig(z)
    return _round(100 * max(p, 1 - p))


def _vec(text: str, idf: dict[str, float]) -> dict[str, float]:
    counts: dict[str, int] = {}
    for w in tok(text):
        if w in idf:
            counts[w] = counts.get(w, 0) + 1
    x: dict[str, float] = {}
    n = 0.0
    for w, c in counts.items():
        x[w] = c * idf[w]
        n += x[w] * x[w]
    n = math.sqrt(n) or 1.0
    return {w: v / n for w, v in x.items()}


class Model:
    """A trained model, loaded from the JSON file the page saves."""

    def __init__(self, data: dict[str, Any]):
        if data.get("format") != FORMAT:
            raise ValueError(f"not a willab-ai model (format {data.get('format')!r})")
        if data.get("kind") not in {"lr", "nb", "rule", "knn", "tree"}:
            raise ValueError(f"unknown model kind {data.get('kind')!r}")
        self.data = data
        self.kind: str = data["kind"]
        self.question: str = data.get("question", "")
        self._vecs = None

    @classmethod
    def load(cls, path: str | Path) -> "Model":
        return cls(json.loads(Path(path).read_text(encoding="utf-8")))

    def predict(self, text: str) -> dict[str, Any]:
        """Return {"answer": "Yes"|"No", "sure": 0..100}."""
        yes, sure = self._decide(text)
        return {"answer": "Yes" if yes else "No", "sure": sure}

    def _decide(self, text: str) -> tuple[bool, int]:
        d, words = self.data, tok(text)
        if self.kind == "lr":
            z = d["bias"]
            for w, v in _vec(text, d["idf"]).items():
                z += d["weights"].get(w, 0) * v
            return z >= 0, _sure(z)
        if self.kind == "nb":
            z = d["bias"]
            for t in words:  # same order as lab.js, so the sums match bit for bit
                if t in d["weights"]:
                    z += d["weights"][t]
            return z >= 0, _sure(z)
        if self.kind == "rule":
            return bool(d["word"]) and d["word"] in set(words), 100
        if self.kind == "knn":
            if self._vecs is None:
                self._vecs = [_vec(e[0], d["idf"]) for e in d["examples"]]
            x = _vec(text, d["idf"])
            sims = []
            for k, ev in enumerate(self._vecs):
                s = 0.0
                for w, v in x.items():
                    s += v * ev.get(w, 0)
                sims.append((-s, k))
            near = [d["examples"][k] for _, k in sorted(sims)[:3]]
            y = sum(1 for e in near if e[1])
            n = len(near)
            return y * 2 > n, _round(100 * max(y, n - y) / max(n, 1))
        node, present = d["root"], set(words)
        while not node.get("leaf"):
            node = node["has"] if node["word"] in present else node["not"]
        return bool(node["yes"]), node["pure"]


def load(path: str | Path) -> Model:
    return Model.load(path)
