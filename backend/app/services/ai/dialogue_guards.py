"""Deterministic dialogue guards for the conversational interviewer.

Every function here is a pure regex/heuristic classifier. They exist so the
interviewer's *behaviour* never depends on the model being online:

- ``is_non_substantive``  -> anti-pity gate. Stops "hi hi hi" or a mic check from
                            earning a score.
- ``is_stuck``            -> candidate is blocked, so offer a hint instead of
                            scoring them zero.
- ``is_greeting_only`` / ``is_audio_check`` -> small talk that must not be graded.
- ``is_meta_inquiry``     -> "how do you know me?" rapport questions.
- ``is_acknowledgement``  -> "ok", "sure", "ready" nudges.
- ``sanitize_speech``     -> strips canned therapy clichés ("No problem!",
                            "let's take a deep breath") and repeated name
                            vocatives from model output.

Keeping these separate from the prompt layer means the rubric's edge cases are
unit-testable without an API key.
"""
from __future__ import annotations

import re

__all__ = [
    "analyze_speech_delivery",
    "classify_candidate_intent",
    "is_acknowledgement",
    "is_audio_check",
    "is_cannot_hear",
    "is_clarification_request",
    "is_explicit_move_on",
    "is_greeting_only",
    "is_inappropriate",
    "is_meta_inquiry",
    "is_mic_issue",
    "is_non_substantive",
    "is_pause_request",
    "is_repeat_request",
    "is_stuck",
    "sanitize_speech",
    "word_count",
]

_WORD_RE = re.compile(r"\b[a-zA-Z0-9']+\b")

# Words that carry no technical signal on their own.
_CHATTER_WORDS = frozenset(
    {
        "hi", "hello", "hey", "greetings", "good", "morning", "afternoon",
        "evening", "there", "test", "testing", "ok", "okay", "yes", "yeah",
        "yep", "no", "nope", "audible", "mic", "check", "ha", "haha", "hahaha",
        "am", "i", "you", "can", "hear", "me", "sure", "fine", "right",
        "alright", "cool", "thanks", "thank", "please", "so", "well",
    }
)

_GREETING_WORDS = frozenset(
    {"hi", "hello", "hey", "greetings", "good", "morning", "afternoon", "evening", "there"}
)

_ACK_WORDS = frozenset(
    {"ok", "okay", "yes", "yeah", "yep", "sure", "fine", "ready", "start", "k",
     "cool", "got", "it", "understood", "right", "alright", "go", "ahead"}
)

_NON_SUBSTANTIVE_PATTERNS = (
    r"^(hi|hello|hey|test(ing)?|ok|okay|yes|yeah|yep|no|nope|audible|can you hear me)"
    r"(\s+(hi|hello|hey|test(ing)?|ok|okay|yes|yeah|yep|no|nope|audible|can you hear me))*\.?$",
    r"^(i am|am i)\s+(audible|here|listening|testing)\.?$",
    r"^(check|mic check|sound check|1\s*2\s*3)\.?$",
    r"^(i\s+(don'?t|do\s+not)\s+know|no\s+idea|skip|pass|dunno|nothing|idk)\.?$",
    r"^(good\s+(morning|afternoon|evening)|how\s+are\s+you(\s+doing)?)\.?$",
)

_STUCK_PATTERNS = (
    r"^no[\s.?!]*$",
    r"^nope[\s.?!]*$",
    r"^nah[\s.?!]*$",
    r"\bidk\b",
    r"\bdon'?t\s+know\b",
    r"\bdo\s+not\s+know\b",
    r"\bi('?m| am)\s+(not\s+sure|stuck|confused|lost|blanking)\b",
    r"\bi\s+(can'?t|cannot|cant)\s+(recall|remember|solve|think|answer|figure)\b",
    r"\bno\s+idea\b",
    r"\bnot\s+sure\b",
    r"\b(pass|skip)(\s+this)?\b",
    r"\bgive\s+me\s+a\s+(hint|clue)\b",
    r"\bhelp\s+me\b",
    r"\bnot\s+working\b",
    r"\bdoesn'?t\s+work\b",
)

_GREETING_PHRASES = (
    r"^(?:hi|hello|hey|greetings|good\s+(?:morning|afternoon|evening))(?:\s+(?:there|everyone|sir|ma'?am|team))?[\s,!.]*(?:how\s+are\s+you(?:\s+doing)?[\s?!.]*)?$",
    r"^how\s+are\s+you(?:\s+doing)?[\s?!.]*$",
)

