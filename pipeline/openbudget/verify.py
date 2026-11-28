"""Programmatic verification of proposals (docs/ARCHITECTURE.md, "Verification rules")."""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path
from typing import Callable

from . import config, sources
from .content import _load_dir
from .units import parse_amount

DOWN = {"spending-increase", "revenue-decrease"}   # worsen the balance -> amount < 0
UP = {"spending-decrease", "revenue-increase"}     # improve the balance -> amount > 0
MAG_TOTAL, MAG_DOMAIN, STALE_DAYS, FUZZY = 0.05, 0.50, 183, 0.90


def chk(cid: str, status: str, msg: str, est: int | None = None) -> dict:
    d = {"id": cid, "status": status, "message": msg}
    if est is not None:
        d["estimate"] = est
    return d


def be_reference(gen: Path = config.GENERATED) -> dict | None:
    p = gen / "expenditure" / "BE.json"
    if not p.exists():
        return None
    v = json.loads(p.read_text())["values"]["S13"]
    year = max(y for y, c in v["TOTAL"].items() if c.get("mio_eur") is not None)
    return {"year": year, "total": v["TOTAL"][year]["mio_eur"],
            "cofog": {c: per[year]["mio_eur"] for c, per in v.items() if year in per and per[year].get("mio_eur") is not None}}


def check_sign(p: dict) -> list[dict]:
    out = []
    d = p.get("direction")
    for i, e in enumerate(p.get("estimates") or []):
        a = e.get("amount_mio_eur")
        if a is None or d not in DOWN | UP:
            continue
        if a == 0:
            out.append(chk("sign", "warn", "amount is 0", i))
        elif (d in DOWN) == (a < 0):
            out.append(chk("sign", "pass", f"{d} with amount {a} is consistent", i))
        else:
            out.append(chk("sign", "fail", f"direction '{d}' requires {'negative' if d in DOWN else 'positive'} amount, got {a}", i))
    return out


def check_units(p: dict) -> list[dict]:
    out = []
    for i, e in enumerate(p.get("estimates") or []):
        a, txt = e.get("amount_mio_eur"), e.get("amount_in_source")
        if a is None:
            continue
        if not txt:
            out.append(chk("units", "fail", "amount_in_source missing", i))
            continue
        parsed = parse_amount(str(txt))
        if parsed is None:
            out.append(chk("units", "manual", f"cannot parse amount_in_source '{txt}'", i))
        elif abs(abs(a) - parsed.mio_eur) <= parsed.tolerance:
            out.append(chk("units", "pass", f"'{txt}' = {parsed.mio_eur:g} mio EUR", i))
        else:
            out.append(chk("units", "fail", f"'{txt}' = {parsed.mio_eur:g} mio EUR but amount_mio_eur = {a}", i))
    return out


def check_magnitude(p: dict, ref: dict | None) -> list[dict]:
    out = []
    if ref is None:
        return [chk("magnitude", "manual", "data/generated/expenditure/BE.json missing: magnitude not checked")]
    codes = [c for c in (p.get("cofog") or []) if c in ref["cofog"]]
    dom = sum(ref["cofog"][c] for c in codes if not any(o != c and c.startswith(o) for o in codes)) if codes else None
    for i, e in enumerate(p.get("estimates") or []):
        a = e.get("amount_mio_eur")
        if a is None:
            continue
        flags = []
        if abs(a) > MAG_TOTAL * ref["total"]:
            flags.append(f"{abs(a) / ref['total']:.1%} of total BE expenditure {ref['year']} (> {MAG_TOTAL:.0%})")
        if dom and abs(a) > MAG_DOMAIN * dom:
            flags.append(f"{abs(a) / dom:.0%} of linked COFOG spending {','.join(codes)} (> {MAG_DOMAIN:.0%})")
        out.append(chk("magnitude", "manual", "implausibly large: " + "; ".join(flags), i) if flags
                   else chk("magnitude", "pass", f"{abs(a) / ref['total']:.2%} of total BE expenditure {ref['year']}", i))
    return out


def check_sources(p: dict) -> list[dict]:
    pubs = {re.sub(r"\s+", " ", str(s.get("publisher", ""))).strip().lower() for s in p.get("sources") or []}
    pubs.discard("")
    if len(pubs) >= 2:
        return [chk("two-sources", "pass", f"{len(pubs)} distinct publishers")]
    return [chk("two-sources", "fail", f"needs >= 2 sources with distinct publishers, found {len(pubs)}")]


