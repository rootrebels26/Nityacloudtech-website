"""Conversational interviewer turn engine.

The reference implementation needed its own Groq/Gemini/OpenRouter chain. Here we
reuse the project's existing ``get_provider()`` abstraction, so this module only
owns *interview behaviour* â€” when to hint, when to probe, when to advance.

Design rules encoded below
--------------------------
1. Never auto-advance on turn 1-2 unless the candidate asks to move on.
2. Cap probing at ``MAX_TURNS_PER_QUESTION`` so a topic cannot stall the session.
3. A hint turn never scores and never advances.
4. Every interviewer utterance passes through ``sanitize_speech`` so clichÃ©s
   and repeated names never reach the candidate.
5. If the provider is offline, deterministic rules still produce a sensible
   reply, so the interview keeps working.

Public API
----------
- ``TurnResult``              typed result of one conversational turn
- ``process_turn(...)``       main entry point
- ``build_hint(...)``         structured hint for the popup modal
- ``evaluate_turn(...)``      six-factor rubric scoring (delegates to interview_service)
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Optional

from app.services.ai import AIProviderError, extract_json, get_provider
from app.services.ai.dialogue_guards import (
    analyze_speech_delivery,
    classify_candidate_intent,
    is_acknowledgement,
    is_audio_check,
    is_cannot_hear,
    is_clarification_request,
    is_explicit_move_on,
    is_greeting_only,
    is_inappropriate,
    is_meta_inquiry,
    is_mic_issue,
    is_pause_request,
    is_repeat_request,
    is_stuck,
    sanitize_speech,
    word_count,
)
from app.services.ai.prompt_service import INTERVIEW_SYSTEM, converse_turn_prompt, hint_prompt
from app.services.ai import interview_personalization
from app.services.ai.role_profiles import get_role_hint, get_role_profile

__all__ = [
    "MAX_TURNS_PER_QUESTION",
    "TurnResult",
    "build_hint",
    "process_turn",
]

# A single question may absorb at most this many candidate turns before the
# interviewer transitions. Prevents one topic from consuming the whole session.
MAX_TURNS_PER_QUESTION = 4

# Below this many cumulative words on turn 2-3 the answer is still too thin to
# accept, even if the model reports satisfaction.
_SUBSTANTIVE_WORDS = 35

_INTENT_PROBE = "probe_deeper"
_INTENT_HINT = "hint_and_nudge"
_INTENT_ADVANCE = "satisfied_transition"


@dataclass
class TurnResult:
    """Outcome of one conversational turn."""

    interviewer_reply: str
    intent: str = _INTENT_PROBE
    is_satisfied: bool = False
    should_advance: bool = False
    hint: Optional[str] = None
    cumulative_answer: str = ""
    score_now: bool = False
    praised_concept: Optional[str] = None
    local_fallback: bool = False
    detected_intent: str = "other"
    next_action: str = "ask_follow_up"
    meta: dict[str, Any] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        return {
            "interviewer_reply": self.interviewer_reply,
            "intent": self.intent,
            "detected_intent": self.detected_intent,
            "next_action": self.next_action,
            "is_satisfied": self.is_satisfied,
            "should_advance": self.should_advance,
            "hint": self.hint,
            "cumulative_answer": self.cumulative_answer,
            "score_now": self.score_now,
            "praised_concept": self.praised_concept,
            "local_fallback": self.local_fallback,
            "meta": self.meta,
        }


def _dialogue_lines(history: list[dict[str, Any]], limit: int = 6) -> str:
    """Render recent dialogue as ``SPEAKER: text`` lines for the prompt."""
    lines = []
    for turn in (history or [])[-limit:]:
        role = str(turn.get("role") or "candidate").upper()
        text = str(turn.get("text") or "").strip()
        if text:
            lines.append(f"{role}: {text[:400]}")
    return "\n".join(lines)


def _candidate_texts(history: list[dict[str, Any]]) -> str:
    """Concatenate every candidate utterance for this question."""
    parts = [
        str(turn.get("text") or "").strip()
        for turn in (history or [])
        if str(turn.get("role") or "") in {"candidate", "user"} and str(turn.get("text") or "").strip()
    ]
    return " ".join(parts).strip()


def _deterministic_reply(
    *,
    role: str,
    company: str,
    turn_index: int,
    hesitant: bool,
    cumulative_words: int,
    message: str = "",
    resume: dict | None = None,
    asked: list[str] | None = None,
) -> TurnResult:
    """Provider-independent fallback so the interview never dead-ends.

    Uses the candidate's actual words and real resume projects so that even in
    offline / local-fallback mode the interviewer reacts and builds on answers.
    """
    hint = get_role_hint(role, turn_index)

    if hesitant:
        return TurnResult(
            interviewer_reply=(
                f"Let's unpack that together. {hint} Which part feels clearest so far?"
            ),
            intent=_INTENT_HINT,
            hint=hint,
            local_fallback=True,
        )

    follow = interview_personalization.candidate_followup(
        role=role, message=message, resume=resume, turn=turn_index, asked=asked
    )
    return TurnResult(
        interviewer_reply=follow,
        intent=_INTENT_PROBE,
        local_fallback=True,
    )


def _opt_str(value: Any) -> Optional[str]:
    text = str(value).strip() if value is not None else ""
    return text or None


def _closing_line(reply: str) -> str:
    """A transition must not contain a question - the next card asks it."""
    if "?" in reply:
        head = reply.split("?")[0].strip()
        if word_count(head) >= 4:
            return f"{head}. Let's move to the next topic."
        return "That's useful context. Let's move to the next topic."
    if word_count(reply) < 4:
        return "That's useful context. Let's move to the next topic."
    return reply if reply.endswith((".", "!")) else f"{reply}."


def _ask_model(
    *,
    role: str,
    company: str,
    difficulty: str,
    question_number: int,
    question_text: str,
    candidate_message: str,
    history: list[dict[str, Any]],
    turn: int,
    hesitant: bool,
    resume_block: str = "",
    resume: dict | None = None,
    last_question: str = "",
    is_meta: bool = False,
    asked: list[str] | None = None,
) -> tuple[str, dict[str, Any], bool]:
    """Call the provider; on any failure fall back to deterministic rules."""
    try:
        provider = get_provider()
        result = provider.complete(
            INTERVIEW_SYSTEM,
            converse_turn_prompt(
                role=role,
                company=company,
                difficulty=difficulty,
                question_number=question_number,
                question_text=question_text,
                candidate_message=candidate_message,
                dialogue_lines=_dialogue_lines(history),
                turn_index=turn,
                is_hesitant=hesitant,
                resume_block=resume_block,
                last_question=last_question,
                is_meta=is_meta,
            ),
            temperature=0.52,
            max_tokens=300,
            json_mode=True,
        )
        parsed = extract_json(result.text)
        reply = str(parsed.get("interviewer_reply") or "").strip()
        if not reply:
            raise AIProviderError("Empty interviewer reply.")
        return reply, parsed, bool(result.meta.get("local_fallback"))
    except Exception:  # noqa: BLE001 - provider chain is best-effort
        cumulative_words = word_count(_candidate_texts(history) + " " + candidate_message)
        fallback = _deterministic_reply(
            role=role,
            company=company,
            turn_index=turn,
            hesitant=hesitant,
            cumulative_words=cumulative_words,
            message=candidate_message,
            resume=resume,
            asked=asked,
        )
        parsed = {
            "intent": fallback.intent,
            "should_advance": fallback.should_advance,
            "is_satisfied": fallback.is_satisfied,
            "hint": fallback.hint,
        }
        return fallback.interviewer_reply, parsed, True


def process_turn(
    *,
    role: str,
    company: str,
    difficulty: str,
    question_number: int,
    question_text: str,
    candidate_message: str,
    dialogue_history: Optional[list[dict[str, Any]]] = None,
    turn_index: int = 1,
    expected_concepts: Optional[list[str]] = None,
    request_hint: bool = False,
    candidate_name: str = "",
    resume_snapshot: Optional[dict] = None,
) -> TurnResult:
    """Process one candidate message and decide how the interviewer responds.

    ``turn_index`` is 1-based and counts candidate turns for this question. The
    ladder is:

    - mic check / rapport / greeting / "ok" -> re-anchor, never score
    - stuck (first time)                    -> hint, never score
    - stuck (repeat or explicit move-on)    -> evaluate and advance
    - hint explicitly requested             -> hint, never score, never advance
    - turn budget exhausted                 -> evaluate and advance
    - otherwise                             -> model probe, clamped by word counts
    """
    message = (candidate_message or "").strip()
    history = dialogue_history or []
    turn = max(1, int(turn_index))
    prior_cumulative = _candidate_texts(history)
    combined_answer = f"{prior_cumulative} {message}".strip() if prior_cumulative else message
    cumulative_words = word_count(combined_answer)
    explicit_move = is_explicit_move_on(message)
    resume_block = interview_personalization.resume_context_block(resume_snapshot)
    project_q = interview_personalization.first_project_question(resume_snapshot)
    project_name = str((project_q or {}).get("project_name") or "")

    detected_intent, next_action = classify_candidate_intent(
        message, question_text=question_text, request_hint=request_hint
    )

    # --- 1. Non-technical input: re-anchor, never score ---------------------
    if is_inappropriate(message):
        return TurnResult(
            interviewer_reply=(
                "Let's keep our conversation professional and focused on the interview. "
                "When you're ready, please share your thoughts on the question."
            ),
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action=next_action,
            cumulative_answer=prior_cumulative,
        )
    if is_cannot_hear(message):
        return TurnResult(
            interviewer_reply=(
                "Sorry about that. Let's check your audio first — please verify your device "
                "volume and speaker output, or use the text chat box below. Let me know when you're ready."
            ),
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action=next_action,
            cumulative_answer=prior_cumulative,
        )
    if is_mic_issue(message):
        return TurnResult(
            interviewer_reply=(
                "It looks like there's a microphone or transcription issue. Please check your "
                "browser mic permissions or type your response in the text box below."
            ),
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action=next_action,
            cumulative_answer=prior_cumulative,
        )
    if is_audio_check(message):
        follow = (
            f' When you are ready, walk me through "{project_name}".'
            if project_name
            else " Whenever you're ready, walk me through your approach to this question."
        )
        return TurnResult(
            interviewer_reply=("I can hear you clearly." + follow),
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action=next_action,
            cumulative_answer=prior_cumulative,
        )
    if is_pause_request(message):
        return TurnResult(
            interviewer_reply="Of course. Take your time. Let me know when you're ready to continue.",
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action=next_action,
            cumulative_answer=prior_cumulative,
        )
    if is_repeat_request(message):
        return TurnResult(
            interviewer_reply=f"Of course. Let me repeat the question clearly: {question_text} Take your time.",
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action=next_action,
            cumulative_answer=prior_cumulative,
        )
    if is_clarification_request(message):
        return TurnResult(
            interviewer_reply=(
                f"Sure — in simpler terms, I'm asking about your practical approach to: "
                f"{question_text} Focus on the concrete steps or trade-offs you'd use."
            ),
            intent=_INTENT_HINT,
            detected_intent=detected_intent,
            next_action=next_action,
            cumulative_answer=prior_cumulative,
        )
    if is_meta_inquiry(message):
        resume_bit = f', including your project "{project_name}"' if project_name else ""
        return TurnResult(
            interviewer_reply=(
                f"I have your application and resume in front of me for this {role} role "
                f"at {company}{resume_bit}. Let's use it: how would you approach the question on screen?"
            ),
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action=next_action,
            cumulative_answer=prior_cumulative,
        )

    if is_greeting_only(message):
        if "how are you" in message.lower():
            opener = (
                "I'm doing well, thank you! I hope you're doing well too. "
                "Let's make this a comfortable and productive session — shall we start with a quick introduction?"
            )
        else:
            opener = (
                f"Hello! Welcome. I'm glad you're here. I'll guide you through your {role} interview "
                f"based on your experience"
                + (f' and your project "{project_name}"' if project_name else "")
                + ". Are you ready to begin?"
            )
        return TurnResult(
            interviewer_reply=opener,
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action="respond_to_greeting",
            cumulative_answer=prior_cumulative,
        )

    if is_acknowledgement(message):
        opener = (
            f'Great. Walk me through "{project_name}" - the design choices and what breaks first at scale.'
            if project_name
            else (
                "Great. Walk me through your design: which components would you choose, "
                "and what is your high-level approach?"
            )
        )
        return TurnResult(
            interviewer_reply=opener,
            intent=_INTENT_PROBE,
            cumulative_answer=prior_cumulative,
        )



    # --- 2. Stuck: hint first, advance only on repeat or escape ------------
    if is_stuck(message) and not request_hint:
        repeated = any(
            is_stuck(str(item.get("text") or ""))
            for item in history
            if str(item.get("role") or "") in {"candidate", "user"}
        )
        if explicit_move or repeated or turn >= 2:
            return TurnResult(
                interviewer_reply=(
                    "That's fine, let's keep moving. I'll note where the concept needs "
                    "work and we can revisit it."
                ),
                intent=_INTENT_ADVANCE,
                should_advance=True,
                is_satisfied=False,
                hint=get_role_hint(role, turn),
                cumulative_answer=prior_cumulative or message,
                score_now=True,
            )
        hint = get_role_hint(role, 0)
        return TurnResult(
            interviewer_reply=(
                f"No pressure, try this angle: {hint} How would you approach it from there?"
            ),
            intent=_INTENT_HINT,
            hint=hint,
            cumulative_answer=combined_answer,
        )

    # --- 3. Explicit hint request: never score, never advance --------------
    if request_hint:
        hint = get_role_hint(role, turn)
        return TurnResult(
            interviewer_reply=(
                f"Here's a nudge: {hint} Give it another pass with that in mind."
            ),
            intent=_INTENT_HINT,
            hint=hint,
            cumulative_answer=prior_cumulative,
        )

    # --- 4. Turn budget exhausted: evaluate and move on --------------------
    if turn > MAX_TURNS_PER_QUESTION:
        return TurnResult(
            interviewer_reply=(
                "That covers what I needed on this one. Let's move to the next topic."
            ),
            intent=_INTENT_ADVANCE,
            should_advance=True,
            is_satisfied=cumulative_words >= _SUBSTANTIVE_WORDS,
            cumulative_answer=combined_answer,
            score_now=True,
        )

    # --- 4b. Polite redirect for off-topic/very-short first-turn replies ---
    if turn == 1 and not explicit_move and detected_intent == "irrelevant_answer":
        return TurnResult(
            interviewer_reply=(
                f"I see where you're coming from, though I'd like to bring us back to the question: "
                f"{question_text} Could you walk me through your approach specifically for that?"
            ),
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action="redirect_to_question",
            cumulative_answer=combined_answer,
        )

    if turn == 1 and not explicit_move and detected_intent == "very_short_answer":
        return TurnResult(
            interviewer_reply=(
                "That's a starting point — could you expand on the specific technical mechanism, "
                "trade-off, or example behind that?"
            ),
            intent=_INTENT_PROBE,
            detected_intent=detected_intent,
            next_action="ask_follow_up",
            cumulative_answer=combined_answer,
        )

    # --- 5. Ask the model, then clamp its decision -------------------------
    hesitant = is_stuck(message)
    reply, parsed, fallback_used = _ask_model(
        role=role,
        company=company,
        difficulty=difficulty,
        question_number=question_number,
        question_text=question_text,
        candidate_message=message,
        history=history,
        turn=turn,
        hesitant=hesitant,
        resume_block=resume_block,
        resume=resume_snapshot,
        last_question=question_text,
    )

    intent = str(parsed.get("intent") or _INTENT_PROBE)
    should_advance = bool(parsed.get("should_advance"))
    is_satisfied = bool(parsed.get("is_satisfied"))

    # Clamp: early turns never auto-advance; thin answers never advance.
    if explicit_move:
        should_advance, intent = True, _INTENT_ADVANCE
    elif turn < 2:
        should_advance = False
        if intent == _INTENT_ADVANCE:
            intent = _INTENT_PROBE
    elif turn < MAX_TURNS_PER_QUESTION and should_advance and cumulative_words < _SUBSTANTIVE_WORDS:
        should_advance, intent = False, _INTENT_PROBE

    cleaned_reply = sanitize_speech(reply, candidate_name=candidate_name)

    delivery = analyze_speech_delivery(message)

    if should_advance:
        return TurnResult(
            interviewer_reply=_closing_line(cleaned_reply),
            intent=_INTENT_ADVANCE,
            detected_intent=detected_intent,
            next_action="move_to_next_topic",
            should_advance=True,
            is_satisfied=is_satisfied,
            cumulative_answer=combined_answer,
            score_now=True,
            praised_concept=_opt_str(parsed.get("praised_concept")),
            local_fallback=fallback_used,
            meta={"delivery": delivery},
        )

    return TurnResult(
        interviewer_reply=cleaned_reply,
        intent=_INTENT_HINT if intent == _INTENT_HINT else _INTENT_PROBE,
        detected_intent=detected_intent,
        next_action=next_action,
        is_satisfied=False,
        should_advance=False,
        hint=_opt_str(parsed.get("hint")),
        cumulative_answer=combined_answer,
        praised_concept=_opt_str(parsed.get("praised_concept")),
        local_fallback=fallback_used,
        meta={"delivery": delivery},
    )


def build_hint(
    *,
    role: str,
    company: str,
    question_text: str,
    expected_concepts: Optional[list[str]] = None,
) -> dict[str, Any]:
    """Return a structured hint for the popup modal.

    The payload is always complete: title, body, named mental model and two
    guiding questions. If the provider is down we synthesise it from the role
    profile, so the Hint button never fails for the candidate.
    """
    concepts = [str(c) for c in (expected_concepts or []) if str(c).strip()]
    profile = get_role_profile(role)
    fallback_text = get_role_hint(role, 0)

    try:
        provider = get_provider()
        result = provider.complete(
            INTERVIEW_SYSTEM,
            hint_prompt(
                role=role, company=company, question_text=question_text, concepts=concepts
            ),
            temperature=0.3,
            max_tokens=260,
            json_mode=True,
        )
        parsed = extract_json(result.text)
        title = _opt_str(parsed.get("hint_title")) or f"{role} Core Principle"
        body = _opt_str(parsed.get("hint_text")) or fallback_text
        mental_model = (
            _opt_str(parsed.get("mental_model"))
            or profile["core_pillars"].split(",")[0].strip()
        )
        guiding = [
            str(q).strip() for q in (parsed.get("guiding_questions") or []) if str(q).strip()
        ][:3]
        if not guiding:
            guiding = [
                "What is the primary bottleneck or failure mode in this design?",
                "How would you measure and verify this in production?",
            ]
        return {
            "hint_title": title[:80],
            "hint_text": body[:600],
            "mental_model": mental_model[:160],
            "guiding_questions": guiding,
            "expected_concepts": concepts[:6],
            "local_fallback": bool(result.meta.get("local_fallback")),
        }
    except Exception:  # noqa: BLE001 - the hint button must always answer
        return {
            "hint_title": f"{profile['slug'].title()} Core Principle",
            "hint_text": fallback_text,
            "mental_model": profile["core_pillars"].split(",")[0].strip()[:160],
            "guiding_questions": [
                "Which component fails first when load doubles, and how would you know?",
                "What trade-off are you accepting, and what would make you revisit it?",
            ],
            "expected_concepts": concepts[:6],
            "local_fallback": True,
        }
