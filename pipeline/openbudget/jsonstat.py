"""Minimal but correct JSON-stat 2.0 decoder (dataset class).

Values are stored row-major over `id` order (last dimension varies fastest).
`value` and `status` may be either a list (dense) or a dict {flat_index: x} (sparse).
Category `index` may be a dict {code: pos} or a list [code, ...].
Missing observations are simply absent -> not yielded.
"""
from __future__ import annotations

from typing import Any, Iterator


class JsonStatError(ValueError):
    pass


def _category_codes(dim: dict) -> list[str]:
    idx = dim["category"].get("index")
    if idx is None:  # single-category dimension may omit index
        return list(dim["category"]["label"].keys())
    if isinstance(idx, list):
        return list(idx)
    out: list[str | None] = [None] * len(idx)
    for code, pos in idx.items():
        out[pos] = code
    return out  # type: ignore[return-value]


class JsonStat:
    def __init__(self, js: dict[str, Any]):
        if "error" in js:
            raise JsonStatError(f"API error: {js['error']}")
        if js.get("class") != "dataset":
            raise JsonStatError("not a JSON-stat dataset")
        self.raw = js
        self.ids: list[str] = js["id"]
        self.size: list[int] = js["size"]
        self.codes: dict[str, list[str]] = {d: _category_codes(js["dimension"][d]) for d in self.ids}
        for d, n in zip(self.ids, self.size):
            if len(self.codes[d]) != n:
                raise JsonStatError(f"dimension {d}: size {n} != {len(self.codes[d])} categories")
        self.updated: str | None = js.get("updated")
        self.label: str = js.get("label", "")
        self._values = js.get("value", {})
        status = js.get("status", {})
        self._status = status if isinstance(status, (dict, list)) else {}

    def dim_labels(self, dim: str) -> dict[str, str]:
        return dict(self.raw["dimension"][dim]["category"].get("label", {}))

    @staticmethod
    def _get(container: Any, i: int) -> Any:
        if isinstance(container, list):
            return container[i] if i < len(container) else None
        return container.get(str(i))

    def rows(self) -> Iterator[dict[str, Any]]:
        """Yield {dim: code, ..., 'value': float, 'status': str|None} for non-null observations."""
        total = 1
        for n in self.size:
            total *= n
        strides = [1] * len(self.size)
        for k in range(len(self.size) - 2, -1, -1):
            strides[k] = strides[k + 1] * self.size[k + 1]
        if isinstance(self._values, list):
            positions = range(min(total, len(self._values)))
        else:
            positions = sorted(int(k) for k in self._values)
        for i in positions:
            v = self._get(self._values, i)
            if v is None:
                continue
            row: dict[str, Any] = {}
            rem = i
            for d, st, codes in zip(self.ids, strides, [self.codes[d] for d in self.ids]):
                pos, rem = divmod(rem, st)
                row[d] = codes[pos]
            row["value"] = v
            row["status"] = self._get(self._status, i) or None
            yield row


def decode(js: dict[str, Any]) -> JsonStat:
    return JsonStat(js)
