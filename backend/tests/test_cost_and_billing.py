"""Cost regression, active-minute billing integrity, caching, and Drive link tests."""
from __future__ import annotations

import json
from datetime import timedelta

import pytest

from app.core.config import settings
from app.core.db import utcnow
from app.models.ai import InterviewSession
from app.models.commerce import Enrollment, ORDER_PAID, Order, OrderItem
from app.models.identity import ROLE_INSTRUCTOR, ROLE_SUPER_ADMIN
from app.services.ai import AIResult, set_provider
from app.services.ai.cache_service import ai_cache
from app.services.ai.interview_service import evaluate_answer
from app.services.ai.telemetry import estimate_cost_inr


@pytest.fixture()
def local_ai(monkeypatch):
    set_provider(None)
    ai_cache.clear()
    monkeypatch.setattr(settings, "DEEPSEEK_API_KEY", "")
    monkeypatch.setattr(settings, "AI_LOCAL_FALLBACK", True)
    yield
    set_provider(None)
    ai_cache.clear()


class CountingProvider:
    """Test AI provider that records call count and simulated token usage."""

    name = "counting-deepseek-sim"

    def __init__(self) -> None:
        self.calls: list[dict] = []

    def complete(self, system, user, *, temperature=0.4, max_tokens=1200, json_mode=False):
        prompt_tokens = max(50, (len(system) + len(user)) // 4)
        text = user or ""

        if "interview questions" in text:
            payload = {
                "questions": [
                    {
                        "question": "Describe a production ETL failure you resolved.",
                        "category": "technical",
                        "focus": "Root cause and idempotency",
                    }
                ]
            }
            completion_tokens = 65
        elif "Score the answer" in text:
            n = len(self.calls) + 1
            payload = {
                "score": 82,
                "technical": 84,
                "communication": 80,
                "clarity": 81,
                "strengths": ["Clear trade-off discussion"],
                "improvements": ["Mention SLA alert thresholds"],
                "ideal_answer": "Check watermarks, retry idempotently, and alert on lag.",
                "rolling_summary": f"Turn {n}: solid grasp of ETL reliability and partitioning.",
                "next_question": {
                    "question": f"Turn {n + 1}: How would you partition high-skew tables in Spark?",
                    "category": "system_design",
                    "focus": "Salting, broadcast joins, AQE",
                },
            }
            completion_tokens = 140
        elif "Average answer score" in text:
            payload = {
                "summary": "Consistent strong performance across core engineering turns.",
                "top_strengths": ["Idempotent pipeline design"],
                "focus_areas": ["Alerting SLOs"],
                "practice_questions": ["Explain AQE skew handling."],
                "communication": 80,
                "technical": 84,
                "confidence": 79,
            }
            completion_tokens = 130
        elif "applicant tracking" in text:
            payload = {
                "score": 78,
                "matched_keywords": ["python", "sql"],
                "missing_keywords": ["terraform"],
                "recommendations": ["Add IaC metrics where genuine."],
                "section_scores": {"summary": 80, "skills": 82, "experience": 76},
            }
            completion_tokens = 110
        elif "Rewrite each bullet" in text:
            payload = {"bullets": ["Engineered idempotent Spark jobs reducing failures by 25%."]}
            completion_tokens = 45
        else:
            payload = {"summary": "Experienced data engineer specializing in SQL and PySpark."}
            completion_tokens = 50

        self.calls.append(
            {
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "max_tokens": max_tokens,
            }
        )
        return AIResult(
            text=json.dumps(payload),
            model="deepseek-chat",
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
        )


@pytest.fixture()
def counting_ai():
    ai_cache.clear()
    provider = CountingProvider()
    set_provider(provider)
    try:
        yield provider
    finally:
        set_provider(None)
        ai_cache.clear()


def test_interview_cost_regression_bank_first_combined_turns_and_cache(
    client, make_user, auth_headers, make_plan, activate_subscription, counting_ai
):
    user = make_user("cost.reg@example.com")
    plan = make_plan(slug="cost-plan", product_code="INTERVIEW_COACH", interview_minutes=120)
    activate_subscription(user.id, plan.id)
    hdr = auth_headers("cost.reg@example.com")

    # 1. Start without resume/JD -> should use Question Bank for Q1 (0 LLM calls!)
    started = client.post(
        "/api/v1/interviews",
        headers=hdr,
        json={"job_role": "Data Engineer", "difficulty": "medium", "duration_minutes": 60},
    )
    assert started.status_code == 201, started.text
    assert started.json()["question"]["seq"] == 1
    assert len(counting_ai.calls) == 0
    sid = started.json()["session"]["id"]

    # 2. Skipped / "idk" answer -> deterministic guard (0 LLM calls!)
    skipped = client.post(
        f"/api/v1/interviews/{sid}/answer",
        headers=hdr,
        json={"answer": "skip"},
    )
    assert skipped.status_code == 200, skipped.text
    assert skipped.json()["evaluation"]["score"] <= 15.0
    assert len(counting_ai.calls) == 0

    # 3. Run 4 substantive answered turns -> ONLY 1 combined LLM call per turn!
    prompt_sizes = []
    for i in range(4):
        ans = client.post(
            f"/api/v1/interviews/{sid}/answer",
            headers=hdr,
            json={
                "answer": (
                    f"Turn {i + 1}: I use Bronze-Silver-Gold Delta Lakehouse layers with watermark "
                    "tracking, MERGE deduplication, and automated data quality expectations."
                )
            },
        )
        assert ans.status_code == 200, ans.text
        prompt_sizes.append(counting_ai.calls[-1]["prompt_tokens"])

    assert len(counting_ai.calls) == 4  # 1 combined call per substantive turn, NOT 8+!
    # Prompt tokens stay tightly bounded (no quadratic full-transcript bloat)
    assert max(prompt_sizes) < 600
    assert max(prompt_sizes) - min(prompt_sizes) < 150

    # 4. Finish interview -> 1 final report call
    fin = client.post(f"/api/v1/interviews/{sid}/finish", headers=hdr)
    assert fin.status_code == 200
    assert len(counting_ai.calls) == 5

    # Reloading finish returns cached report with 0 extra LLM calls
    fin2 = client.post(f"/api/v1/interviews/{sid}/finish", headers=hdr)
    assert fin2.status_code == 200
    assert len(counting_ai.calls) == 5

    # Estimate INR costs across 10m (4 turns), 30m (8 turns), 60m (12 turns) using measured averages
    avg_in = sum(c["prompt_tokens"] for c in counting_ai.calls) / len(counting_ai.calls)
    avg_out = sum(c["completion_tokens"] for c in counting_ai.calls) / len(counting_ai.calls)
    cost_per_call = estimate_cost_inr("deepseek-chat", int(avg_in), int(avg_out))
    cost_10m = round(cost_per_call * 5, 4)   # 4 turns + 1 report
    cost_30m = round(cost_per_call * 9, 4)   # 8 turns + 1 report
    cost_60m = round(cost_per_call * 13, 4)  # 12 turns + 1 report
    assert cost_10m < 0.25
    assert cost_30m < 0.45
    assert cost_60m < 0.65

    # 5. Cache hit check on repeated evaluation & ATS
    ai_cache.clear()
    first = evaluate_answer("What is Lakehouse?", "Delta tables unify batch and streaming data.", "Data Engineer")
    second = evaluate_answer("What is Lakehouse?", "Delta tables unify batch and streaming data.", "Data Engineer")
    assert first["cached"] is False
    assert second["cached"] is True
    assert second["tokens"] == 0
    assert ai_cache.stats()["hit_rate"] >= 0.5


def test_active_minute_billing_excludes_idle_pauses_and_grace(
    client, make_user, auth_headers, make_plan, activate_subscription, local_ai, db
):
    user = make_user("billing.active@example.com")
    plan = make_plan(slug="bill-active-plan", product_code="INTERVIEW_COACH", interview_minutes=60)
    activate_subscription(user.id, plan.id)
    hdr = auth_headers("billing.active@example.com")

    started = client.post(
        "/api/v1/interviews",
        headers=hdr,
        json={"job_role": "Data Engineer", "duration_minutes": 30},
    )
    sid = started.json()["session"]["id"]

    # Grace period check: immediate heartbeat (<30s) bills 0 minutes
    hb0 = client.post(f"/api/v1/interviews/{sid}/heartbeat", headers=hdr)
    assert hb0.status_code == 200
    assert hb0.json()["session"]["minutes_billed"] == 0

    # Simulate an abandoned/disconnected 40-minute idle gap -> capped at 90s (~2 billed mins, NOT 40!)
    row = db.get(InterviewSession, sid)
    meta = dict(row.billing_meta_json or {})
    meta["last_heartbeat_at"] = (utcnow() - timedelta(minutes=40)).isoformat()
    row.billing_meta_json = meta
    db.commit()

    hb1 = client.post(f"/api/v1/interviews/{sid}/heartbeat", headers=hdr)
    assert hb1.status_code == 200
    assert hb1.json()["session"]["active_seconds"] <= 95
    billed_after_gap = hb1.json()["session"]["minutes_billed"]
    assert 1 <= billed_after_gap <= 2

    # Pause -> simulate 25 minutes paused -> Resume -> active_seconds & minutes_billed MUST NOT increase!
    p = client.post(f"/api/v1/interviews/{sid}/pause", headers=hdr)
    assert p.status_code == 200
    assert p.json()["session"]["paused"] is True

    db.expire_all()
    row = db.get(InterviewSession, sid)
    meta = dict(row.billing_meta_json or {})
    meta["last_heartbeat_at"] = (utcnow() - timedelta(minutes=25)).isoformat()
    row.billing_meta_json = meta
    db.commit()

    # Heartbeat while paused does not advance clock
    hb_paused = client.post(f"/api/v1/interviews/{sid}/heartbeat", headers=hdr)
    assert hb_paused.json()["session"]["minutes_billed"] == billed_after_gap

    r = client.post(f"/api/v1/interviews/{sid}/resume", headers=hdr)
    assert r.status_code == 200
    assert r.json()["session"]["paused"] is False
    assert r.json()["session"]["minutes_billed"] == billed_after_gap


def test_drive_material_links_pinning_and_video_upload_removal(
    client, make_user, auth_headers, make_course, db
):
    inst = make_user("inst.drive@example.com", role=ROLE_INSTRUCTOR)
    student = make_user("stu.drive@example.com")
    course = make_course(slug="drive-link-course", instructor_user_id=inst.id)

    order = Order(order_ref="ORD-DRV-1", user_id=student.id, status=ORDER_PAID)
    db.add(order)
    db.flush()
    item = OrderItem(
        order_id=order.id,
        item_type="course",
        course_id=course.id,
        title_snapshot=course.title,
        unit_price_inr=course.price_inr,
        quantity=1,
        line_total_inr=course.price_inr,
    )
    db.add(item)
    db.flush()
    db.add(Enrollment(order_id=order.id, order_item_id=item.id, user_id=student.id, course_id=course.id, status="active"))
    db.commit()

    inst_hdr = auth_headers("inst.drive@example.com")
    stu_hdr = auth_headers("stu.drive@example.com")

    # 1. Uploading kind="video" via file upload is rejected cleanly
    vid_upload = client.post(
        f"/api/v1/admin/courses/{course.id}/materials",
        headers=inst_hdr,
        data={"title": "Video", "kind": "video"},
        files={"file": ("notes.pdf", b"%PDF-1.4\n%fake\n", "application/pdf")},
    )
    assert vid_upload.status_code == 422

    # 2. Unsafe URL schemes / loopback SSRF rejected on Drive link endpoint
    for bad_url in ("http://drive.google.com/file/d/abc123456789/view", "javascript:alert(1)", "https://127.0.0.1/video"):
        bad = client.post(
            f"/api/v1/admin/courses/{course.id}/materials/link",
            headers=inst_hdr,
            json={"title": "Bad", "external_url": bad_url},
        )
        assert bad.status_code == 422

    # 3. Valid HTTPS Google Drive link succeeds, can be pinned, and appears in student room
    created = client.post(
        f"/api/v1/admin/courses/{course.id}/materials/link",
        headers=inst_hdr,
        json={
            "title": "Module 1 Recording",
            "external_url": "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing",
            "description": "Watch at 1.25x and review attached SQL worksheet.",
            "kind": "recording",
            "is_pinned": True,
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["is_pinned"] is True
    assert "instructor controls" in created.json()["sharing_note"].lower()

    room = client.get(f"/api/v1/me/courses/{course.slug}", headers=stu_hdr)
    assert room.status_code == 200
    mats = room.json()["course_materials"]
    assert len(mats) == 1
    assert mats[0]["title"] == "Module 1 Recording"
    assert mats[0]["is_pinned"] is True
    assert mats[0]["external_url"].startswith("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view")


def test_public_ai_health_reports_local_mode_and_cache_stats(client, local_ai):
    res = client.get("/api/v1/public/ai-health")
    assert res.status_code == 200
    body = res.json()
    assert body["mode"] in ("local_offline", "live", "unconfigured")
    assert "cache" in body
    assert "hit_rate" in body["cache"]


def test_resume_parse_short_tech_ats_and_template_exports(client, make_user, auth_headers, local_ai):
    from app.services.resume.parse import local_ats_score, parse_resume

    parsed = parse_resume(
        "Aarav Sharma\nBengaluru, India\naarav@example.com | +91 9876543210\n\n"
        "SKILLS\nPython, SQL, BI, AI\n\n"
        "PROJECTS\nOneLake Analytics\n- Built Power BI semantic layer cutting load time 30%\n\n"
        "ACHIEVEMENTS\n- Won company Data Hackathon 2025\n"
    )
    assert parsed["contact"]["location"] == "Bengaluru, India"
    assert "Won company Data Hackathon 2025" in parsed["achievements"]

    ats = local_ats_score(parsed, "Need Python, SQL, BI, AI and OneLake projects experience.")
    assert "bi" in ats["jd_match"]["matched"]
    assert "ai" in ats["jd_match"]["matched"]

    make_user("tpl.export@example.com")
    hdr = auth_headers("tpl.export@example.com")
    res = client.post(
        "/api/v1/resumes",
        headers=hdr,
        json={"title": "Modern Export", "template_id": "classic", "target_role": "BI Engineer", "data": parsed},
    ).json()

    pdf_modern = client.get(f"/api/v1/resumes/{res['id']}/export/pdf?template_id=modern", headers=hdr)
    assert pdf_modern.status_code == 200
    assert pdf_modern.content.startswith(b"%PDF-")

    docx_min = client.get(f"/api/v1/resumes/{res['id']}/export/docx?template_id=minimal", headers=hdr)
    assert docx_min.status_code == 200
    assert docx_min.content.startswith(b"PK\x03\x04")


def test_expanded_curated_question_bank_retrieval(db):
    from app.services.ai.question_bank import CURATED_BANK, LocalQuestionBankRetriever

    assert len(CURATED_BANK) >= 12
    retriever = LocalQuestionBankRetriever(db)
    fabric = retriever.retrieve(role="Microsoft Fabric Data Engineer", difficulty="hard", limit=4)
    assert len(fabric) == 4
    assert any("fabric" in q.role.lower() or "lakehouse" in q.question.lower() for q in fabric)

