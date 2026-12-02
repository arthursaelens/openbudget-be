from __future__ import annotations

import argparse
import sys

from . import build, config, content as content_mod
from .validate import validate_generated


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="openbudget", description="openbudget-be data pipeline")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name, hlp in (("build", "fetch + transform + compile content"), ("fetch", "fetch/cache raw API data only")):
        p = sub.add_parser(name, help=hlp)
        p.add_argument("--refresh", action="store_true", help="ignore the cache in data/raw/ and re-download")
        p.add_argument("--offline", action="store_true", help="use only cached data/raw/ (fail if missing)")
    sub.add_parser("bosa", help="parse BOSA federal budget workbooks (data/raw/bosa/*.xlsx) into data/generated/federal/")
    sub.add_parser("history", help="parse older BOSA workbooks + general accounts into data/generated/federal/ (history)")
    sub.add_parser("revenue", help="parse federal tax revenue (data/raw/dekamer PDFs + data/raw/finance XLSX) into data/generated/federal/")
    pp = sub.add_parser("population", help="fetch the Belgian population on 1 January (Eurostat demo_pjan) into data/generated/population/")
    pp.add_argument("--refresh", action="store_true")
    pp.add_argument("--offline", action="store_true")
    sub.add_parser("compile-content", help="compile content/*.yaml into data/generated/proposals.json")
    v = sub.add_parser("verify", help="verify proposals: sign, units, magnitude, quotes, sources, staleness")
    v.add_argument("--offline", action="store_true", help="use only cached sources")
    v.add_argument("--refresh", action="store_true", help="re-download sources")
    v.add_argument("--only", help="verify a single proposal id")
    v.add_argument("--write-status", action="store_true", help="set review_status: machine-verified in YAML for passing proposals")
    sub.add_parser("validate", help="validate content and generated data")
    a = ap.parse_args(argv)

    if a.cmd == "fetch":
        build.do_fetch(a.refresh, a.offline)
        print(f"raw data cached in {config.RAW}")
    elif a.cmd == "build":
        meta = build.do_build(a.refresh, a.offline)
        print("built; latest year per geo:", meta["latest_year_by_geo"])
    elif a.cmd == "bosa":
        build.do_bosa()
    elif a.cmd == "history":
        build.do_history()
    elif a.cmd == "revenue":
        build.do_revenue()
    elif a.cmd == "population":
        build.do_population(a.refresh, a.offline)
    elif a.cmd == "compile-content":
        c = build.do_compile_content()
        print(f"{len(c['proposals'])} proposals, {len(c['actors'])} actors compiled")
    elif a.cmd == "verify":
        from . import verify as V
        res = V.run(offline=a.offline, refresh=a.refresh, only=a.only)
        print(V.table(res))
        if not a.only:
            build.dump(config.GENERATED / "verification.json", res)
            build.do_compile_content(strict=False)
        if a.write_status:
            print("review_status set on:", V.write_status(res) or "none")
        return 1 if any(r["status"] == "fail" for r in res.values()) else 0
    elif a.cmd == "validate":
        errs = validate_generated()
        _, cerrs, warns = content_mod.compile_content()
        for w in warns:
            print("warning:", w)
        errs += [f"content: {e}" for e in cerrs]
        for e in errs:
            print("error:", e)
        print("OK" if not errs else f"{len(errs)} problem(s)")
        return 1 if errs else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
