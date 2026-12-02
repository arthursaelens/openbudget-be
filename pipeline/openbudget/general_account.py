"""Parser for the federal general account (Algemene rekening / Compte général), Chamber PDFs.

Per budget year the Chamber publishes a bill approving the general account of the general
administration (e.g. DOC 56 1038/001 for 2024). Two tables are read:

* Tabel/Tableau D, "Samenvatting per FOD / Récapitulation par SPF" (limitative + variable credits):
  per section the commitment credits, imputed commitments, their difference, the liquidation
  credits, the imputed liquidations (= cash payments) and their difference, plus a printed total.
* The economic summary of budgetary operations (class 8): the lines 821 "Intérêts de la dette
  publique", 891 "Remboursement de la dette publique consolidée" and 881700 "Autres produits financiers",
  plus the class 8 total. Used for section 51 (public debt), which Tabel D gives as one amount.

Controls (raise GeneralAccountError when they fail):
* every section row: credits - imputed == difference (commitments and liquidations);
* the sum of the section rows == the printed total row, for all six columns (to the cent).

Amounts are parsed in euro cents (integers) to keep the controls exact.
"""
from __future__ import annotations

import re
import shutil
import subprocess
from pathlib import Path

PUBLISHER = "Kamer van volksvertegenwoordigers / Chambre des représentants"

# Budget year -> Chamber document (bill approving the general account of that year). Only documents
# that were downloaded and opened are listed; the PDF is expected in data/raw/dekamer/<file>.
DOCUMENTS = {
    2017: {"doc": "DOC 54 3443/001", "file": "54K3443001.pdf", "date": "2019-01-03"},
    2018: {"doc": "DOC 55 1701/001", "file": "55K1701001.pdf", "date": "2020-12-21"},
    2019: {"doc": "DOC 55 1718/001", "file": "55K1718001.pdf", "date": "2021-01-12"},
    2020: {"doc": "DOC 55 2348/001", "file": "55K2348001.pdf", "date": "2021-11-29"},
    2021: {"doc": "DOC 55 2859/001", "file": "55K2859001.pdf", "date": "2022-09-13"},
    2022: {"doc": "DOC 55 3550/001", "file": "55K3550001.pdf", "date": "2023-09-11"},
    2023: {"doc": "DOC 56 0216/001", "file": "56K0216001.pdf", "date": "2024-09-16"},
    2024: {"doc": "DOC 56 1038/001", "file": "56K1038001.pdf", "date": "2025-09-17"},
    2025: {"doc": "DOC 56 1736/001", "file": "56K1736001.pdf", "date": "2026-09-16"},
}


def doc_url(file: str) -> str:
    leg, num = file[:2], file[3:7]
    return f"https://www.dekamer.be/FLWB/PDF/{leg}/{num}/{file}"


COLUMNS = ["ce_credits", "ce_imputed", "ce_difference", "cl_credits", "cl_imputed", "cl_difference"]


class GeneralAccountError(ValueError):
    pass


# Some totals are printed in a font whose digits map to U+03EC..U+03F5 and the comma to U+0355.
# Thousands groups in that font are separated by U+0003.
_GLYPHS = {chr(0x03EC + d): str(d) for d in range(10)} | {chr(0x0355): ",", chr(3): " "}
_NUM = re.compile(r"-?\d{1,3}(?:[ .]\d{3})+(?:,\d{2})?|-?\d+(?:,\d{2})?")


def _deglyph(s: str) -> str:
    return "".join(_GLYPHS.get(c, c) for c in s)


def _cents(tok: str) -> int:
    neg = tok.startswith("-")
    t = tok.lstrip("-").replace(" ", "").replace(".", "")
    if "," in t:
        units, dec = t.split(",")
    else:
        units, dec = t, "00"
    v = int(units) * 100 + int(dec)
    return -v if neg else v


def _numbers(segment: str) -> list[int]:
    """Number tokens in a text segment. Columns are separated by 2+ spaces, thousands by one space or a dot.

    A chunk may have a word glued to it by a single space ("ENERGIE 70 691 227", "8 714 528 310,07 Total"):
    leading/trailing words are dropped before matching."""
    out = []
    for chunk in re.split(r"\s{2,}", segment.strip()):
        chunk = re.sub(r"^(?:[^\d\s-]\S*\s)+", "", chunk.strip())
        chunk = re.sub(r"(?:\s[^\d\s-]\S*)+$", "", chunk)
        if re.fullmatch(r"-?\d{1,3}(?:[ .]\d{3})+(?:,\d{2})?|-?\d+(?:,\d{2})?", chunk):
            out.append(_cents(chunk))
    return out


def pdf_text(path: Path) -> str:
    exe = shutil.which("pdftotext")
    if not exe:
        raise GeneralAccountError("pdftotext (poppler-utils) is required to read the general account PDFs")
    return subprocess.run([exe, "-layout", str(path), "-"], check=True, capture_output=True, text=True).stdout


