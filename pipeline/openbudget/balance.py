"""Federal cash balance: net tax revenue + non-tax revenue - expenditure as counted in the federal expenditure view,
reconciled with the official budget balance printed in the toelichting (receipts - expenditure, before the treasury
operations and the passage to cash, which are not part of this view). Million euro."""
from __future__ import annotations

import datetime as dt

KINDS = ("initial", "adjusted", "actual")


# A balance is shipped only when the computed figure is within this share of the official one (in % of official expenditure)
GAP_MAX_PCT = 0.5


def expenditure_counted(exp: dict, kind: str) -> float | None:
    """Expenditure as counted in the federal expenditure view (million euro); None when that view has no figure for the kind
    (older years have no realised figure at the counted level: the general account cannot separate the debt row)."""
    key = "realised" if kind == "actual" else kind
    inc = exp["totals_included"]
    v = inc.get(f"{key}_cl", inc.get(f"{key}_cl_keur"))
    return None if v is None else v / 1000


def debt_costs_counted(exp: dict, kind: str) -> float | None:
    """The counted section-51 row ('interest and other public-debt costs'), for the reconciliation note."""
    key = "realised" if kind == "actual" else kind
    vals = [s.get(f"{key}_cl_keur") for s in exp["sections"] if s["code"] == "51"]
    return None if not vals or any(v is None for v in vals) else sum(vals) / 1000


def build_balance(rev: dict, exp: dict) -> dict:
    year = rev["year"]
    if exp["year"] != year:
        raise ValueError("revenue and expenditure year differ")
    out: dict = {}
    unavailable: dict[str, dict] = {}
    for kind in KINDS:
        tot = rev["totals"][kind]
        nt = rev["non_tax"][kind]
        off = rev["official"][kind]
        if tot is None:
            out[kind] = None
            unavailable[kind] = {"code": "no_budget" if kind != "actual" else "no_revenue"}
            continue
        if nt is None:
            out[kind] = None
            unavailable[kind] = {"code": "no_non_tax"}
            continue
        exp_c = expenditure_counted(exp, kind)
        if exp_c is None:
            out[kind] = None
            unavailable[kind] = {"code": "no_expenditure"}
            continue
        bal = tot["net"] + nt["total"] - exp_c
        item = {
            "net_tax": round(tot["net"], 1), "non_tax": round(nt["total"], 1), "non_tax_current": nt["current"], "non_tax_capital": nt["capital"],
            "expenditure": round(exp_c, 1), "balance": round(bal, 1), "official": None,
        }
        if off and off.get("estimate"):
            item["official_estimate"] = {"receipts": off["receipts"], "expenditure": off["expenditure"], "balance": off["balance"]}
        elif off:
            diff_exp = off["expenditure"] - exp_c
            item["official"] = {
                "receipts": off["receipts"], "expenditure": off["expenditure"], "balance": off["balance"],
                "published_balance": off["published_balance"],
                "gap": round(bal - off["balance"], 1),
                "gap_receipts": round(tot["net"] + nt["total"] - off["receipts"], 1),
                "gap_expenditure": round(diff_exp, 1),
                "debt_costs_counted": round(debt_costs_counted(exp, kind) or 0.0, 1),
            }
            if abs(item["official"]["gap"]) > GAP_MAX_PCT / 100 * off["expenditure"]:
                unavailable[kind] = {"code": "gap", "computed": item["balance"], **{k: item["official"][k] for k in ("balance", "gap", "gap_receipts", "gap_expenditure", "published_balance")}}
                out[kind] = None
                continue
        out[kind] = item
    return {
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "year": year, "unit": "mio_eur", "basis": "cash (budget balance before treasury operations)",
        "actual_non_tax_basis": rev["non_tax"]["actual_basis"], "note": rev["non_tax"]["note"],
        "kinds": out,
        "unavailable": unavailable,
        "sources": {k: v for k, v in rev["sources"].items() if k != "fps_finance"},
    }