_CANNOT_HEAR_PATTERNS = (
    r"\b(can'?t|cannot|not\s+able\s+to|unable\s+to)\s+hear\s+(you|your\s+voice|anything)\b",
    r"\byou\s+(are|r)\s+not\s+(audible|audiable|heard)\b",
    r"\bnot\s+(audible|audiable)\b",
    r"\bno\s+(sound|audio|voice)\b",
    r"\baudio\s+(is\s+)?not\s+(playing|working)\b",
)

_MIC_ISSUE_PATTERNS = (
    r"\bmy\s+mic(rophone)?\s+(is\s+)?not\s+working\b",
    r"\bmic(rophone)?\s+(permission|error|issue|problem|broken|muted)\b",
    r"\bspeech\s+recognition\s+(error|failed|not\s+working)\b",
    r"^\[?(?:silence|inaudible|no\s+audio)\]?$",
)

_REPEAT_PATTERNS = (
    r"\b(repeat|say\s+(?:that|it)\s+again|pardon|come\s+again)\b",
    r"\bwhat\s+was\s+the\s+question\b",
    r"\bcould\s+you\s+re-?read\b",
)

_CLARIFY_PATTERNS = (
    r"\b(don'?t|do\s+not|didn'?t|can'?t)\s+understand(?:\s+(?:the\s+question|what\s+you\s+meant))?\b",
    r"\bwhat\s+do\s+you\s+mean\b",
    r"\b(?:can|could)\s+you\s+(?:please\s+)?(?:clarify|explain\s+the\s+question|rephrase)\b",
    r"\bexplain\s+the\s+question\b",
)

_PAUSE_PATTERNS = (
    r"\b(need|give\s+me)\s+(a\s+)?(?:quick\s+|short\s+)?(minute|moment|sec|second|break)\b",
    r"\bhold\s+on\b",
    r"\bwait\s+a\s+(sec|second|moment|minute)\b",
    r"\blet\s+me\s+think\b",
)

_INAPPROPRIATE_PATTERNS = (
    r"\b(fuck|shit|bitch|asshole|idiot|stupid\s+bot|shut\s+up)\b",
)

_AUDIO_CHECK_PATTERNS = (
    r"\b(am\s+i|i\s+am)\s+(audible|audiable|clear|heard|coming\s+through)\b",
    r"\bcan\s+you\s+hear\s+me\b",
    r"\bmic(rophone)?\s+check\b",
    r"\baudio\s+check\b",
    r"\b(test|testing)\s+(1\s*2\s*3|mic|audio)\b",
)

_META_PATTERNS = (
    r"\bhow\s+do\s+you\s+know\s+(me|my\s+name|who\s+i\s+am)\b",
    r"\bhow\s+did\s+you\s+know\b",
    r"\bwho\s+are\s+you\b",
    r"\bwhat\s+is\s+your\s+name\b",
    r"\bhow\s+do\s+you\s+have\s+my\s+(resume|details|info|information)\b",
    r"\bwhere\s+did\s+you\s+get\s+my\s+(resume|name|info)\b",
    r"\bdo\s+you\s+know\s+me\b",
    r"\bwho\s+am\s+i\b",
    r"\bare\s+you\s+(an?\s+)?(ai|bot|robot|human|real)\b",
)

_MOVE_ON_PHRASES = (
    "next question",
    "move on",
    "move to",
    "next topic",
    "skip this",
    "can we go to the next",
    "let's move to next",
)

# Clichés that make the interviewer sound like a chatbot, not a hiring manager.
_BANNED_SPEECH = (
    r"\bno problem( at all)?\b[!,.\s-]*",
    r"\b(and\s+)?(let'?s|let\s+us)?\s*take\s+a\s+(deep\s+)?breath\b[!,.\s-]*",
    r"\b(and\s+)?(let'?s|let\s+us)?\s*think\s+through\s+this\s+together\b[!,.\s-]*",
    r"\b(it'?s|that'?s)\s+(completely\s+)?(okay|fine)\b[!,.\s-]*",
    r"\bdon'?t(\s+you)?\s+worry(\s+at\s+all)?\b[!,.\s-]*",
    r"\bno\s+worries\b[!,.\s-]*",
    r"\bjust\s+take\s+your\s+time\b[!,.\s-]*",
    r"\b(let'?s\s+)?skip\s+the\s+pleasantries\b[!,.\s-]*",
    r"\bas an ai\b[^.]*\.?",
    r"\bnow,?\s*building\s+upon\s+that:?.*$",
)

_FALLBACK_REPLY = (
    "Could you walk me through the specific architecture and the trade-offs you considered?"
)


def word_count(text: str) -> int:
    """Count alphanumeric word tokens."""
    return len(_WORD_RE.findall(text or ""))


