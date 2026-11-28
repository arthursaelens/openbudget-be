"""Parse amounts as written in sources (NL/FR/EN) into millions of EUR."""
from __future__ import annotations

import re
from dataclasses import dataclass

# unit -> multiplier to millions of EUR. Longest alternatives first.
_UNITS = [
    (r"miljard(?:en)?|milliards?|mld\.?|md\.?|bn|billions?|g€|gEUR", 1000.0),
    (r"miljoen(?:en)?|millions?|mio\.?|mln\.?|mn|m(?![a-zA-Z])|m€", 1.0),
    (r"duizend|mille|thousands?|k(?![a-zA-Z])|kEUR", 0.001),
]
_NUM = r"\d{1,3}(?:[ .,  ]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?"
_RE = re.compile(
    rf"(?P<pre>(?:€|eur(?:o)?)\s*)?(?P<num>{_NUM})\s*[(\[]?\s*(?:in\s+|en\s+|of\s+)?(?P<unit>{'|'.join(u for u, _ in _UNITS)})?(?P<post>\s*(?:€|eur(?:o)?s?\b))?",
    re.I,
)


@dataclass
class Amount:
    mio_eur: float
    tolerance: float  # rounding tolerance in mio EUR
    number: str


def parse_number(tok: str) -> tuple[float, int]:
    """Returns (value, number of decimals shown). Handles 1.234,5 / 1,234.5 / 1 234 / 1,2 / 1.200."""
    t = tok.replace(" ", " ").replace(" ", " ")
    if " " in t:
        t = t.replace(" ", "")
    seps = [c for c in t if c in ",."]
    if not seps:
        return float(t), 0
    if "," in t and "." in t:
        dec = max(t.rfind(","), t.rfind("."))
        intp = re.sub(r"[.,]", "", t[:dec])
        frac = t[dec + 1:]
        return float(f"{intp}.{frac}"), len(frac)
    sep = seps[0]
    parts = t.split(sep)
    if len(seps) > 1:  # repeated separator -> thousands
        return float("".join(parts)), 0
    if len(parts[1]) == 3 and parts[0] != "0" and len(parts[0]) <= 3:
        return float("".join(parts)), 0  # 1.200 / 1,200 -> thousands
    return float(f"{parts[0]}.{parts[1]}"), len(parts[1])


def parse_amount(text: str) -> Amount | None:
    """First money amount in text, e.g. '1,2 mld euro', '€1.2bn', '500 miljoen', '350 million EUR'."""
    for m in _RE.finditer(text):
        unit = (m.group("unit") or "").lower()
        has_cur = bool(m.group("pre") or m.group("post"))
        mult = None
        for pat, k in _UNITS:
            if unit and re.fullmatch(pat, unit, re.I):
                mult = k
                break
        if mult is None:
            if not has_cur:
                continue  # bare number without unit/currency: not an amount
            mult = 1e-6  # plain euros
        val, dec = parse_number(m.group("num"))
        tol = 0.5 * (10 ** -dec) * mult + 0.5
        return Amount(val * mult, tol, m.group("num"))
    return None
