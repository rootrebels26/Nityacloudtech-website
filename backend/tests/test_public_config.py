"""Public configuration contract: brand, contact, feature flags and AI status."""
from __future__ import annotations


def test_public_config_exposes_ai_status(client):
    response = client.get("/api/v1/public/config")
    assert response.status_code == 200
    body = response.json()

    # The UI depends on this shape to render an honest "AI not configured" state.
    assert "ai" in body
    assert body["ai"]["provider"] == "deepseek"
    assert isinstance(body["ai"]["configured"], bool)
    # The test environment sets a dummy DeepSeek key, so it must report ready.
    assert body["ai"]["configured"] is True

    for flag in ("resume_builder", "interview_coach", "whatsapp_access"):
        assert flag in body["features"]
