"""Unit + API integration tests for Conversational Interview Dialogue, Hints & Deep Report."""
from __future__ import annotations

import json
import secrets

import pytest
from sqlalchemy import select

from app.models.billing import PRODUCT_INTERVIEW, Product
from app.models.identity import ROLE_ADMIN, ROLE_USER
from app.services.ai import AIResult, LocalFallbackProvider, set_provider
from app.services.ai.conversation_service import MAX_TURNS_PER_QUESTION, build_hint, process_turn
from app.services.ai.dialogue_guards import (
    is_audio_check,
    is_explicit_move_on,
    is_greeting_only,
    is_non_substantive,
    is_stuck,
    sanitize_speech,
)
from app.services.ai.interview_service import score_rubric


class ConversationalFakeProvider:
    name = "conv_fake"

    def __init__(self) -> None:
        self.calls = 0

    def complete(self, system, user, *, temperature=0.4, max_tokens=1200, json_mode=False):
        self.calls += 1
        text = user or ""
        if "Return JSON: {\"interviewer_reply\"" in text:
            # First substantive turn probes; second substantive turn accepts
            turn2 = "Turn #2" in text or "Turn #3" in text or "Turn #4" in text
            payload = {
                "interviewer_reply": (
                    "Thank you Sagnik, that covers Redis eviction and write-through trade-offs. Ready for the next topic."
                    if turn2
                    else "No problem at all! Take a deep breath — how do you handle stale cache entries?"
                ),
                "intent": "satisfied_transition" if turn2 else "probe_deeper",
                "is_satisfied": turn2,
                "should_advance": turn2,
                "hint": None,
                "praised_concept": "TTL + write-through caching" if turn2 else "Redis caching",
            }
        elif '"hint_title"' in text:
            payload = {
                "hint_title": "Cache Invalidation Trade-offs",
                "hint_text": "Compare write-through consistency against cache-aside TTL complexity.",
                "mental_model": "Cache-Aside + Bounded Staleness",
                "guiding_questions": [
                    "What happens if the DB write commits before cache eviction fails?",
                    "How would a hot key stampede affect read replicas?",
                ],
            }
        elif '"strongest_answers"' in text:
            payload = {
                "strongest_answers": ["Solid Redis caching breakdown with eviction policy analysis."],
                "weakest_answers": [],
                "technical_gaps": ["Mention consistent hashing for shard rebalancing."],
                "repeated_mistakes": [],
                "communication_weaknesses": [],
                "resume_relevance": "Directly aligns with stated backend caching experience.",
                "areas_to_improve": ["Quantify p99 latency targets."],
                "learning_recommendations": ["Review distributed lock lease renewal."],
                "what_they_did_well": ["Structured trade-off explanation across turns."],
                "what_to_improve": ["Add failure-mode monitoring metrics."],
                "topics_to_revise": ["Redis persistence", "Consistent hashing"],
                "how_to_prepare": "Practice explaining write-behind durability guarantees under failover.",
                "practice_questions": ["How does Redis Sentinel promote a replica?"],
            }
        elif "interview questions" in text:
            payload = {
                "questions": [
                    {
                        "question": "How would you design a distributed read-through cache with Redis?",
                        "category": "system_design",
                        "focus": "Eviction policies, stampede prevention, invalidation",
                    }
                ]
            }
        elif "Score the answer" in text:
            payload = {
                "score": 84,
                "technical": 86,
                "communication": 82,
                "clarity": 83,
                "strengths": ["Addressed eviction policies and invalidation"],
                "improvements": ["Mention thundering herd mutex"],
                "ideal_answer": "Combine cache-aside with short TTLs, jitter, and single-flight locks.",
            }
        else:
            payload = {"ok": True}

        return AIResult(
            text=json.dumps(payload),
            model="fake-conv-1",
            prompt_tokens=20,
            completion_tokens=30,
        )


@pytest.fixture()
def conv_fake_ai():
    p = ConversationalFakeProvider()
    set_provider(p)
    yield p
    set_provider(None)


def _ensure_interview_product(db):
    if db.execute(select(Product).where(Product.code == PRODUCT_INTERVIEW)).scalar_one_or_none() is None:
        db.add(Product(code=PRODUCT_INTERVIEW, name="AI Interview Coach", is_enabled=True))
        db.commit()


