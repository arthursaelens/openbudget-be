"""Federal cash balance: net tax revenue + non-tax revenue - expenditure as counted in the federal expenditure view,
reconciled with the official budget balance printed in the toelichting (receipts - expenditure, before the treasury
operations and the passage to cash, which are not part of this view). Million euro."""
from __future__ import annotations

import datetime as dt
import re

KINDS = ("initial", "adjusted", "actual")
SECURITIES = re.compile(r"^(Achat de titres|Aankoop van (effecten|titels))", re.I)


def expenditure_counted(exp: dict, kind: str) -> float:
    key = "realised" if kind == "actual" else kind
    return exp["totals_included"][f"{key}_cl"] / 1000


def other_debt_costs(exp: dict, kind: str) -> float:
    """Section 51 lines that are neither interest, repayments nor purchases of securities (derivatives, exchange
    differences, fees, credit to public bodies...). The official 'debt (excluding refinancing)' counts them."""
    key = "realised" if kind == "actual" else kind
    total = 0.0
    for s in exp["sections"]:
        if s["code"] != "51F":
            continue
        for p in s["programmes"]:
            for a in p["allocations"]:
                if not SECURITIES.search(a["label"].get("fr", "")) and not SECURITIES.search(a["label"].get("nl", "")):
                    total += a[f"{key}_cl_keur"] / 1000
    return total


def build_balance(rev: dict, exp: dict) -> dict:
    year = rev["year"]
    if exp["year"] != year:
        raise ValueError("revenue and expenditure year differ")
    out = {}
    for kind in KINDS:
        tot = rev["totals"][kind]
        nt = rev["non_tax"][kind]
        off = rev["official"][kind]
        if tot is None or nt is None:
            out[kind] = None
            continue
        exp_c = expenditure_counted(exp, kind)
        bal = tot["net"] + nt["total"] - exp_c
        item = {
            "net_tax": round(tot["net"], 1), "non_tax": round(nt["total"], 1), "non_tax_current": nt["current"], "non_tax_capital": nt["capital"],
            "expenditure": round(exp_c, 1), "balance": round(bal, 1), "official": None,
        }
        if off and off.get("estimate"):
            item["official_estimate"] = {"receipts": off["receipts"], "expenditure": off["expenditure"], "balance": off["balance"]}
        elif off:
            odc = other_debt_costs(exp, kind)
            diff_exp = off["expenditure"] - exp_c
            item["official"] = {
                "receipts": off["receipts"], "expenditure": off["expenditure"], "balance": off["balance"],
                "published_balance": off["published_balance"],
                "gap": round(bal - off["balance"], 1),
                "gap_receipts": round(tot["net"] + nt["total"] - off["receipts"], 1),
                "gap_expenditure": round(diff_exp, 1),
                "other_debt_costs": round(odc, 1),
                "gap_unexplained": round(diff_exp - odc, 1),
            }
        out[kind] = item
    return {
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "year": year, "unit": "mio_eur", "basis": "cash (budget balance before treasury operations)",
        "actual_non_tax_basis": rev["non_tax"]["actual_basis"], "note": rev["non_tax"]["note"],
        "kinds": out,
        "sources": {k: v for k, v in rev["sources"].items() if k != "fps_finance"},
    }
