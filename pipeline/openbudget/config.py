"""Paths and constants."""
from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(os.environ.get("OPENBUDGET_ROOT") or Path(__file__).resolve().parents[2])
RAW = ROOT / "data" / "raw"
GENERATED = ROOT / "data" / "generated"
CONTENT = ROOT / "content"

GEOS = ["BE", "NL", "DK", "AT", "DE", "SE", "EU27_2020"]
START_YEAR = 2005
SECTORS_BE = ["S13", "S1311", "S1312", "S1313", "S1314"]

EUROSTAT_BASE = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
NBB_BASE = "https://nsidisseminate-stat.nbb.be/rest"

# Economic-nature items fetched from gov_10a_exp (by COFOG function)
NATURE_ITEMS = ["D1", "D62", "D632", "D4", "P51G"]

# NBB items kept in subsectors/BE.json
NBB_ITEMS = ["TOR", "TOE", "DEF", "COE", "1SB", "CTE", "INT_C", "INV", "1FP", "SCA", "1FT_T", "1FT_F"]
