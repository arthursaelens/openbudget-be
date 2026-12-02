"""Compile content/proposals/*.yaml + content/actors/*.yaml into data/generated/proposals.json."""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

import yaml

from . import config

COFOG_RE = re.compile(r"^GF(\d{2}|\d{4})$")


class ContentError(Exception):
    def __init__(self, errors: list[str]):
        super().__init__("\n".join(errors))
        self.errors = errors


def _plain(o):
    """YAML -> JSON-safe (dates to ISO strings)."""
    if isinstance(o, dict):
        return {str(k): _plain(v) for k, v in o.items()}
    if isinstance(o, list):
        return [_plain(v) for v in o]
    if isinstance(o, (dt.date, dt.datetime)):
        return o.isoformat()
    return o


def _load_dir(d: Path) -> list[tuple[Path, dict]]:
    out = []
    if d.is_dir():
        for p in sorted(d.glob("*.yaml")):
            data = yaml.safe_load(p.read_text(encoding="utf-8"))
            out.append((p, _plain(data) if data is not None else {}))
    return out


def _validator(schema_path: Path):
    if not schema_path.exists():
        return None
    from jsonschema import validators
    schema = json.loads(schema_path.read_text())
    cls = validators.validator_for(schema)
    cls.check_schema(schema)
    return cls(schema)


def compile_content(content_dir: Path | None = None, known_cofog: set[str] | None = None,
                    known_revenue: set[str] | None = None) -> tuple[dict, list[str], list[str]]:
    """Returns (compiled, errors, warnings). Does not raise."""
    cdir = content_dir or config.CONTENT
    errors: list[str] = []
    warnings: list[str] = []
    pv = _validator(cdir / "schema" / "proposal.schema.json")
    av = _validator(cdir / "schema" / "actor.schema.json")
    if pv is None:
        warnings.append("content/schema/proposal.schema.json not found: schema validation skipped")
    if av is None:
        warnings.append("content/schema/actor.schema.json not found: schema validation skipped")

    actors, proposals = [], []
    for p, a in _load_dir(cdir / "actors"):
        if av:
            errors += [f"{p.name}: {'/'.join(map(str, e.path))}: {e.message}" for e in av.iter_errors(a)]
        if a.get("id") != p.stem:
            errors.append(f"{p.name}: id '{a.get('id')}' != filename '{p.stem}'")
        actors.append(a)
    actor_ids = {a.get("id") for a in actors}
    if len(actor_ids) != len(actors):
        errors.append("duplicate actor ids")

    for p, x in _load_dir(cdir / "proposals"):
        if pv:
            errors += [f"{p.name}: {'/'.join(map(str, e.path))}: {e.message}" for e in pv.iter_errors(x)]
        pid = x.get("id")
        if pid != p.stem:
            errors.append(f"{p.name}: id '{pid}' != filename '{p.stem}'")
        src_ids = {s.get("id") for s in x.get("sources", []) or []}
        for pr in x.get("proposers", []) or []:
            if pr.get("actor") not in actor_ids:
                errors.append(f"{p.name}: unknown proposer actor '{pr.get('actor')}'")
        for e in x.get("estimates", []) or []:
            if e.get("estimator") not in actor_ids:
                errors.append(f"{p.name}: unknown estimator actor '{e.get('estimator')}'")
            if e.get("source") not in src_ids:
                errors.append(f"{p.name}: estimate references unknown source '{e.get('source')}'")
        for c in x.get("claims", []) or []:
            if c.get("by") not in actor_ids:
                errors.append(f"{p.name}: unknown claim actor '{c.get('by')}'")
            if c.get("source") not in src_ids:
                errors.append(f"{p.name}: claim references unknown source '{c.get('source')}'")
        for code in x.get("cofog", []) or []:
            if not COFOG_RE.match(str(code)) or (known_cofog is not None and code not in known_cofog):
                errors.append(f"{p.name}: unknown COFOG code '{code}'")
        if known_revenue is not None:
            for code in x.get("revenue_codes", []) or []:
                if code not in known_revenue:
                    warnings.append(f"{p.name}: revenue code '{code}' not in labels.revenue")
        proposals.append(x)

    by_cofog: dict[str, list[str]] = {}
    by_actor: dict[str, list[str]] = {}
    for x in proposals:
        for code in x.get("cofog", []) or []:
            by_cofog.setdefault(code, []).append(x["id"])
            if len(code) == 6:  # a L2 proposal also shows up under its L1 domain
                by_cofog.setdefault(code[:4], [])
                if x["id"] not in by_cofog[code[:4]]:
                    by_cofog[code[:4]].append(x["id"])
        for pr in x.get("proposers", []) or []:
            by_actor.setdefault(pr["actor"], [])
            if x["id"] not in by_actor[pr["actor"]]:
                by_actor[pr["actor"]].append(x["id"])
    compiled = {
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "actors": actors,
        "proposals": proposals,
        "index": {"by_cofog": by_cofog, "by_actor": by_actor},
    }
    return compiled, errors, warnings


