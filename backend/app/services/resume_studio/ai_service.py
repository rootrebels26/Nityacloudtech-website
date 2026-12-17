"""AI service bridge for Resume Studio: Yantra Gemma 4 primary with LocalHeuristicProvider failover & response caching."""
from __future__ import annotations

import json
import logging
from typing import Any, Dict

import httpx

from app.core.config import settings
from app.services.ai.base import extract_json
from app.services.ai.cache_service import ai_cache
from app.services.resume_studio.ai_schema import (
    GenerateSummaryRequest,
    GenerateSummaryResponse,
    ImproveBulletRequest,
    ImproveBulletResponse,
    ImproveProjectRequest,
    ImproveProjectResponse,
    ReviewResumeRequest,
    ReviewResumeResponse,
)
from app.services.resume_studio.job_schema import (
    TailorResumeRequest,
    TailorResumeResponse,
)
from app.services.resume_studio.local_heuristic import LocalHeuristicProvider
from app.services.resume_studio.section_prompts import build_section_prompt

logger = logging.getLogger("resume_studio.ai")


class StudioAIServiceProxy(LocalHeuristicProvider):
    """Uses Yantra Gemma 4 (gemini/gemma-4-26b-a4b-it) when configured; falls back to LocalHeuristicProvider."""

    def _ai_enabled(self) -> bool:
        if (settings.APP_ENV or "").lower() in ("test", "testing"):
            return False
        if (settings.AI_PROVIDER or "").strip().lower() == "local_offline":
            return False
        key = (settings.AI_API_KEY or "").strip()
        return bool(key) and not key.startswith("test")

    async def _call_ai_json(
        self, prompt: str, *, timeout_seconds: float | None = None, max_tokens: int = 1200
    ) -> Dict[str, Any] | None:
        if not self._ai_enabled():
            return None
        base = (settings.AI_BASE_URL or "https://api.aitklabs.in/v1").rstrip("/")
        endpoint = f"{base}/chat/completions" if base.endswith("/v1") else f"{base}/v1/chat/completions"
        model = settings.AI_MODEL or "gemini/gemma-4-26b-a4b-it"
        timeout = float(timeout_seconds or settings.AI_TIMEOUT_SECONDS or 60)
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                body_payload: Dict[str, Any] = {
                    "model": model,
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "You are a Principal Resume & ATS Specialist. "
                                "Never invent facts. Output only valid raw JSON conforming strictly to the requested schema."
                            ),
                        },
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.15,
                    "max_tokens": max_tokens,
                    "response_format": {"type": "json_object"},
                }
                headers = {
                    "Authorization": f"Bearer {settings.AI_API_KEY.strip()}",
                    "Content-Type": "application/json",
                }
                res = await client.post(endpoint, headers=headers, json=body_payload)
                if res.status_code != 200 or "choices" not in (res.json() if res.headers.get("content-type", "").startswith("application/json") else {}):
                    body_payload.pop("response_format", None)
                    res = await client.post(endpoint, headers=headers, json=body_payload)
                if res.status_code == 200:
                    payload_json = res.json()
                    choices = payload_json.get("choices") or []
                    if choices:
                        msg = choices[0].get("message") or {}
                        content = (msg.get("content") or msg.get("reasoning_content") or "").strip()
                        return extract_json(content)
                logger.warning("Resume Studio AI returned HTTP %s without choices", res.status_code)
        except Exception as exc:
            logger.warning("Resume Studio AI request failed (%s); falling back to local heuristic.", exc)
        return None

    async def parse_section(
        self,
        section_type: str,
        section_text: str,
        repair_errors: list = None,
        heading_raw: str = "",
    ) -> Dict[str, Any]:
        # Use local heuristic first; only spend AI tokens when repairing errors or low-signal sections.
        local_res = await super().parse_section(section_type, section_text, repair_errors, heading_raw)
        if not repair_errors and isinstance(local_res, dict) and local_res.get("items"):
            return local_res
        if self._ai_enabled() and len((section_text or "").strip()) >= 80:
            ckey = ai_cache.make_key("rs_sec", settings.AI_MODEL, section_type, section_text[:3000])
            cached = ai_cache.get(ckey)
            if isinstance(cached, dict):
                return cached
            prompt = build_section_prompt(section_type, section_text, repair_errors)
            if prompt:
                res = await self._call_ai_json(prompt, timeout_seconds=45.0, max_tokens=750)
                if isinstance(res, dict) and res:
                    ai_cache.set(ckey, res, ttl_seconds=3600.0)
                    return res
        return local_res

    async def parse_resume_document(
        self, text: str, layout_metadata: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        if self._ai_enabled() and text.strip():
            ckey = ai_cache.make_key("rs_doc", settings.AI_MODEL, text[:12000])
            cached = ai_cache.get(ckey)
            if isinstance(cached, dict):
                return cached
            prompt = (
                "Extract structured resume JSON with keys: personalInfo, professionalSummary, "
                "experience, internships, education, skills, projects, certifications, languages, achievements.\n"
                "Never invent facts not in the text.\n\nRESUME TEXT:\n" + text[:12000]
            )
            res = await self._call_ai_json(prompt, timeout_seconds=55.0, max_tokens=2200)
            if isinstance(res, dict) and res:
                ai_cache.set(ckey, res, ttl_seconds=600.0)
                return res
        return await super().parse_resume_document(text, layout_metadata)

    async def generate_summary(
        self, request: GenerateSummaryRequest
    ) -> GenerateSummaryResponse:
        if self._ai_enabled():
            ckey = ai_cache.make_key(
                "rs_sum",
                settings.AI_MODEL,
                request.role or request.target_role,
                request.key_skills[:12],
            )
            cached = ai_cache.get(ckey)
            if isinstance(cached, dict):
                try:
                    return GenerateSummaryResponse(**cached)
                except Exception:
                    pass
            prompt = (
                f"Generate 3 concise ATS-friendly professional summaries and a suggested headline for a "
                f"{request.role or request.target_role} with skills: {', '.join(request.key_skills[:12])}.\n"
                'Return JSON: {"summaries": ["..."], "selected_summary": "...", "suggested_headline": "..."}'
            )
            res = await self._call_ai_json(prompt, timeout_seconds=45.0, max_tokens=1100)
            if res and "summaries" in res:
                try:
                    out = GenerateSummaryResponse(**res)
                    ai_cache.set(ckey, out.model_dump(), ttl_seconds=600.0)
                    return out
                except Exception:
                    pass
        return await super().generate_summary(request)

    async def improve_bullet(
        self, request: ImproveBulletRequest
    ) -> ImproveBulletResponse:
        if self._ai_enabled():
            ckey = ai_cache.make_key(
                "rs_bul",
                settings.AI_MODEL,
                request.role or request.target_role or "Engineer",
                request.bullet,
            )
            cached = ai_cache.get(ckey)
            if isinstance(cached, dict):
                try:
                    return ImproveBulletResponse(**cached)
                except Exception:
                    pass
            prompt = (
                f"Rewrite this resume bullet for role '{request.role or request.target_role or 'Engineer'}' "
                f"using the STAR method into 3 distinct options (quantifiable impact, collaboration, technical excellence):\n"
                f'"{request.bullet}"\n'
                'Return JSON: {"original": "...", "options": [{"text": "...", "rationale": "...", "metrics_included": true}]}'
            )
            res = await self._call_ai_json(prompt, timeout_seconds=45.0, max_tokens=1100)
            if res and "options" in res:
                try:
                    out = ImproveBulletResponse(**res)
                    ai_cache.set(ckey, out.model_dump(), ttl_seconds=600.0)
                    return out
                except Exception:
                    pass
        return await super().improve_bullet(request)

    async def improve_project(
        self, request: ImproveProjectRequest
    ) -> ImproveProjectResponse:
        if self._ai_enabled():
            ckey = ai_cache.make_key(
                "rs_proj",
                settings.AI_MODEL,
                request.name,
                request.target_role or "",
                request.description,
            )
            cached = ai_cache.get(ckey)
            if isinstance(cached, dict):
                try:
                    return ImproveProjectResponse(**cached)
                except Exception:
                    pass
            prompt = (
                f"Improve this resume project description for '{request.name}' "
                f"(tech: {', '.join(request.technologies[:10])}) targeting '{request.target_role or 'Software Engineer'}':\n"
                f'"{request.description}"\n'
                'Return JSON: {"improved_description": "...", "bullet_points": ["..."], "suggested_technologies": ["..."]}'
            )
            res = await self._call_ai_json(prompt, timeout_seconds=45.0, max_tokens=1100)
            if res and "improved_description" in res:
                try:
                    out = ImproveProjectResponse(**res)
                    ai_cache.set(ckey, out.model_dump(), ttl_seconds=600.0)
                    return out
                except Exception:
                    pass
        return await super().improve_project(request)

    async def review_resume(
        self, request: ReviewResumeRequest
    ) -> ReviewResumeResponse:
        return await super().review_resume(request)

    async def tailor_resume(
        self, request: TailorResumeRequest
    ) -> TailorResumeResponse:
        return await super().tailor_resume(request)


ai_service = StudioAIServiceProxy()
