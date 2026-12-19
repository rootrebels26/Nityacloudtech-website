"""108-scenario automated conversational AI test suite (Scenarios A-N + 20 intents)."""
from __future__ import annotations

import pytest

from app.services.ai.conversation_service import MAX_TURNS_PER_QUESTION, process_turn
from app.services.ai.dialogue_guards import classify_candidate_intent

_SAMPLE_RESUME = {
    "name": "Aarav Mehta",
    "skills": ["Python", "FastAPI", "PostgreSQL", "PySpark", "Delta Lake", "Redis"],
    "projects": [
        {
            "name": "Lakehouse Observability Engine",
            "tech_stack": ["Python", "FastAPI", "PySpark", "Delta Lake"],
            "bullets": ["Cut schema drift detection from 45m to 3m."],
        }
    ],
}


def _build_108_scenarios():
    cases = []

    # 1..12: Greetings (Scenarios A & B) - never score, never advance
    for msg in [
        "Hi", "Hello", "Hey", "Good morning", "Good afternoon", "Good evening",
        "Hi there", "Hello, how are you?", "How are you doing?", "Hey there!",
        "Greetings", "Hi, how are you",
    ]:
        cases.append(("greeting", msg, "How did you design your database?", 1, False, False, False))

    # 13..22: Cannot hear interviewer (Scenarios C & D) - audio troubleshooting, never advance
    for msg in [
        "You are not audible", "I cannot hear you", "I can't hear you at all",
        "No sound is coming", "Your voice is not audible", "Audio is not playing",
        "Unable to hear you", "There is no audio from your side", "You r not audible",
        "Cannot hear your voice",
    ]:
        cases.append(("cannot_hear_interviewer", msg, "Explain FastAPI async.", 1, False, False, False))

    # 23..32: Mic & transcription issues (Scenario N) - never penalize
    for msg in [
        "Am I audible?", "Can you hear me?", "Mic check", "Audio check 1 2 3",
        "Testing mic", "My mic is not working", "Microphone permission error",
        "Speech recognition failed", "[inaudible]", "[silence]",
    ]:
        cases.append(("audio_mic_issue", msg, "Explain Redis caching.", 1, False, False, False))

    # 33..40: Repeat question (Scenario I) - never score, never advance
    for msg in [
        "Can you repeat the question?", "Please repeat that", "Say that again please",
        "Pardon?", "Come again?", "What was the question?", "Could you re-read that?",
        "Repeat the question",
    ]:
        cases.append(("repeat_question", msg, "How do you handle database migrations?", 1, False, False, False))

    # 41..48: Break / pause requests (Scenario K) - preserve state, never score
    for msg in [
        "I need a minute", "Give me a moment", "Hold on please",
        "Wait a second", "Let me think for a sec", "Need a quick break",
        "Give me a minute to think", "Wait a moment",
    ]:
        cases.append(("break_request", msg, "How do you partition Delta Lake tables?", 1, False, False, False))

    # 49..58: I don't know / stuck (Scenario E) -> hint on turn 1, never score
    for msg in [
        "I don't know", "I do not know", "No idea", "Not sure about this",
        "I'm stuck", "I cannot recall", "idk", "I'm blanking on this",
        "I can't remember", "I'm confused",
    ]:
        cases.append(("i_dont_know", msg, "How does Raft consensus work?", 1, False, False, True))

    # 59..66: Short answers (Scenario F) -> follow-up probe, never score on turn 1
    for msg in [
        "Because it is fast.", "Yes, we used Redis.", "I used PostgreSQL.",
        "It scales well.", "We added indexes.", "Docker made it easy.",
        "We used JWT tokens.", "Asyncio helped performance.",
    ]:
        cases.append(("very_short_answer", msg, "Why did you choose FastAPI for your project?", 1, False, False, False))

    # 67..74: Irrelevant answers (Scenario G) -> polite redirect, never score on turn 1
    for msg in [
        "I like Python because it is easy and fun to write code.",
        "My favorite movie is about space exploration and stars.",
        "Today the weather outside is very sunny and warm.",
        "I enjoy playing cricket with my friends on weekends.",
        "JavaScript has many colorful frontend themes and animations.",
        "College exams were held in November last semester.",
        "I bought a new laptop with a mechanical keyboard yesterday.",
        "Coffee helps me stay awake during late night study sessions.",
    ]:
        cases.append(("irrelevant_answer", msg, "How did you design the database schema for your project?", 1, False, False, False))

    # 75..82: Clarification requests -> explain simply, never score
    for msg in [
        "I don't understand the question", "What do you mean by that?",
        "Can you clarify the question?", "Can you rephrase that?",
        "I didn't understand what you meant", "Explain the question please",
        "I can't understand the question", "Could you clarify?",
    ]:
        cases.append(("cannot_understand_question", msg, "How do you prevent N+1 queries?", 1, False, False, False))

    # 83..88: Explicit move-on -> advance and score
    for msg in [
        "Let's move on", "Next question please", "Can we go to the next topic",
        "Skip this question", "Move to next question", "Let's move to next",
    ]:
        cases.append(("other", msg, "Explain CAP theorem.", 2, True, True, False))

    # 89..96: Inappropriate / abusive -> boundary reset, never score
    for msg in [
        "Shut up", "You are a stupid bot", "fuck this", "shit",
        "idiot", "asshole", "shut up now", "stupid bot!",
    ]:
        cases.append(("inappropriate_content", msg, "Explain indexing.", 1, False, False, False))

    # 97..108: Substantive technical answers (Scenario L)
    for msg in [
        "In our database design we normalized orders and order_items with foreign keys and composite indexes on user_id and created_at.",
        "We chose FastAPI because Pydantic validation, async request handling, and OpenAPI docs reduced API bugs and improved throughput.",
        "To handle Redis cache invalidation we used write-through updates combined with short TTLs and versioned cache keys.",
        "In PySpark we mitigated skew by salting hot join keys and broadcasting small dimension tables under 50MB.",
        "For JWT authentication we issued short-lived access tokens with HTTP-only refresh cookies and server-side revocation.",
        "We tested our FastAPI endpoints using pytest TestClient with isolated SQLite fixtures and dependency overrides.",
        "Our Delta Lake pipeline used MERGE INTO for idempotent upserts and Z-ORDER indexing on event_date.",
        "We handled AI provider timeouts with bounded exponential backoff retries and deterministic fallback responses.",
        "To avoid N+1 queries in SQLAlchemy we used selectinload for one-to-many relationships and SQL query profiling.",
        "We enforced file upload security by validating magic bytes, MIME types, size limits, and private user directories.",
        "Our rate limiter used a sliding window counter in Redis with atomic Lua scripts per client IP.",
        "We monitored production latency and error rates using structured JSON logs and p95 endpoint histograms.",
    ]:
        cases.append(("relevant_technical_answer", msg, "How did you design and test your backend database and API?", 1, False, False, False))

    return cases


