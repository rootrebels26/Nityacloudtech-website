# Nitya CloudTech — Conversational AI Engine Audit

**Date:** 2026-12-19  
**Files Audited & Upgraded:**
- `backend/app/services/ai/dialogue_guards.py`
- `backend/app/services/ai/conversation_service.py`
- `backend/app/api/v1/interviews.py`

## Key Fixes Implemented
1. **20-Intent Classifier (`classify_candidate_intent`)**: Distinguishes conversational/system intents (`greeting`, `cannot_hear_interviewer`, `audio_mic_issue`, `repeat_question`, `cannot_understand_question`, `break_request`, `hint_request`, `inappropriate_content`, `i_dont_know`, `very_short_answer`, `irrelevant_answer`, `question_to_interviewer`, `interview_completion`, `relevant_technical_answer`) before any evaluation or scoring runs.
2. **Audio & Hearing Separation**: Separated `is_cannot_hear` ("You are not audible", "Cannot hear your voice") from `is_audio_check` ("Am I audible?") and `is_mic_issue` ("My mic is not working", "[inaudible]"). The interviewer no longer falsely claims "I can hear you clearly" when the candidate says they cannot hear the interviewer.
3. **Scenarios A–N Verified**: Greetings (`"Hi"`, `"Hello, how are you?"`), repeat requests, pause/break requests (`"I need a minute"`, `"Need a quick break"`), clarification requests, short answers (`"Because it is fast."`), irrelevant answers (`"I like Python..."`), `"I don't know"`, and inappropriate messages all respond naturally without scoring non-answers.