def compile_governments(cdir: Path, actor_ids: set[str]) -> tuple[dict | None, list[str]]:
    """content/governments.yaml + content/budget-laws.yaml -> data/generated/governments.json (None if absent)."""
    gp, bp = cdir / "governments.yaml", cdir / "budget-laws.yaml"
    if not gp.exists():
        return None, []
    errors: list[str] = []
    g = _plain(yaml.safe_load(gp.read_text(encoding="utf-8")) or {})
    b = _plain(yaml.safe_load(bp.read_text(encoding="utf-8")) or {}) if bp.exists() else {}
    for x in g.get("governments", []):
        # "end" may be left out for the government in office
        for k in ("id", "name", "start", "prime_minister", "parties", "source"):
            if not x.get(k):
                errors.append(f"governments.yaml: {x.get('id')}: missing '{k}'")
        for pid in x.get("parties", []) + [x.get("prime_minister_party")]:
            if pid and pid not in actor_ids:
                errors.append(f"governments.yaml: {x.get('id')}: unknown actor '{pid}'")
        if x.get("start") and x.get("end") and x["start"] >= x["end"]:
            errors.append(f"governments.yaml: {x.get('id')}: start after end")
        if not str((x.get("source") or {}).get("url", "")).startswith("https://"):
            errors.append(f"governments.yaml: {x.get('id')}: source url missing")
    govs = g.get("governments", [])

    def tabled_by(law: dict, where: str) -> None:
        """Attribute a bill to the government in office on its submission date (start <= date < end)."""
        sub = str(law.get("submitted") or "")
        hit = [x for x in govs if str(x["start"]) <= sub < str(x.get("end") or "9999-12-31")]
        if not hit:
            errors.append(f"budget-laws.yaml: {where}: no government in office on submission date '{sub}'")
            return
        gov = hit[-1]
        law["government_id"] = gov["id"]
        cf = gov.get("caretaker_from")
        law["caretaker"] = bool(cf and sub >= str(cf))

    for x in b.get("budget_laws", []):
        where = f"{x.get('year')} {x.get('kind')}"
        if not x.get("laws"):
            errors.append(f"budget-laws.yaml: {where}: no laws")
        for k in ("laws", "context_laws"):
            for law in x.get(k, []) or []:
                for f in ("dossier", "title", "submitted", "url"):
                    if not law.get(f):
                        errors.append(f"budget-laws.yaml: {where}: law missing '{f}'")
                tabled_by(law, where)
        # shown under every government that tabled one of the bills, in order of submission
        x["government_ids"] = list(dict.fromkeys(
            l["government_id"] for l in sorted(x.get("laws", []), key=lambda l: str(l.get("submitted"))) if l.get("government_id")))
    for x in b.get("no_budget_years", []):
        if not x.get("year") or not x.get("status") or not x.get("since"):
            errors.append("budget-laws.yaml: no_budget_years: entry needs year, status, since")
        for law in x.get("laws", []) or []:
            tabled_by(law, f"{x.get('year')} no budget")
        x["government_ids"] = list(dict.fromkeys(l["government_id"] for l in x.get("laws", []) if l.get("government_id")))
    return {"governments": g.get("governments", []), "budget_laws": b.get("budget_laws", []),
            "no_budget_years": b.get("no_budget_years", [])}, errors