def parse_summary(text: str, year: int | None = None) -> dict:
    """Tabel D -> {sections: {code: {label_fr, label_nl, <COLUMNS> in cents}}, total: {...}}."""
    text = _deglyph(text)
    lines = text.splitlines()
    start = next((i for i, ln in enumerate(lines) if "Samenvatting per FOD" in ln or "Récapitulation par SPF" in ln), None)
    if start is None:
        raise GeneralAccountError(f"{year}: table 'Samenvatting per FOD' not found")
    sections: dict[str, dict] = {}
    total = None
    i = start
    pending = None  # a section code printed alone on a line above its row (page-layout artefact)
    while i < len(lines):
        ln = lines[i]
        bare = re.fullmatch(r"\s*(\d{2})\s*", ln)
        if bare:
            pending = (bare.group(1), i)
        m = re.match(r"\s*(\d{2})\s{1,}([A-Z][^\d]*?)\s{2,}(.*)$", ln)
        if not m and pending and i - pending[1] <= 8 and pending[0] not in sections:
            mm = re.match(r"\s+([A-Z][^\d]*?)\s{2,}(.*)$", ln)
            if mm and re.search(r"[A-Z]{3}", mm.group(1)) and len(_numbers(mm.group(2))) >= 6:
                m = (pending[0], mm.group(1), mm.group(2))
                pending = None
        if isinstance(m, re.Match):
            m = (m.group(1), m.group(2), m.group(3)) if int(m.group(1)) <= 70 and re.search(r"[A-Z]{3}", m.group(2)) else None
        if m:
            code, label, rest = m[0], m[1].strip(), m[2]
            nums = _numbers(rest)
            j = i
            while len(nums) < 6 and j < i + 3:  # numbers pushed to a following line
                j += 1
                nums = _numbers(lines[j]) if len(_numbers(lines[j])) >= 6 else nums
            if len(nums) < 6:
                raise GeneralAccountError(f"{year}: section {code}: expected 6 amounts, found {len(nums)} in {ln.strip()!r}")
            vals = dict(zip(COLUMNS, nums[:6]))
            # the other-language label follows the numbers (and sometimes the code again)
            tail = re.sub(r"\s+\d{2}\s*$", "", rest)
            tail = _NUM.sub("", tail).strip()
            if code in sections:
                raise GeneralAccountError(f"{year}: section {code} listed twice")
            sections[code] = {"label_left": label, "label_right": re.sub(r"\s{2,}", " ", tail), **vals}
            i = j + 1
            continue
        if sections and re.match(r"\s*(Total|Totaal)\b", ln.strip()):
            nums = _numbers(ln.strip().split(None, 1)[1] if " " in ln.strip() else "")
            if len(nums) >= 6:
                total = dict(zip(COLUMNS, nums[:6]))
                break
        i += 1
    if not sections or total is None:
        raise GeneralAccountError(f"{year}: section rows or total row not found")
    # documents printed in whole euros round every cell: allow 1 euro per row, and 1 euro per row in the total
    whole_euros = all(v % 100 == 0 for s in sections.values() for v in (s[c] for c in COLUMNS))
    tol_row = 100 if whole_euros else 0
    for code, s in sections.items():
        for a, b, d in (("ce_credits", "ce_imputed", "ce_difference"), ("cl_credits", "cl_imputed", "cl_difference")):
            if abs(s[a] - s[b] - s[d]) > tol_row:
                raise GeneralAccountError(f"{year}: section {code}: {a} - {b} != {d} ({s[a]} - {s[b]} != {s[d]})")
    sums = {c: sum(s[c] for s in sections.values()) for c in COLUMNS}
    tol_total = 100 * len(sections) if whole_euros else 0
    dev = {c: sums[c] - total[c] for c in COLUMNS}
    if any(abs(v) > tol_total for v in dev.values()):
        raise GeneralAccountError(f"{year}: section rows {sums} do not add up to the printed total {total}")
    return {"sections": sections, "total": total,
            "control": {"rows_sum_to_total": True, "row_differences_ok": True, "printed_in": "euro" if whole_euros else "cent",
                        "max_rounding_deviation_eur": max(abs(v) for v in dev.values()) / 100}}


def _line_amount(text: str, pattern: str, what: str, year) -> int:
    for ln in text.splitlines():
        m = re.match(pattern, ln)
        if m:
            nums = _numbers(next(g for g in m.groups() if g is not None))
            if nums:
                return nums[0]
    raise GeneralAccountError(f"{year}: economic line {what} not found")


def parse_economic(text: str, year: int | None = None) -> dict:
    """Class 8 lines 821 (interest on public debt) and 891 (repayment of consolidated debt), in cents."""
    text = _deglyph(text)
    # the table is printed French-left (2017-2024) or Dutch-left (2025): accept both label languages
    return {
        "interest_821": _line_amount(text, r"\s*821\s+(?:Int\S+rêts de la dette publique|Renten op overheidsschuld)\s+(.*)$", "821", year),
        "repayment_891": _line_amount(
            text, r"\s*891\s+(?:Remboursement de la dette publique|Aflossingen van de geconsolideerde overheidsschuld)\D*?\s{2,}(.*)$", "891", year),
        # 881700 "other financial products": includes purchases of securities, but also derivatives and exchange differences
        "other_financial_881700": _line_amount(text, r"\s*881700\s+(?:Autres produits financiers|Andere financiële producten)\s+(.*)$", "881700", year),
        "class8_total": _line_amount(text, r"\s*(?:CLASSE 8\s+(.*?)\s*KLASSE 8|KLASSE 8\s+(.*?)\s*CLASSE 8)", "class 8", year),
    }


def parse_text(text: str, year: int) -> dict:
    m = re.search(r"BEGROTING (\d{4}) UITGAVEN", text)
    if not m or int(m.group(1)) != year:
        raise GeneralAccountError(f"expected budget year {year}, document says {m.group(1) if m else 'nothing'}")
    return {"year": year, **parse_summary(text, year), "economic": parse_economic(text, year)}


def parse_year(raw: Path, year: int) -> dict | None:
    meta = DOCUMENTS[year]
    path = Path(raw) / "dekamer" / meta["file"]
    if not path.exists():
        return None
    d = parse_text(pdf_text(path), year)
    d["source"] = {"publisher": PUBLISHER, "document": meta["doc"], "date": meta["date"], "file": meta["file"],
                   "url": doc_url(meta["file"]), "table": "Tabel D / Tableau D (Samenvatting per FOD)"}
    return d
