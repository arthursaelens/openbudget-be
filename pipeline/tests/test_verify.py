import datetime as dt
from pathlib import Path

import pytest

from openbudget import config, sources, verify as V
from openbudget.units import parse_amount

FIX = Path(__file__).parent / "fixtures"
REF = {"year": "2024", "total": 335288.0, "cofog": {"GF07": 49580.0, "GF10": 140000.0}}


@pytest.fixture(autouse=True)
def raw_cache(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "RAW", tmp_path / "raw")


@pytest.mark.parametrize("text,mio", [
    ("1,2 mld euro", 1200), ("€1.2bn", 1200), ("1,2 milliard d'euros", 1200), ("500 miljoen", 500),
    ("350 million EUR", 350), ("€ 2,5 miljard", 2500), ("1.234,5 mio €", 1234.5), ("1,234.5 million", 1234.5),
    ("1.200 mio euro", 1200), ("4.070 (miljoen euro)", 4070), ("4.070 (in miljoen euro)", 4070),
    ("2,5 (milliards d'euros)", 2500), ("1,2 [mld €]", 1200), ("350 (in millions of euros)", 350), ("750k€", 0.75), ("EUR 3 md", 3000), ("12.500.000 euro", 12.5),
])
def test_parse_amount(text, mio):
    a = parse_amount(text)
    assert a is not None and a.mio_eur == pytest.approx(mio)


def test_parse_amount_rejects_bare_number():
    assert parse_amount("in 2027") is None


def est(**kw):
    e = dict(estimator="fpb", amount_mio_eur=1200, source="s1", amount_in_source="1,2 mld euro",
             quote="1,2 miljard euro", independent=True)
    e.update(kw)
    return e


def prop(**kw):
    p = dict(id="x", direction="revenue-increase", cofog=["GF07"], last_reviewed="2026-11-01",
             sources=[dict(id="s1", url=(FIX / "source.html").as_uri(), publisher="A"),
                      dict(id="s2", url="file:///nope", publisher="B")],
             estimates=[est()])
    p.update(kw)
    return p


def statuses(checks, cid):
    return [c["status"] for c in checks if c["id"] == cid]


def test_sign():
    assert statuses(V.check_sign(prop()), "sign") == ["pass"]
    assert statuses(V.check_sign(prop(direction="spending-increase")), "sign") == ["fail"]
    assert statuses(V.check_sign(prop(direction="tax-cut", estimates=[est(amount_mio_eur=-5)])), "sign") == []
    assert statuses(V.check_sign(prop(direction="revenue-decrease", estimates=[est(amount_mio_eur=-5)])), "sign") == ["pass"]


def test_units():
    assert statuses(V.check_units(prop()), "units") == ["pass"]
    assert statuses(V.check_units(prop(estimates=[est(amount_mio_eur=1300)])), "units") == ["fail"]
    assert statuses(V.check_units(prop(estimates=[est(amount_in_source="n/a")])), "units") == ["manual"]
    assert statuses(V.check_units(prop(estimates=[est(amount_in_source=None)])), "units") == ["fail"]


def test_magnitude():
    assert statuses(V.check_magnitude(prop(), REF), "magnitude") == ["pass"]
    big = prop(estimates=[est(amount_mio_eur=20000)])
    assert statuses(V.check_magnitude(big, REF), "magnitude") == ["manual"]
    dom = prop(estimates=[est(amount_mio_eur=30000)], cofog=["GF07"])
    assert "COFOG" in V.check_magnitude(dom, REF)[0]["message"]


def test_two_sources():
    assert statuses(V.check_sources(prop()), "two-sources") == ["pass"]
    p = prop(sources=[dict(id="s1", publisher="A"), dict(id="s2", publisher=" a ")])
    assert statuses(V.check_sources(p), "two-sources") == ["fail"]


def test_staleness():
    old = V.check_staleness(prop(last_reviewed="2025-01-01"), dt.date(2026, 11, 28))
    assert statuses(old, "staleness") == ["warn"]
    assert statuses(V.check_staleness(prop(), dt.date(2026, 11, 28)), "staleness") == ["pass"]


def test_quote_html_with_hyphenation_and_curly_quotes():
    # source text has "ver-\nlaging"; quote with fuzzy differences still matches
    r = V.verify_proposal(prop(), REF, lambda u: sources.get_doc(u))
    assert statuses(r["checks"], "quote") == ["pass"]
    assert statuses(r["checks"], "quote-number") == ["pass"]
    hy = prop(estimates=[est(quote="mits de verlaging van de uitgaven wordt doorgevoerd", amount_in_source="x")])
    assert statuses(V.check_quotes(hy, lambda u: sources.get_doc(u)), "quote") == ["pass"]


def test_quote_not_in_source_and_missing_number():
    p = prop(estimates=[est(quote="De regering schrapt alle subsidies voor windmolens in 2030 volledig")])
    assert statuses(V.check_quotes(p, lambda u: sources.get_doc(u)), "quote") == ["fail"]
    p = prop(estimates=[est(quote="levert de maatregel op in 2027")])
    assert statuses(V.check_quotes(p, lambda u: sources.get_doc(u)), "quote-number") == ["fail"]


def test_pdf_source():
    p = prop(sources=[dict(id="s1", url=(FIX / "source.pdf").as_uri(), publisher="A"), dict(id="s2", publisher="B")],
             estimates=[est(quote="opbrengst van de bijdrage op 1,2 mld euro per jaar")])
    assert statuses(V.check_quotes(p, lambda u: sources.get_doc(u)), "quote") == ["pass"]


def test_unreachable_is_manual_not_fail():
    p = prop(sources=[dict(id="s1", url="file:///does/not/exist.html", publisher="A"), dict(id="s2", publisher="B")])
    r = V.verify_proposal(p, REF, lambda u: sources.get_doc(u))
    assert r["status"] == "needs-manual-check"
    assert statuses(r["checks"], "quote") == ["manual"]


def test_overall_pass_and_fail_and_write_status(tmp_path):
    p = prop(sources=[dict(id="s1", url=(FIX / "source.html").as_uri(), publisher="A"),
                      dict(id="s2", publisher="B", url="https://example.org")])
    r = V.verify_proposal(p, REF, lambda u: sources.get_doc(u))
    assert r["status"] == "pass"
    assert V.verify_proposal(prop(direction="spending-increase"), REF, lambda u: sources.get_doc(u))["status"] == "fail"
    d = tmp_path / "proposals"
    d.mkdir()
    (d / "a.yaml").write_text("id: a\n")
    (d / "b.yaml").write_text("id: b\nreview_status: human-verified\n")
    (d / "c.yaml").write_text("id: c\nreview_status: unreviewed\n")
    ch = V.write_status({"a": r, "b": r, "c": {"status": "fail", "checks": []}}, tmp_path)
    assert ch == ["a"]
    assert "review_status: machine-verified" in (d / "a.yaml").read_text()
    assert "human-verified" in (d / "b.yaml").read_text()
    assert "unreviewed" in (d / "c.yaml").read_text()
