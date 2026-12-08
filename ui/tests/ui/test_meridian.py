"""Playwright checks against the Meridian Pages lab (fixtures only).

Marked `ui` only (not smoke/sanity/regression) so DataHub pyramid counts stay 3/11/19.
"""

from __future__ import annotations

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect

pytestmark = pytest.mark.ui


def _connect(page, site_url: str) -> None:
    page.goto(site_url + "/meridian.html?v=lab1", wait_until="networkidle")
    page.get_by_role("button", name="Connect").click()
    page.locator("#chat-panel").wait_for(state="visible")


def test_meridian_lab_loads_without_forbidden_brands(page, site_url: str) -> None:
    page.goto(site_url + "/meridian.html?v=lab1", wait_until="networkidle")
    expect(page.locator("#connect-gate")).to_be_visible()
    body = page.locator("body").inner_text()
    assert "Not affiliated with GaussIQ" in body
    assert "Meridian (similar to GaussIQ)" in body
    assert "unpublished" in body.lower()
    assert "B" + "MC" not in body
    assert "Bea" + "con" not in body
    assert "AJ18991" not in body
    expect(page.locator('a[href="https://github.com/sanket-dhamke/HybridQualityAgent"]')).to_be_visible()
    expect(page.locator('a[href*="github.com/sanket-dhamke"]')).to_have_count(1)


def test_meridian_connect_opens_cases_tab(page, site_url: str) -> None:
    _connect(page, site_url)
    expect(page.locator("#monitor")).to_be_visible()
    expect(page.locator('.extra .tab[data-tab="cases"]')).to_have_attribute("aria-selected", "true")
    expect(page.locator("#tab-cases")).to_be_visible()
    expect(page.locator("#tab-cases")).to_contain_text("MER-1042")
    expect(page.locator("#health-live")).to_contain_text("DEGRADED")


def test_meridian_open_cases_kpi_selects_cases_tab(page, site_url: str) -> None:
    _connect(page, site_url)
    page.locator('[data-testid="kpi-last-suite"]').click()
    expect(page.locator('.extra .tab[data-tab="suites"]')).to_have_attribute("aria-selected", "true")
    page.locator('[data-testid="kpi-open-cases"]').click()
    expect(page.locator('.extra .tab[data-tab="cases"]')).to_have_attribute("aria-selected", "true")
    expect(page.locator("#tab-cases")).to_be_visible()


def test_meridian_golden_case_chip_shows_product_table(page, site_url: str) -> None:
    _connect(page, site_url)
    page.locator("#canned button").filter(has_text="golden-case").click()
    card = page.locator('[data-testid="product-card"]')
    expect(card).to_be_visible()
    expect(page.locator('[data-testid="product-headline"]')).to_contain_text(
        "Golden-case product suite passed (4/4)"
    )
    table = page.locator('[data-testid="product-table"]')
    expect(table).to_contain_text("RCA")
    expect(table).to_contain_text("Assignment")
    expect(table).to_contain_text("PASS")
    expect(page.locator('[data-testid="product-details"]')).to_contain_text("MER-981")
    expect(page.locator('[data-testid="product-verdict"]')).to_contain_text(
        "matched the golden record"
    )
    log = page.locator("#log")
    expect(log.locator(".msg.bot").first).to_contain_text("Golden-case product suite")
