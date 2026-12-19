"""Tests for the free, zero-API-key, robots-compliant live question scraper."""
from __future__ import annotations

import json
import secrets

import httpx
from sqlalchemy import select

from app.models.ai import InterviewQuestionBank
from app.models.identity import ROLE_ADMIN, ROLE_USER
from app.services.ai.cache_service import ai_cache
from app.services.ai.live_scraper import (
    fetch_public_docs_questions,
    run_free_live_scrape,
    validate_public_https_url,
)


def test_ssrf_guard_blocks_private_loopback_and_non_https_urls():
    assert validate_public_https_url("http://learn.microsoft.com/en-us/fabric", resolve_dns=False) is None
    assert validate_public_https_url("https://localhost/admin", resolve_dns=False) is None
    assert validate_public_https_url("https://127.0.0.1/secret", resolve_dns=False) is None
    assert validate_public_https_url("https://169.254.169.254/latest/meta-data", resolve_dns=False) is None
    assert validate_public_https_url("https://10.0.0.5/internal", resolve_dns=False) is None
    assert validate_public_https_url("https://user:pass@example.com/docs", resolve_dns=False) is None
    assert validate_public_https_url("https://learn.microsoft.com/en-us/fabric", resolve_dns=False) is not None


def test_robots_txt_blocks_disallowed_paths_and_anti_bot_403_stops_cleanly():
    ai_cache.clear()
    seen_urls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen_urls.append(str(request.url))
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /private/\n")
        if request.url.path.startswith("/forbidden"):
            return httpx.Response(403, text="Forbidden")
        return httpx.Response(200, text="<html><h2>How does Delta Lake time travel work?</h2></html>", headers={"content-type": "text/html"})

    with httpx.Client(transport=httpx.MockTransport(handler)) as cli:
        blocked, err = fetch_public_docs_questions(
            "https://docs.example.com/private/internal-q",
            role_slug="data-engineer",
            role_title="Data Engineer",
            client=cli,
            force=True,
            resolve_dns=False,
        )
        assert blocked == []
        assert err == "blocked_by_robots_txt"
        assert "https://docs.example.com/private/internal-q" not in seen_urls

        ab_items, ab_err = fetch_public_docs_questions(
            "https://docs.example.com/forbidden",
            role_slug="data-engineer",
            role_title="Data Engineer",
            client=cli,
            force=True,
            resolve_dns=False,
        )
        assert ab_items == []
        assert ab_err == "stopped_http_403"


def test_free_live_scrape_parses_docs_and_stackexchange_and_deduplicates(db):
    ai_cache.clear()
    unique_suffix = secrets.token_hex(4)

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if "api.stackexchange.com" in url:
            payload = {
                "items": [
                    {
                        "is_answered": True,
                        "answer_count": 3,
                        "score": 42,
                        "title": f"How does Spark AQE coalesce shuffle partitions at runtime ({unique_suffix})?",
                        "tags": ["apache-spark", "pyspark"],
                        "link": "https://stackoverflow.com/questions/123456/spark-aqe",
                    }
                ]
            }
            return httpx.Response(200, text=json.dumps(payload), headers={"content-type": "application/json"})
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nAllow: /\n")
        html = (
            "<html><body>"
            "<nav><h2>Table of Contents</h2></nav>"
            f"<h2>Adaptive Query Execution Skew Join Handling {unique_suffix}</h2>"
            "</body></html>"
        )
        return httpx.Response(200, text=html, headers={"content-type": "text/html", "etag": '"v1"'})

    with httpx.Client(transport=httpx.MockTransport(handler)) as cli:
        res1 = run_free_live_scrape(
            db,
            role="Data Engineer",
            difficulty="medium",
            use_stackexchange=True,
            include_official_docs=True,
            limit=8,
            force=True,
            client=cli,
            resolve_dns=False,
        )
        assert res1["api_cost_inr"] == 0.0
        assert res1["inserted"] == 2
        assert len(res1["items"]) == 2

        # Second run hits cache / deduplication -> 0 duplicate inserts
        res2 = run_free_live_scrape(
            db,
            role="Data Engineer",
            difficulty="medium",
            use_stackexchange=True,
            include_official_docs=True,
            limit=8,
            force=False,
            client=cli,
            resolve_dns=False,
        )
        assert res2["inserted"] == 0
        assert res2["skipped_duplicates"] >= 2


def test_admin_question_bank_endpoints_enforce_rbac_and_ssrf(
    client, db, make_user, auth_headers, monkeypatch
):
    admin = make_user(f"qbank.adm.{secrets.token_hex(4)}@example.com", role=ROLE_ADMIN)
    stu = make_user(f"qbank.stu.{secrets.token_hex(4)}@example.com", role=ROLE_USER)
    ah = auth_headers(admin.email)
    sh = auth_headers(stu.email)

    # Students cannot view or trigger scraper
    assert client.get("/api/v1/admin/erp/question-bank", headers=sh).status_code == 403
    assert (
        client.post(
            "/api/v1/admin/erp/question-bank/scrape",
            headers=sh,
            json={"role": "Data Engineer"},
        ).status_code
        == 403
    )

    # Admin sees seeded bank + presets
    listed = client.get("/api/v1/admin/erp/question-bank", headers=ah)
    assert listed.status_code == 200, listed.text
    assert listed.json()["total"] >= 17
    assert len(listed.json()["presets"]) >= 6

    # Reject unsafe private/localhost URLs on scrape endpoint
    bad = client.post(
        "/api/v1/admin/erp/question-bank/scrape",
        headers=ah,
        json={"role": "Data Engineer", "custom_url": "http://127.0.0.1:8000/secret"},
    )
    assert bad.status_code in (400, 422)

    monkeypatch.setattr(
        "app.api.v1.admin_erp.run_free_live_scrape",
        lambda db, **kw: {
            "role_slug": "python-backend",
            "role_title": kw.get("role", "Python Backend"),
            "fetched": 1,
            "inserted": 1,
            "skipped_duplicates": 0,
            "robots_blocked": 0,
            "sources_checked": ["stackexchange:stackoverflow"],
            "errors": [],
            "api_cost_inr": 0.0,
            "items": [],
        },
    )
    ok = client.post(
        "/api/v1/admin/erp/question-bank/scrape",
        headers=ah,
        json={"role": "Python Backend"},
    )
    assert ok.status_code == 200, ok.text
    assert ok.json()["inserted"] == 1
    assert ok.json()["api_cost_inr"] == 0.0

    # Deactivate one item safely
    first_id = listed.json()["items"][0]["id"]
    deact = client.delete(f"/api/v1/admin/erp/question-bank/{first_id}", headers=ah)
    assert deact.status_code == 200
    assert db.get(InterviewQuestionBank, first_id).is_active is False


def test_scraper_filters_readme_intro_and_meta_lines():
    from app.services.ai.live_scraper import _heading_to_interview_question

    assert _heading_to_interview_question(
        "I have consider the following facts while preparting this document",
        "Backend Developer",
    ) is None
    assert _heading_to_interview_question("See https://github.com/example/repo", "Backend Developer") is None
    q = _heading_to_interview_question("How does Redis handle key eviction under memory pressure?", "Backend Developer")
    assert q == "How does Redis handle key eviction under memory pressure?"
