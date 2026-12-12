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
    "is_acknowledgement",
    "is_audio_check",
    "is_explicit_move_on",
    "is_greeting_only",
    "is_meta_inquiry",
    "is_non_substantive",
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

_AUDIO_CHECK_PATTERNS = (
    r"\b(am\s+i|i\s+am|are\s+you)\s+(audible|audiable|clear|heard|coming\s+through)\b",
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


def is_greeting_only(text: str) -> bool:
    """True for a bare greeting with no technical content."""
    words = _WORD_RE.findall((text or "").strip().lower())
    if not words:
        return False
    return len(words) <= 4 and all(word in _GREETING_WORDS for word in words)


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
