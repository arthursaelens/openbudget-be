"""Fetch + cache source documents (HTML/PDF) as plain text; quote matching."""
from __future__ import annotations

import hashlib
import io
import json
import re
import unicodedata
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path

from . import config

UA = "openbudget-be verifier (open-source budget transparency project)"
BLOCK_CODES = {401, 403, 429, 451, 503}
BLOCK_MARKERS = ("just a moment", "captcha", "enable javascript", "access denied", "verify you are human")


@dataclass
class Doc:
    ok: bool
    text: str = ""
    error: str = ""
    cached: bool = False


class _Text(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript"):
            self.skip += 1
        elif tag in ("p", "br", "li", "tr", "div", "h1", "h2", "h3", "h4"):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript") and self.skip:
            self.skip -= 1

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def html_to_text(html: str) -> str:
    p = _Text()
    p.feed(html)
    return "".join(p.parts)


def pdf_to_text(data: bytes) -> str:
    from pypdf import PdfReader
    r = PdfReader(io.BytesIO(data))
    return "\n".join((pg.extract_text() or "") for pg in r.pages)


def _to_text(data: bytes, ctype: str, url: str) -> str:
    if data[:5] == b"%PDF-" or "pdf" in ctype or url.lower().split("?")[0].endswith(".pdf"):
        return pdf_to_text(data)
    return html_to_text(data.decode("utf-8", errors="replace"))


def _cache_file(url: str) -> Path:
    return config.RAW / "sources" / (hashlib.sha1(url.encode()).hexdigest()[:16] + ".json")


def get_doc(url: str, offline: bool = False, refresh: bool = False) -> Doc:
    cf = _cache_file(url)
    if cf.exists() and not refresh:
        return Doc(True, json.loads(cf.read_text())["text"], cached=True)
    if offline:
        return Doc(False, error="not cached (offline)")
    try:
        if url.startswith("file://") or not re.match(r"^https?://", url):
            path = Path(url.removeprefix("file://"))
            data, ctype = path.read_bytes(), ""
        else:
            import httpx
            with httpx.Client(headers={"User-Agent": UA}, follow_redirects=True, timeout=30) as c:
                r = c.get(url)
            if r.status_code in BLOCK_CODES:
                return Doc(False, error=f"HTTP {r.status_code} (blocked?)")
            if r.status_code >= 400:
                return Doc(False, error=f"HTTP {r.status_code}")
            data, ctype = r.content, r.headers.get("content-type", "")
        text = _to_text(data, ctype, url)
    except Exception as e:  # noqa: BLE001 - any failure means unreachable, not a verdict
        return Doc(False, error=f"{type(e).__name__}: {e}"[:200])
    low = text[:3000].lower()
    if len(text.strip()) < 2000 and any(m in low for m in BLOCK_MARKERS):
        return Doc(False, error="bot challenge page")
    if not text.strip():
        return Doc(False, error="no extractable text (scanned PDF?)")
    cf.parent.mkdir(parents=True, exist_ok=True)
    cf.write_text(json.dumps({"url": url, "text": text}, ensure_ascii=False))
    return Doc(True, text)


def normalise(s: str) -> str:
    s = unicodedata.normalize("NFKC", s)
    s = s.replace("­", "")
    s = re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", s)  # hyphenation at line breaks
    s = s.translate({ord(c): "'" for c in "‘’‚′`´"})
    s = s.translate({ord(c): '"' for c in "“”„«»"})
    s = s.translate({ord(c): "-" for c in "‐‑‒–—−"})
    return re.sub(r"\s+", " ", s).strip().lower()


def quote_match(quote: str, text: str) -> float:
    """Score 0..1: 1.0 if the normalised quote is a substring, else fuzzy partial ratio."""
    q, t = normalise(quote), normalise(text)
    if not q:
        return 0.0
    if q in t:
        return 1.0
    from rapidfuzz import fuzz
    return fuzz.partial_ratio(q, t) / 100.0


def quote_has_amount(quote: str, amount_in_source: str) -> bool:
    q, a = normalise(quote), normalise(amount_in_source)
    if a and a in q:
        return True
    m = re.search(r"\d[\d.,  ]*\d|\d", amount_in_source)
    return bool(m and normalise(m.group(0)) in q)