SCENARIOS = _build_108_scenarios()


def test_at_least_100_scenarios_defined():
    assert len(SCENARIOS) >= 100


@pytest.mark.parametrize(
    "expected_intent,message,question_text,turn,expect_advance,expect_score,expect_hint",
    SCENARIOS,
)
def test_conversational_intent_and_behavior(
    monkeypatch,
    expected_intent: str,
    message: str,
    question_text: str,
    turn: int,
    expect_advance: bool,
    expect_score: bool,
    expect_hint: bool,
):
    # Ensure deterministic test isolation (never depend on external network)
    monkeypatch.setattr("app.core.config.settings.AI_API_KEY", "")

    intent, _action = classify_candidate_intent(message, question_text=question_text)
    assert intent == expected_intent, f"msg={message!r} got={intent} expected={expected_intent}"

    res = process_turn(
        role="Backend Developer",
        company="FinPay",
        difficulty="medium",
        question_number=1,
        question_text=question_text,
        candidate_message=message,
        dialogue_history=[],
        turn_index=turn,
        resume_snapshot=_SAMPLE_RESUME,
    )
    assert res.interviewer_reply.strip()
    assert res.should_advance is expect_advance
    assert res.score_now is expect_score
    if expect_hint:
        assert res.hint
    if expected_intent == "cannot_hear_interviewer":
        assert "hear you clearly" not in res.interviewer_reply.lower()
    if expected_intent == "repeat_question":
        assert question_text[:25].lower() in res.interviewer_reply.lower()


def test_turn_budget_exhaustion_advances_cleanly(monkeypatch):
    monkeypatch.setattr("app.core.config.settings.AI_API_KEY", "")
    res = process_turn(
        role="Backend Developer",
        company="FinPay",
        difficulty="medium",
        question_number=1,
        question_text="Explain FastAPI dependency injection.",
        candidate_message="Dependencies are injected per request and can yield cleanup.",
        dialogue_history=[],
        turn_index=MAX_TURNS_PER_QUESTION + 1,
        resume_snapshot=_SAMPLE_RESUME,
    )
    assert res.should_advance is True
    assert res.score_now is True


def test_speech_delivery_and_detected_intent_populated(monkeypatch):
    from app.services.ai.dialogue_guards import analyze_speech_delivery

    d = analyze_speech_delivery(
        "Um, we basically used PostgreSQL unique constraints and like Redis caching.",
        duration_seconds=10.0,
    )
    assert d["word_count"] == 11
    assert d["filler_word_count"] == 3
    assert d["estimated_wpm"] == 66.0

    monkeypatch.setattr("app.core.config.settings.AI_API_KEY", "")
    res = process_turn(
        role="Backend Developer",
        company="FinPay",
        difficulty="medium",
        question_number=1,
        question_text="How did you design your database and cache?",
        candidate_message="We normalized PostgreSQL tables with foreign keys and added Redis write-through caching.",
        dialogue_history=[],
        turn_index=1,
        resume_snapshot=_SAMPLE_RESUME,
    )
    assert res.detected_intent == "relevant_technical_answer"
    assert res.meta.get("delivery", {}).get("word_count", 0) >= 10


def test_near_duplicate_question_deduplication():
    from app.services.ai.interview_service import _is_near_duplicate

    asked = ["How do you design idempotent webhook handlers in PostgreSQL?"]
    assert _is_near_duplicate("How do you design idempotent webhook handlers in PostgreSQL?", asked) is True
    assert _is_near_duplicate("Explain how you design idempotent webhook handlers using PostgreSQL", asked) is True
    assert _is_near_duplicate("How does consistent hashing distribute cache shards?", asked) is False
