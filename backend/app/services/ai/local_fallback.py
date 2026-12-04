"""Deterministic offline AI fallback for local development without API keys.

When no DEEPSEEK_API_KEY is configured in development, this provider lets the
developer run and test the Resume Builder, Interview Coach, Chatbot, and Admin
Testing Center locally with zero external API keys or cost.

Every response is clearly marked with model="local-offline" and never invents
fake employers, degrees, or metrics.
"""
from __future__ import annotations

import json
import re
from typing import Optional

from app.services.ai.base import AIResult


def _extract_section_json(text: str, prefix: str) -> dict:
    idx = text.find(prefix)
    if idx == -1:
        return {}
    chunk = text[idx + len(prefix) :].strip()
    start = chunk.find("{")
    if start == -1:
        return {}
    depth = 0
    for i in range(start, len(chunk)):
        if chunk[i] == "{":
            depth += 1
        elif chunk[i] == "}":
            depth -= 1
            if depth == 0:
                try:
                    val = json.loads(chunk[start : i + 1])
                    return val if isinstance(val, dict) else {}
                except json.JSONDecodeError:
                    return {}
    return {}


def _extract_field(text: str, label: str) -> str:
    pattern = re.compile(rf"^{re.escape(label)}:\s*(.+)$", re.MULTILINE)
    m = pattern.search(text)
    return m.group(1).strip() if m else ""


