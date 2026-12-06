"""AI service bridge for Resume Studio: DeepSeek primary with LocalHeuristicProvider failover."""
from __future__ import annotations

import json
import logging
from typing import Any, Dict

import httpx

from app.core.config import settings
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
    """Uses DeepSeek Chat Completions when configured; deterministically falls back to LocalHeuristicProvider."""

    def _deepseek_enabled(self) -> bool:
        if (settings.APP_ENV or "").lower() in ("test", "testing"):
            return False
        key = (settings.DEEPSEEK_API_KEY or "").strip()
        return bool(key) and not key.startswith("test")

    async def _call_deepseek_json(
        self, prompt: str, *, timeout_seconds: float = 30.0
    ) -> Dict[str, Any] | None:
        if not self._deepseek_enabled():
            return None
        base = (settings.DEEPSEEK_BASE_URL or "https://api.deepseek.com").rstrip("/")
        endpoint = f"{base}/chat/completions" if base.endswith("/v1") else f"{base}/v1/chat/completions"
        model = settings.DEEPSEEK_MODEL or "deepseek-chat"
        try:
            async with httpx.AsyncClient(timeout=timeout_seconds) as client:
                res = await client.post(
                    endpoint,
                    headers={
                        "Authorization": f"Bearer {settings.DEEPSEEK_API_KEY}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model,
                        "messages": [
                            {
                                "role": "system",
                                "content": (
                                    "You are a Principal Document Intelligence & Resume Parsing Specialist. "
                                    "Output only valid raw JSON conforming strictly to the requested schema."
                                ),
                            },
                            {"role": "user", "content": prompt},
                        ],
                        "temperature": 0.0,
                        "response_format": {"type": "json_object"},
                    },
                )
                if res.status_code == 200:
                    content = res.json()["choices"][0]["message"]["content"].strip()
                    if content.startswith("```json"):
                        content = content[7:]
                    elif content.startswith("```"):
                        content = content[3:]
                    if content.endswith("```"):
                        content = content[:-3]
                    return json.loads(content.strip())
                logger.warning("DeepSeek returned %s: %s", res.status_code, res.text[:200])
        except Exception as exc:
            logger.warning("DeepSeek request failed (%s); falling back to local heuristic.", exc)
        return None

    async def parse_section(
        self,
        section_type: str,
        section_text: str,
        repair_errors: list = None,
        heading_raw: str = "",
    ) -> Dict[str, Any]:
        if self._deepseek_enabled():
            prompt = build_section_prompt(section_type, section_text, repair_errors)
            if prompt:
                res = await self._call_deepseek_json(prompt, timeout_seconds=25.0)
                if isinstance(res, dict) and res:
                    return res
        return await super().parse_section(section_type, section_text, repair_errors, heading_raw)

    async def parse_resume_document(
        self, text: str, layout_metadata: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        if self._deepseek_enabled() and text.strip():
            prompt = (
                "Extract structured resume JSON with keys: personalInfo, professionalSummary, "
                "experience, internships, education, skills, projects, certifications, languages, achievements.\n"
                "Never invent facts not in the text.\n\nRESUME TEXT:\n" + text[:12000]
            )
            res = await self._call_deepseek_json(prompt, timeout_seconds=35.0)
            if isinstance(res, dict) and res:
                return res
        return await super().parse_resume_document(text, layout_metadata)

    async def generate_summary(
        self, request: GenerateSummaryRequest
    ) -> GenerateSummaryResponse:
        if self._deepseek_enabled():
            prompt = (
                f"Generate 3 concise ATS-friendly professional summaries and a suggested headline for a "
                f"{request.role or request.target_role} with skills: {', '.join(request.key_skills)}.\n"
                'Return JSON: {"summaries": ["..."], "selected_summary": "...", "suggested_headline": "..."}'
            )
            res = await self._call_deepseek_json(prompt, timeout_seconds=18.0)
            if res and "summaries" in res:
                try:
                    return GenerateSummaryResponse(**res)
                except Exception:
                    pass
        return await super().generate_summary(request)

    async def improve_bullet(
        self, request: ImproveBulletRequest
    ) -> ImproveBulletResponse:
        if self._deepseek_enabled():
            prompt = (
                f"Rewrite this resume bullet for role '{request.role or request.target_role or 'Engineer'}' "
                f"using the STAR method into 3 distinct options (quantifiable impact, collaboration, technical excellence):\n"
                f'"{request.bullet}"\n'
                'Return JSON: {"original": "...", "options": [{"text": "...", "rationale": "...", "metrics_included": true}]}'
            )
            res = await self._call_deepseek_json(prompt, timeout_seconds=18.0)
            if res and "options" in res:
                try:
                    return ImproveBulletResponse(**res)
                except Exception:
                    pass
        return await super().improve_bullet(request)

    async def improve_project(
        self, request: ImproveProjectRequest
    ) -> ImproveProjectResponse:
        if self._deepseek_enabled():
            prompt = (
                f"Improve this resume project description for '{request.name}' "
                f"(tech: {', '.join(request.technologies)}) targeting '{request.target_role or 'Software Engineer'}':\n"
                f'"{request.description}"\n'
                'Return JSON: {"improved_description": "...", "bullet_points": ["..."], "suggested_technologies": ["..."]}'
            )
            res = await self._call_deepseek_json(prompt, timeout_seconds=18.0)
            if res and "improved_description" in res:
                try:
                    return ImproveProjectResponse(**res)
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