def test_dialogue_guards_and_six_factor_rubric():
    assert is_non_substantive("hi hi hi") is True
    assert is_non_substantive("can you hear me") is True
    assert is_non_substantive("skip") is True
    assert is_non_substantive("We use Redis with an LRU policy and write-through locks") is False

    assert is_audio_check("am i audible right now") is True
    assert is_greeting_only("hello there") is True
    assert is_stuck("I don't know where to start") is True
    assert is_explicit_move_on("let's move on please") is True

    cleaned = sanitize_speech(
        "No problem at all! Thanks Sagnik, Sagnik, let's take a deep breath. What breaks first?",
        candidate_name="Sagnik Saha",
    )
    assert "deep breath" not in cleaned.lower()
    assert "no problem at all" not in cleaned.lower()
    assert "sagnik" not in cleaned.lower()

    # Anti-pity collapse when technical and relevance are negligible
    zeroed = score_rubric({"technical_correctness": 1.0, "relevance": 1.0, "communication_clarity": 15.0})
    assert zeroed["overall_score"] == 0.0

    # Clamping prevents individual categories exceeding their rubric weights
    normal = score_rubric(
        {
            "technical_correctness": 40,
            "relevance": 25,
            "communication_clarity": 15,
            "problem_solving": 15,
            "practical_examples": 15,
            "answer_structure": 10,
        }
    )
    assert normal["overall_score"] == 100.0


def test_conversation_service_turn_ladder_and_hint_fallback():
    # Turn 1 must never auto-advance without explicit move-on
    set_provider(LocalFallbackProvider())
    try:
        t1 = process_turn(
            role="Backend Developer",
            company="Acme",
            difficulty="medium",
            question_number=1,
            question_text="Explain connection pooling.",
            candidate_message="Connection pools reuse TCP sockets across HTTP worker requests to reduce handshake latency.",
            dialogue_history=[],
            turn_index=1,
        )
        assert t1.should_advance is False

        # Repeat stuck advances cleanly on turn 2
        stuck2 = process_turn(
            role="Backend Developer",
            company="Acme",
            difficulty="medium",
            question_number=1,
            question_text="Explain connection pooling.",
            candidate_message="still idk",
            dialogue_history=[{"role": "candidate", "text": "no idea"}],
            turn_index=2,
        )
        assert stuck2.should_advance is True
        assert stuck2.score_now is True

        # Exceeding MAX_TURNS_PER_QUESTION expires & advances
        expired = process_turn(
            role="Backend Developer",
            company="Acme",
            difficulty="medium",
            question_number=1,
            question_text="Explain connection pooling.",
            candidate_message="Also we monitor idle wait times.",
            dialogue_history=[{"role": "candidate", "text": "Pool sizing matches CPU and DB limits."}],
            turn_index=MAX_TURNS_PER_QUESTION + 1,
        )
        assert expired.should_advance is True

        # Deterministic structured hint never crashes when offline
        hint = build_hint(
            role="Backend Developer",
            company="Acme",
            question_text="Explain connection pooling.",
            expected_concepts=["max connections", "timeout"],
        )
        assert hint["hint_title"]
        assert hint["hint_text"]
        assert len(hint["guiding_questions"]) >= 2
    finally:
        set_provider(None)