def check_staleness(p: dict, today: dt.date | None = None) -> list[dict]:
    today = today or dt.date.today()
    lr = p.get("last_reviewed")
    try:
        d = dt.date.fromisoformat(str(lr))
    except ValueError:
        return [chk("staleness", "warn", f"last_reviewed missing/invalid: {lr!r}")]
    age = (today - d).days
    return [chk("staleness", "warn", f"last_reviewed {age} days ago (> 6 months)")] if age > STALE_DAYS \
        else [chk("staleness", "pass", f"reviewed {age} days ago")]


def check_quotes(p: dict, get_doc: Callable[[str], sources.Doc]) -> list[dict]:
    out = []
    by_id = {s.get("id"): s for s in p.get("sources") or []}
    cache: dict[str, sources.Doc] = {}
    for i, e in enumerate(p.get("estimates") or []):
        if e.get("amount_mio_eur") is None:
            continue
        quote = e.get("quote")
        if not quote:
            out.append(chk("quote", "fail", "quote missing", i))
            continue
        if e.get("amount_in_source") and not sources.quote_has_amount(quote, str(e["amount_in_source"])):
            out.append(chk("quote-number", "fail", f"quote does not contain '{e['amount_in_source']}'", i))
        else:
            out.append(chk("quote-number", "pass", "quote contains the number", i))
        src = by_id.get(e.get("source"))
        url = (src or {}).get("url")
        if not url:
            out.append(chk("quote", "manual", "source has no url", i))
            continue
        doc = cache.get(url) or cache.setdefault(url, get_doc(url))
        if not doc.ok:
            out.append(chk("quote", "manual", f"source not fetchable ({doc.error}): {url}", i))
            continue
        score = sources.quote_match(quote, doc.text)
        out.append(chk("quote", "pass", f"quote found (score {score:.2f})", i) if score >= FUZZY
                   else chk("quote", "fail", f"quote not found in source (best score {score:.2f}): {url}", i))
    return out


def verify_proposal(p: dict, ref: dict | None, get_doc, today=None) -> dict:
    checks = (check_sign(p) + check_units(p) + check_magnitude(p, ref) + check_quotes(p, get_doc)
              + check_sources(p) + check_staleness(p, today))
    st = {c["status"] for c in checks}
    status = "fail" if "fail" in st else "needs-manual-check" if "manual" in st else "pass"
    return {"status": status, "checks": checks}


def run(content_dir: Path | None = None, gen: Path = config.GENERATED, offline=False, refresh=False,
        only: str | None = None, today=None, get_doc=None) -> dict[str, dict]:
    cdir = content_dir or config.CONTENT
    ref = be_reference(gen)
    gd = get_doc or (lambda u: sources.get_doc(u, offline=offline, refresh=refresh))
    res = {}
    for path, p in _load_dir(cdir / "proposals"):
        pid = p.get("id") or path.stem
        if only and pid != only:
            continue
        res[pid] = verify_proposal(p, ref, gd, today)
    return res


def write_status(results: dict[str, dict], content_dir: Path | None = None) -> list[str]:
    """Set review_status: machine-verified for passing proposals; never touches human-verified."""
    cdir = content_dir or config.CONTENT
    changed = []
    for path in sorted((cdir / "proposals").glob("*.yaml")):
        r = results.get(path.stem)
        if not r or r["status"] != "pass":
            continue
        txt = path.read_text(encoding="utf-8")
        m = re.search(r"^review_status:\s*(\S+)\s*$", txt, re.M)
        if m and m.group(1).strip("'\"") in ("human-verified", "machine-verified"):
            continue
        new = "review_status: machine-verified"
        txt = re.sub(r"^review_status:.*$", new, txt, count=1, flags=re.M) if m else txt.rstrip("\n") + f"\n{new}\n"
        path.write_text(txt, encoding="utf-8")
        changed.append(path.stem)
    return changed


def table(results: dict[str, dict]) -> str:
    lines = [f"{'proposal':<48} {'status':<19} fail warn manual"]
    for pid, r in sorted(results.items()):
        n = lambda s: sum(c["status"] == s for c in r["checks"])  # noqa: E731
        lines.append(f"{pid[:48]:<48} {r['status']:<19} {n('fail'):>4} {n('warn'):>4} {n('manual'):>6}")
        for c in r["checks"]:
            if c["status"] != "pass":
                e = f"[est {c['estimate']}] " if "estimate" in c else ""
                lines.append(f"    {c['status']:<6} {c['id']}: {e}{c['message']}")
    c = {s: sum(r["status"] == s for r in results.values()) for s in ("pass", "needs-manual-check", "fail")}
    lines.append(f"\n{len(results)} proposals: {c['pass']} pass, {c['needs-manual-check']} needs-manual-check, {c['fail']} fail")
    return "\n".join(lines)