class LocalFallbackProvider:
    name = "local_offline"

    def complete(
        self,
        system: str,
        user: str,
        *,
        temperature: float = 0.4,
        max_tokens: int = 1200,
        json_mode: bool = False,
    ) -> AIResult:
        text = user or ""

        if "applicant tracking" in text:
            payload = self._ats(text)
        elif "Rewrite each bullet" in text:
            payload = self._bullets(text)
        elif "professional summary" in text:
            payload = self._summary(text)
        elif "ATS-friendly resume" in text:
            payload = self._generate_resume(text)
        elif "Average answer score" in text:
            payload = self._report(text)
        elif "Score the answer" in text:
            payload = self._evaluate(text)
            if '"next_question": {' in text:
                role = _extract_field(text, "Role").split("|")[0].strip() or "Data Engineer"
                asked = (_extract_field(text, "Already asked") or "").lower()
                profile = _extract_field(text, "Profile")
                ans_line = _extract_field(text, "Candidate answer")
                payload["rolling_summary"] = (
                    f"Scored {payload['score']}/100 on {role}; moving to deeper architecture/trade-offs."
                )
                candidates = [
                    (
                        f"Following up on your {role} answer: how would you validate correctness, handle "
                        "schema drift or edge cases, and monitor SLAs in production?",
                        "technical",
                        "Validation, edge cases, observability metrics",
                    ),
                    (
                        f"Given your background ({profile[:80]}): what bottleneck would hit first at 10x data "
                        "volume, and how would you redesign or partition it?"
                        if profile
                        else f"For {role}, what bottleneck would hit first at 10x traffic or data scale, "
                        "and how would you redesign it?",
                        "system_design",
                        "Scaling bottlenecks, partitioning, caching",
                    ),
                    (
                        "Tell me about a time a production job or deployment failed unexpectedly. What root "
                        "cause did you uncover and what automated safeguard did you add?",
                        "behavioural",
                        "STAR ownership, root-cause analysis, prevention",
                    ),
                ]
                chosen = candidates[0]
                for q_text, cat, foc in candidates:
                    if q_text[:45].lower() not in asked and (ans_line[:25].lower() not in q_text.lower() or len(ans_line) < 10):
                        chosen = (q_text, cat, foc)
                        break
                payload["next_question"] = {
                    "question": chosen[0],
                    "category": chosen[1],
                    "focus": chosen[2],
                }
        elif "Write " in text and "interview questions" in text:
            payload = self._questions(text)
        elif "interview questions" in text or "follow-up" in text.lower():
            payload = self._questions(text)
        else:
            payload = {
                "reply": (
                    "Local offline mode is active (no DeepSeek API key configured). "
                    "Add DEEPSEEK_API_KEY in backend/.env to enable live AI responses."
                )
            }

        return AIResult(
            text=json.dumps(payload, ensure_ascii=False),
            model="local-offline",
            prompt_tokens=0,
            completion_tokens=0,
            meta={"local_fallback": True},
        )

    def _summary(self, text: str) -> dict:
        role = _extract_field(text, "Target role")
        if role == "not specified":
            role = "Software / Data Professional"
        resume = _extract_section_json(text, "Candidate data:")
        skills = [str(s) for s in (resume.get("skills") or [])[:6]]
        exp_count = len(resume.get("experience") or [])
        skill_phrase = ", ".join(skills) if skills else "cloud and analytical problem solving"
        if exp_count:
            summary = (
                f"{role} with hands-on delivery across {exp_count} role(s), working with "
                f"{skill_phrase}. Focused on reliable execution, clear documentation, and measurable outcomes."
            )
        else:
            summary = (
                f"Motivated {role} skilled in {skill_phrase}. "
                "Eager to contribute to production projects with clean engineering practices."
            )
        return {"summary": summary}

    def _bullets(self, text: str) -> dict:
        idx = text.find("Bullets:")
        bullets: list[str] = []
        if idx != -1:
            start = text.find("[", idx)
            end = text.find("]", start)
            if start != -1 and end != -1:
                try:
                    raw = json.loads(text[start : end + 1])
                    bullets = [str(b).strip() for b in raw if str(b).strip()]
                except json.JSONDecodeError:
                    bullets = []
        verbs = ["Engineered", "Delivered", "Streamlined", "Implemented", "Collaborated on"]
        improved = []
        for i, bullet in enumerate(bullets):
            cleaned = bullet.lstrip("-•* ").strip()
            if not cleaned:
                continue
            first_word = cleaned.split()[0].lower()
            if first_word in {"built", "worked", "did", "made", "helped"}:
                rest = " ".join(cleaned.split()[1:])
                cleaned = f"{verbs[i % len(verbs)]} {rest}"
            elif cleaned[0].islower():
                cleaned = cleaned[0].upper() + cleaned[1:]
            improved.append(cleaned.rstrip(".") + ".")
        return {"bullets": improved or ["Delivered project milestones using documented best practices."]}

    def _ats(self, text: str) -> dict:
        from app.services.resume.parse import local_ats_score

        resume = _extract_section_json(text, "Resume:")
        jd_idx = text.find("Job description:")
        jd = text[jd_idx + len("Job description:") :] if jd_idx != -1 else ""
        res = local_ats_score(resume, jd)
        jd_match = res.get("jd_match") or {}
        matched = jd_match.get("matched", [])
        missing = jd_match.get("missing", [])
        bd = res.get("breakdown", {})
        recs = []
        if bd.get("contact", 0) < 15:
            recs.append("Add a valid email address and phone number in your header.")
        if bd.get("summary", 0) < 15:
            recs.append("Expand your summary to 2-3 focused sentences matching the target role.")
        if bd.get("impact", 0) < 10:
            recs.append("Quantify outcomes in your experience bullets where you have real numbers.")
        if missing:
            recs.append(f"Include relevant skills you genuinely have: {', '.join(missing[:6])}.")
        return {
            "score": res["score"],
            "matched_keywords": matched,
            "missing_keywords": missing,
            "recommendations": recs or ["Tailor bullet points to highlight the target role's core stack."],
            "section_scores": {
                "summary": round((bd.get("summary", 0) / 15) * 100, 1),
                "skills": round((bd.get("skills", 0) / 20) * 100, 1),
                "experience": round((bd.get("experience", 0) / 20) * 100, 1),
                "education": 100.0 if bd.get("structure", 0) >= 10 else 50.0,
            },
        }

    def _generate_resume(self, text: str) -> dict:
        payload = _extract_section_json(text, "Candidate input:")
        role = str(payload.get("target_role") or "Cloud & Data Engineer")
        skills = [str(s) for s in (payload.get("skills") or [])][:40]
        summary = str(payload.get("summary") or "").strip()
        if not summary:
            summary = self._summary(f"Target role: {role}\nCandidate data:\n{json.dumps(payload)}")["summary"]
        return {
            "summary": summary,
            "skills": skills,
            "experience": payload.get("experience") or [],
            "projects": payload.get("projects") or [],
        }

    def _questions(self, text: str) -> dict:
        role_line = _extract_field(text, "Role")
        role = role_line.split("|")[0].strip() if role_line else "Data Engineer"
        project_hint = _extract_field(text, "Candidate projects") or _extract_field(text, "Profile")
        skills_hint = _extract_field(text, "Candidate skills")
        prev_q = _extract_field(text, "Previous question") or _extract_field(text, "Last Q")
        prev_a = _extract_field(text, "Previous answer") or _extract_field(text, "Last A")

        questions = []
        if prev_q and prev_a:
            questions.append(
                {
                    "question": (
                        f"Following up on your previous answer for {role}: what failure mode or "
                        "bottleneck would you monitor first in production, and how would you test it?"
                    ),
                    "category": "problem_solving",
                    "focus": "Production observability, edge cases, and testing strategy",
                }
            )
        if project_hint and project_hint.lower() != "none":
            questions.append(
                {
                    "question": (
                        f"Walk me through the architecture and key trade-offs in your project "
                        f"({project_hint[:120]})."
                    ),
                    "category": "technical",
                    "focus": "Architecture choices, data flow, and bottlenecks",
                }
            )
        if skills_hint and skills_hint.lower() != "none":
            questions.append(
                {
                    "question": (
                        f"You listed {skills_hint[:100]} on your resume. Describe a real problem "
                        "you solved with those tools and what you would change today."
                    ),
                    "category": "technical",
                    "focus": "Depth in listed resume skills and lessons learned",
                }
            )
        questions.extend(
            [
                {
                    "question": f"How would you design a reliable, scalable workflow for a {role} team handling daily peaks?",
                    "category": "system_design",
                    "focus": "Scalability, reliability, partitioning, and cost control",
                },
                {
                    "question": "Tell me about a time a technical decision did not work as planned. How did you recover?",
                    "category": "behavioural",
                    "focus": "Ownership, root-cause analysis, and communication",
                },
            ]
        )
        return {"questions": questions}

    def _evaluate(self, text: str) -> dict:
        m = re.search(
            r"Candidate answer:\s*(.*?)(?:\n+(?:Score the answer|Profile:|JD:|Prior summary:|Already asked:)|\Z)",
            text,
            re.DOTALL,
        )
        ans = (m.group(1).strip() if m else "").lower()
        words = re.findall(r"[a-z0-9]+", ans)
        if not words or "don't know" in ans or "dont know" in ans or len(words) < 4:
            return {
                "score": 12.0,
                "technical": 10.0,
                "communication": 18.0,
                "clarity": 12.0,
                "strengths": [],
                "improvements": [
                    "Provide a structured explanation covering architecture, trade-offs, and a concrete example."
                ],
                "ideal_answer": (
                    "Start with the core requirement, explain the design or steps clearly, "
                    "and finish with monitoring or measurable trade-offs."
                ),
            }

        length_score = min(45.0, len(words) * 1.1)
        tech_terms = {
            "pipeline", "sql", "python", "spark", "lakehouse", "schema", "index", "cache",
            "api", "latency", "throughput", "retry", "test", "monitor", "partition", "delta",
            "cloud", "azure", "aws", "docker", "security", "auth", "scale", "tradeoff",
        }
        hits = len(tech_terms & set(words))
        tech_score = min(92.0, 42.0 + hits * 8.0 + min(20.0, len(words) * 0.3))
        comm_score = min(90.0, 48.0 + length_score * 0.8)
        clarity_score = round((tech_score + comm_score) / 2, 1)
        overall = round((tech_score * 0.45 + comm_score * 0.3 + clarity_score * 0.25), 1)
        return {
            "score": min(92.0, overall),
            "technical": round(tech_score, 1),
            "communication": round(comm_score, 1),
            "clarity": clarity_score,
            "strengths": [
                "Addressed the prompt directly" if len(words) >= 15 else "Concise response",
                "Used relevant technical terminology" if hits >= 2 else "Clear phrasing",
            ],
            "improvements": [
                "Add concrete metrics or failure-handling details to strengthen your answer."
                if hits < 3
                else "Quantify latency, throughput, or business impact where possible."
            ],
            "ideal_answer": (
                "A strong response outlines the problem constraints, justifies the chosen tool or "
                "pattern, handles edge cases/retries, and notes how success is measured."
            ),
        }

    def _report(self, text: str) -> dict:
        avg_str = _extract_field(text, "Average answer score")
        try:
            avg = float(avg_str)
        except ValueError:
            avg = 65.0
        return {
            "summary": (
                f"Completed local offline mock interview with an average score of {avg:.1f}/100. "
                "Your answers showed consistent engagement. Focus on structuring responses with "
                "explicit trade-offs, edge-case handling, and measurable results. Configure "
                "DEEPSEEK_API_KEY in backend/.env when ready for live DeepSeek evaluations."
            ),
            "top_strengths": [
                "Completed interview responses coherently",
                "Demonstrated baseline domain awareness",
            ],
            "focus_areas": [
                "Use STAR framing for behavioural and project deep-dives",
                "Discuss monitoring, error handling, and performance metrics",
            ],
            "practice_questions": [
                "How would you debug a sudden 5x latency spike in production?",
                "Explain a complex schema or system migration you led or contributed to.",
            ],
            "communication": round(min(100.0, avg + 2.0), 1),
            "technical": round(avg, 1),
            "confidence": round(max(0.0, avg - 2.0), 1),
        }
