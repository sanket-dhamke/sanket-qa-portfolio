"""Meridian Pages lab is original, Pages-safe, and does not clone GaussIQ UI."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FORBIDDEN = ("BMC", "Beacon", "GATEZO", "H2O", "Bedrock", "ODIN")


def _html() -> str:
    return (ROOT / "docs" / "meridian.html").read_text(encoding="utf-8")


def _css() -> str:
    return (ROOT / "docs" / "css" / "meridian.css").read_text(encoding="utf-8")


def _js() -> str:
    return (ROOT / "docs" / "js" / "meridian-lab.js").read_text(encoding="utf-8")


def _router() -> str:
    return (ROOT / "docs" / "js" / "meridian-router.js").read_text(encoding="utf-8")


def test_meridian_page_disclaimer_and_layout() -> None:
    text = _html()
    assert "Meridian (similar to GaussIQ)" in text
    assert "Not affiliated with GaussIQ" in text
    assert "Not their product" in text
    assert "This is not GaussIQ’s product" in text or "This is not GaussIQ's product" in text
    assert "not employment" in text.lower() or "Not employment" in text
    assert "not live production" in text.lower()
    assert "unpublished" in text.lower()
    assert "not a hosted app URL" in text or "not a hosted app" in text.lower()
    assert "cursor.com/apps" not in text
    assert "vercel.app" not in text
    assert "127.0.0.1" not in text
    assert "tmp-05145807b8ef7c4c" in text
    assert "HybridQualityAgent" in text
    assert "https://github.com/sanket-dhamke/HybridQualityAgent" in text
    assert text.count("github.com/sanket-dhamke") == 1
    assert 'id="connect-gate"' in text
    assert 'id="quality-dash"' in text
    assert 'id="chat-panel"' in text
    assert text.find('id="chat-panel"') < text.find('id="kpis"')
    assert text.find('id="chat-panel"') < text.find('id="quality-dash"')
    assert text.find('id="canned"') < text.find('id="q"')
    assert "Ask the quality agent" in text
    assert 'id="ask"' in text
    assert "<textarea" in text
    assert "Type a question" in text
    assert "Platform performance" in text
    assert "Ops KPIs" in text
    assert "cpu-chart" in text
    assert "mem-chart" in text
    assert 'id="svc-legend"' in text
    assert 'data-testid="qbank-toggle"' in text
    assert "Questions you can ask" in text
    assert "helios-desk-lab" in text
    assert "Try this out" in text
    assert "Memory MiB" in text
    assert 'data-testid="svc-scroll"' in text
    assert 'data-tab="cases"' in text
    assert 'id="tab-cases"' in text
    assert 'data-testid="tab-jumps"' in text
    assert 'data-testid="kpi-email"' in text
    assert 'data-jump="email"' in text
    assert 'data-tab="email"' in text
    assert 'id="tab-email"' in text
    assert 'id="btn-email-preview"' in text
    assert 'value="sanket.dhamke@gmail.com"' in text
    assert "Send preview now" in text
    assert "smtp.gmail.com" not in text.lower()
    assert "AJ18991" not in text
    assert "rocket-pack-lab" not in text
    assert "George Jetson" not in text
    assert "architecture.html?v=arch1" in text
    assert "gaussiq.html?v=chat11" in text
    assert "bedrock" not in text.lower()


def test_meridian_css_is_not_gaussiq_clone() -> None:
    css = _css()
    assert ".composer #ask" in css or "button#ask" in css
    assert "box-shadow" in css
    assert "5.5rem" in css
    assert "#f3efe6" in css
    assert ".table-scroll" in css
    assert "kpi-jump" in css
    assert "--ice:" in css
    assert "#12211c" not in css
    assert "#d08a4a" not in css
    assert "body.giq" not in css
    assert ".giq-header" not in css
    assert "Newsreader" in css or "newsreader" in css.lower()


def test_meridian_js_plain_language_and_no_hosted_url() -> None:
    js = _js()
    router = _router()
    assert "bedrock" not in js.lower()
    assert "amazonaws.com" not in js
    assert "insertBefore" in js
    assert 'showTab("cases")' in js
    assert "jumpTab" in js
    assert "SMTP" in js
    assert "Ruled out / not the cause" in js
    assert "MdnLabRouter" in js
    assert "MdnLabRouter" in router
    assert "GiqLab" not in js
    assert "GiqLab" not in router
    assert "cursor.com/apps" not in js
    assert "cursor.com/apps" not in router
    assert "MER-1042" in router
    assert "LEAF-SERIAL" in router
    assert "Why is MTTR high" in (ROOT / "docs" / "js" / "meridian-data.json").read_text(encoding="utf-8")


def test_meridian_tree_has_no_forbidden_brands() -> None:
    paths = [
        ROOT / "docs" / "meridian.html",
        ROOT / "docs" / "css" / "meridian.css",
        ROOT / "docs" / "js" / "meridian-router.js",
        ROOT / "docs" / "js" / "meridian-lab.js",
        ROOT / "docs" / "js" / "meridian-data.json",
    ]
    for path in paths:
        text = path.read_text(encoding="utf-8", errors="ignore")
        for word in FORBIDDEN:
            assert word not in text, f"{word} in {path}"


def test_meridian_data_is_original_helio_fixture() -> None:
    data = json.loads((ROOT / "docs" / "js" / "meridian-data.json").read_text(encoding="utf-8"))
    assert data["fixtures"]["services"]["tenant"] == "helios-desk-lab"
    ids = [c["id"] for c in data["fixtures"]["cases"]["items"]]
    assert "MER-1042" in ids
    assert "AJ18991" not in ids
    fired = [f["id"] for f in data["rca_report"]["fired"]]
    assert "LEAF-SERIAL" in fired
    assert "CERT-MISMATCH" not in fired
    svc = [s["id"] for s in data["fixtures"]["services"]["services"]]
    assert "ticket-ingest" in svc
    assert "signal-connector" not in svc
    assert "rec-path" in svc
    assert "rec-engine" not in svc


def test_protected_pages_were_not_edited_for_meridian() -> None:
    home = (ROOT / "docs" / "index.html").read_text(encoding="utf-8")
    gq = (ROOT / "docs" / "gaussiq.html").read_text(encoding="utf-8")
    arch = (ROOT / "docs" / "architecture.html").read_text(encoding="utf-8")
    console = (ROOT / "docs" / "console.html").read_text(encoding="utf-8")
    assert "meridian.html" not in home
    assert "meridian.html" not in gq
    assert "meridian.html" not in arch
    assert "meridian.html" not in console
    assert "gaussiq.html?v=chat11" in home
    assert "console.html" in home
