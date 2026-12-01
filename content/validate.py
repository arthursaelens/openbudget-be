#!/usr/bin/env python3
"""Validate content/actors and content/proposals against content/schema, plus cross-reference checks.
Usage: python3 content/validate.py   (needs: pyyaml, jsonschema)"""
import json, sys, pathlib, yaml
from jsonschema import Draft202012Validator

ROOT = pathlib.Path(__file__).parent
schemas = {n: json.loads((ROOT / "schema" / f"{n}.schema.json").read_text()) for n in ("actor", "proposal")}
for s in schemas.values():
    Draft202012Validator.check_schema(s)
errors = []

def load(kind):
    out = {}
    for f in sorted((ROOT / (kind + "s")).glob("*.yaml")):
        data = yaml.safe_load(f.read_text())
        v = Draft202012Validator(schemas["actor" if kind == "actor" else "proposal"])
        for e in v.iter_errors(data):
            errors.append(f"{f.name}: {'/'.join(map(str, e.absolute_path))}: {e.message[:200]}")
        if data.get("id") != f.stem:
            errors.append(f"{f.name}: id does not match filename")
        out[f.stem] = data
    return out

actors = load("actor")
props = load("proposal")
POS = {"revenue-increase", "spending-decrease"}
NEG = {"revenue-decrease", "spending-increase"}
for pid, p in props.items():
    refs = [x["actor"] for x in p.get("proposers", [])] + [e["estimator"] for e in p.get("estimates", [])] + [c["by"] for c in p.get("claims", [])]
    for a in refs:
        if a not in actors:
            errors.append(f"{pid}: unknown actor {a}")
    src_ids = {s["id"] for s in p.get("sources", [])}
    for e in p.get("estimates", []):
        if e["source"] not in src_ids:
            errors.append(f"{pid}: estimate source {e['source']} not in sources")
        if p["direction"] in POS and e["amount_mio_eur"] <= 0 or p["direction"] in NEG and e["amount_mio_eur"] >= 0:
            errors.append(f"{pid}: sign of {e['amount_mio_eur']} contradicts direction {p['direction']}")
        if e["independent"] and e["estimator"] not in ("fpb", "hrf", "rekenhof", "nbb", "european-commission"):
            errors.append(f"{pid}: independent=true for {e['estimator']}")
    for c in p.get("claims", []):
        if c["source"] not in src_ids:
            errors.append(f"{pid}: claim source {c['source']} not in sources")
    if len({s["publisher"] for s in p.get("sources", [])}) < 2:
        print(f"WARN {pid}: fewer than 2 distinct publishers in sources")
for a in actors.values():
    for m in a.get("members_of", []):
        if m not in actors:
            errors.append(f"{a['id']}: unknown member {m}")
# Simulator content (baseline, rules, sources): same checks as the pipeline, without derivations.
sim_dir = ROOT / "simulator"
if (sim_dir / "baseline.yaml").exists():
    sys.path.insert(0, str(ROOT.parent / "pipeline"))
    try:
        from openbudget.simulator import compile_simulator
        _, sim_errors = compile_simulator(ROOT, ROOT.parent / "data" / "generated", set(props))
        errors += [f"simulator/{e}" for e in sim_errors]
        n_rules = len(list((sim_dir / "rules").glob("*.yaml")))
        print(f"simulator: {n_rules} rules")
    except ImportError as e:
        print(f"WARN simulator content not validated: {e}")
print(f"{len(actors)} actors, {len(props)} proposals")
if errors:
    print("\n".join(errors)); sys.exit(1)
print("OK")