def is_non_substantive(text: str) -> bool:
    """Anti-pity gate: True when the text carries no technical content.

    An answer of "hi hi hi", "can you hear me", "pass" or a couple of repeated
    words must score zero. A genuinely terse but technical sentence
    ("index the foreign key column") is not caught, because it exceeds five
    words or has distinct vocabulary.
    """
    cleaned = (text or "").strip().lower()
    if not cleaned:
        return True

    words = _WORD_RE.findall(cleaned)
    if len(words) < 5:
        # Fewer than five words is never an acceptable senior-level answer.
        return True

    if all(word in _CHATTER_WORDS for word in words):
        return True

    unique = set(words)
    if len(unique) <= 2:
        return True

    # Repeated gibberish: very low lexical diversity.
    if len(unique) / len(words) < 0.35:
        return True

    return any(re.search(pattern, cleaned) for pattern in _NON_SUBSTANTIVE_PATTERNS)


def is_stuck(text: str) -> bool:
    """True when the candidate is blocked or explicitly asks for help."""
    cleaned = (text or "").strip().lower()
    if not cleaned:
        return False
    return any(re.search(pattern, cleaned) for pattern in _STUCK_PATTERNS)


def is_audio_check(text: str) -> bool:
    """True for pure microphone/sound checks."""
    cleaned = (text or "").strip().lower()
    return any(re.search(pattern, cleaned) for pattern in _AUDIO_CHECK_PATTERNS)


def is_cannot_hear(text: str) -> bool:
    """True when the candidate reports they cannot hear the interviewer."""
    cleaned = (text or "").strip().lower()
    return any(re.search(pattern, cleaned) for pattern in _CANNOT_HEAR_PATTERNS)


def is_mic_issue(text: str) -> bool:
    """True when the candidate reports mic/transcription failure."""
    cleaned = (text or "").strip().lower()
    return any(re.search(pattern, cleaned) for pattern in _MIC_ISSUE_PATTERNS)


def is_repeat_request(text: str) -> bool:
    """True when the candidate asks to repeat the question."""
    cleaned = (text or "").strip().lower()
    return any(re.search(pattern, cleaned) for pattern in _REPEAT_PATTERNS)


def is_clarification_request(text: str) -> bool:
    """True when the candidate asks to clarify or rephrase the question."""
    cleaned = (text or "").strip().lower()
    return any(re.search(pattern, cleaned) for pattern in _CLARIFY_PATTERNS)


def is_pause_request(text: str) -> bool:
    """True when the candidate asks for a moment or short break."""
    cleaned = (text or "").strip().lower()
    return any(re.search(pattern, cleaned) for pattern in _PAUSE_PATTERNS)


def is_inappropriate(text: str) -> bool:
    """True for abusive or inappropriate utterances."""
    cleaned = (text or "").strip().lower()
    return any(re.search(pattern, cleaned) for pattern in _INAPPROPRIATE_PATTERNS)


def is_greeting_only(text: str) -> bool:
    """True for a bare greeting or pleasantry ("Hi", "Hello, how are you?")."""
    cleaned = (text or "").strip().lower()
    if any(re.search(p, cleaned) for p in _GREETING_PHRASES):
        return True
    words = _WORD_RE.findall(cleaned)
    if not words:
        return False
    return len(words) <= 4 and all(word in _GREETING_WORDS for word in words)