def test_conversational_api_lifecycle_hints_idor_and_deep_report(
    client, db, make_user, auth_headers, make_plan, activate_subscription, conv_fake_ai
):
    _ensure_interview_product(db)
    stu = make_user(f"conv.stu.{secrets.token_hex(4)}@example.com", role=ROLE_USER)
    other = make_user(f"conv.oth.{secrets.token_hex(4)}@example.com", role=ROLE_USER)
    plan = make_plan(
        slug=f"conv-min-{secrets.token_hex(3)}",
        product_code=PRODUCT_INTERVIEW,
        price="499.00",
        interview_minutes=60,
    )
    activate_subscription(stu.id, plan.id)
    activate_subscription(other.id, plan.id)
    sh = auth_headers(stu.email)
    oh = auth_headers(other.email)

    started = client.post(
        "/api/v1/interviews",
        headers=sh,
        json={"job_role": "Backend Developer", "company": "CloudCo", "job_description": "Redis systems"},
    )
    assert started.status_code == 201, started.text
    sid = started.json()["session"]["id"]

    # 1. Greeting does not increment substantive turn count or advance
    greet = client.post(
        f"/api/v1/interviews/{sid}/converse",
        headers=sh,
        json={"message": "hello"},
    )
    assert greet.status_code == 200, greet.text
    assert greet.json()["turn"]["turn_count"] == 0
    assert greet.json()["turn"]["should_advance"] is False
    assert greet.json()["evaluation"] is None

    # 2. Explicit Hint endpoint works and does not advance or score
    hint_res = client.post(f"/api/v1/interviews/{sid}/hint", headers=sh)
    assert hint_res.status_code == 200, hint_res.text
    assert hint_res.json()["hint_title"] == "Cache Invalidation Trade-offs"
    assert hint_res.json()["hint_used"] is True

    # 3. IDOR check: another user cannot access hint or converse on victim's session
    assert client.post(f"/api/v1/interviews/{sid}/hint", headers=oh).status_code == 404
    assert (
        client.post(f"/api/v1/interviews/{sid}/converse", headers=oh, json={"message": "hi"}).status_code
        == 404
    )

    # 4. Substantive Turn 1 probes deeper (should_advance=False) & sanitizes speech clichés
    probe = client.post(
        f"/api/v1/interviews/{sid}/converse",
        headers=sh,
        json={"message": "We put a Redis cache-aside layer in front of PostgreSQL with per-key TTLs."},
    )
    assert probe.status_code == 200, probe.text
    p_turn = probe.json()["turn"]
    assert p_turn["turn_count"] == 1
    assert p_turn["should_advance"] is False
    assert "deep breath" not in p_turn["interviewer_reply"].lower()
    assert "no problem at all" not in p_turn["interviewer_reply"].lower()

    # 5. Substantive Turn 2 satisfies criteria -> evaluates cumulative answer & advances to Q2
    adv = client.post(
        f"/api/v1/interviews/{sid}/converse",
        headers=sh,
        json={
            "message": (
                "For stale reads we publish invalidation events on DB commits and cap thundering "
                "herd misses using single-flight mutex locks with jittered LRU eviction."
            )
        },
    )
    assert adv.status_code == 200, adv.text
    body = adv.json()
    assert body["turn"]["should_advance"] is True
    assert body["evaluation"]["score"] == 84.0
    assert body["next_question"]["seq"] == 2

    # 6. GET session restores full multi-turn dialogue & turn metadata
    restored = client.get(f"/api/v1/interviews/{sid}", headers=sh)
    assert restored.status_code == 200
    t1_row = restored.json()["turns"][0]
    assert t1_row["hint_used"] is True
    assert t1_row["turn_count"] == 2
    assert len(t1_row["dialogue"]) >= 6

    # 7. Finish produces deep report with readiness, six-factor facets & question reviews
    fin = client.post(f"/api/v1/interviews/{sid}/finish", headers=sh)
    assert fin.status_code == 200, fin.text
    rep = fin.json()["report"]
    assert rep["average_score"] == 84.0
    assert rep["readiness"]
    assert rep["facets"]
    assert len(rep["question_reviews"]) >= 1
    assert "Redis persistence" in rep["topics_to_revise"]


def test_welcome_greeting_feedback_and_answer_linked_followup(
    client, db, make_user, auth_headers, make_plan, activate_subscription, conv_fake_ai
):
    from app.services.ai.interview_service import extract_answer_bridge
    from app.services.ai.live_scraper import resolve_preset

    _ensure_interview_product(db)
    stu = make_user(f"greet.stu.{secrets.token_hex(4)}@example.com", role=ROLE_USER)
    plan = make_plan(
        slug=f"greet-min-{secrets.token_hex(3)}",
        product_code=PRODUCT_INTERVIEW,
        price="499.00",
        interview_minutes=60,
    )
    activate_subscription(stu.id, plan.id)
    sh = auth_headers(stu.email)

    # Preset includes curated GitHub raw markdown sources alongside docs
    preset = resolve_preset("Data Engineer")
    assert len(preset.github_urls) >= 1

    # Start interview with welcome greeting enabled
    started = client.post(
        "/api/v1/interviews",
        headers=sh,
        json={"job_role": "Data Engineer", "company": "Microsoft", "include_welcome": True},
    )
    assert started.status_code == 201, started.text
    sdata = started.json()
    sid = sdata["session"]["id"]
    assert sdata["awaiting_welcome"] is True
    assert "Microsoft" in sdata["greeting"]
    assert "Data Engineer" in sdata["greeting"]

    # Candidate responds to greeting with background feedback -> seamlessly receives tailored Q1
    intro = client.post(
        f"/api/v1/interviews/{sid}/converse",
        headers=sh,
        json={"message": "Hi! Doing well, I work with PySpark and Delta Lake pipelines and am ready."},
    )
    assert intro.status_code == 200, intro.text
    idata = intro.json()
    assert idata["turn"]["intent"] == "welcome_to_question"
    assert idata["turn"]["should_advance"] is False
    assert idata["turn"]["turn_count"] == 0
    assert idata["active_question"]["question"]

    # Deterministic answer-linked follow-up references concepts mentioned in previous answer
    topics, bridged = extract_answer_bridge(
        "We tuned Spark shuffle partitions and Delta Lake Z-ordering for faster queries.",
        "Data Engineer",
    )
    assert "spark" in topics
    assert bridged is not None and "spark" in bridged["question"].lower()