def classify_candidate_intent(
    text: str,
    *,
    question_text: str = "",
    request_hint: bool = False,
) -> tuple[str, str]:
    """Classify candidate utterance into (intent, next_action) across 20 intents."""
    msg = (text or "").strip()
    if is_inappropriate(msg):
        return "inappropriate_content", "redirect_to_question"
    if is_cannot_hear(msg):
        return "cannot_hear_interviewer", "clarify_audio_issue"
    if is_mic_issue(msg) or is_audio_check(msg):
        return "audio_mic_issue", "clarify_audio_issue"
    if is_pause_request(msg):
        return "break_request", "pause_interview"
    if is_repeat_request(msg):
        return "repeat_question", "repeat_question"
    if is_clarification_request(msg):
        return "cannot_understand_question", "explain_concept"
    if request_hint or re.search(r"\bgive\s+me\s+a\s+(hint|clue)\b", msg, re.I):
        return "hint_request", "give_hint"
    if is_explicit_move_on(msg):
        return "interview_completion" if "finish" in msg.lower() or "end interview" in msg.lower() else "other", "move_to_next_topic"
    if is_greeting_only(msg):
        return "greeting", "respond_to_greeting"
    if is_meta_inquiry(msg):
        return "question_to_interviewer", "redirect_to_question"
    if is_stuck(msg):
        return "i_dont_know", "give_hint"
    if is_acknowledgement(msg):
        return "self_introduction" if len(msg.split()) > 6 else "greeting", "acknowledge_answer"

    wc = word_count(msg)
    if wc <= 6:
        return "very_short_answer", "ask_follow_up"

    q_tokens = {w for w in _WORD_RE.findall((question_text or "").lower()) if len(w) > 3}
    m_tokens = {w for w in _WORD_RE.findall(msg.lower()) if len(w) > 3}
    has_tech_signal = bool(
        re.search(
            r"\b(?:api|database|sql|nosql|mysql|postgres|postgresql|sqlite|redis|kafka|spark|pyspark|"
            r"delta|lakehouse|fastapi|django|flask|react|next|jwt|oauth|auth|token|cache|ttl|index|"
            r"schema|query|async|docker|kubernetes|aws|azure|latency|throughput|p95|logs|monitoring|"
            r"retry|backoff|timeout|idempot|upsert|merge|partition|skew|broadcast|pytest|fixture|"
            r"upload|mime|magic|rate|limiter|lua|algorithm|pipeline|etl|architecture|microservice)\b",
            msg,
            re.IGNORECASE,
        )
    )
    if q_tokens and len(q_tokens & m_tokens) == 0 and not has_tech_signal and wc < 20:
        return "irrelevant_answer", "redirect_to_question"

    return "relevant_technical_answer", "ask_deeper_question"


def is_meta_inquiry(text: str) -> bool:
    """True when the candidate asks about the interviewer or their own data."""
    cleaned = (text or "").strip().lower()
    return any(re.search(pattern, cleaned) for pattern in _META_PATTERNS)


def is_acknowledgement(text: str) -> bool:
    """True for short readiness/acknowledgement replies ("ok", "sure", "ready")."""
    words = _WORD_RE.findall((text or "").strip().lower())
    if not words:
        return True
    return len(words) <= 3 and all(word in _ACK_WORDS for word in words)


def is_explicit_move_on(text: str) -> bool:
    """True when the candidate explicitly asks to advance."""
    cleaned = (text or "").strip().lower()
    return any(phrase in cleaned for phrase in _MOVE_ON_PHRASES)


_FILLER_RE = re.compile(
    r"\b(?:um+|uh+|er+|ah+|like|basically|actually|literally|you know|sort of|kind of)\b",
    re.IGNORECASE,
)


def analyze_speech_delivery(text: str, duration_seconds: float | None = None) -> dict[str, object]:
    """Measure deterministic speech-delivery signals (word count, filler words, WPM)."""
    words = _WORD_RE.findall(text or "")
    fillers = [m.group(0).lower() for m in _FILLER_RE.finditer(text or "")]
    wpm = (
        round((len(words) / float(duration_seconds)) * 60.0, 1)
        if duration_seconds and duration_seconds > 0
        else None
    )
    return {
        "word_count": len(words),
        "filler_word_count": len(fillers),
        "filler_words": fillers[:10],
        "estimated_wpm": wpm,
    }


def sanitize_speech(text: str, candidate_name: str = "") -> str:
    """Remove chatbot clichés and repeated name vocatives from interviewer text.

    Real interviewers do not say "No problem at all! Let's take a deep breath",
    and they never repeat "Thanks Sagnik, Sagnik, how would you...".
    """
    if not text or not text.strip():
        return _FALLBACK_REPLY

    cleaned = text
    for pattern in _BANNED_SPEECH:
        cleaned = re.sub(pattern, "", cleaned, flags=re.IGNORECASE)

    first_name = (candidate_name or "").strip().split()[0] if candidate_name else ""
    if len(first_name) >= 2 and first_name.lower() not in {
        "candidate", "online", "developer", "engineer", "user",
    }:
        name = re.escape(first_name)
        cleaned = re.sub(rf"\b{name}\s*,\s*{name}\b", first_name, cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(
            rf"^(?:thanks|thank you|great|good|right|hello|hi|hey|ok|okay)?\s*,?\s*{name}\s*[,!:\-]\s*",
            "",
            cleaned,
            flags=re.IGNORECASE,
        )
        cleaned = re.sub(rf"\b,\s*{name}\b", "", cleaned, flags=re.IGNORECASE)

    cleaned = re.sub(r"^[,.\s!-]+", "", cleaned).strip()
    cleaned = re.sub(r"^(and|so|well)\s+", "", cleaned, flags=re.IGNORECASE).strip()

    if word_count(cleaned) < 4:
        return _FALLBACK_REPLY

    return cleaned[0].upper() + cleaned[1:]
