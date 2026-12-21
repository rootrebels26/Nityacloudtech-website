"""SMTP email delivery using configured environment variables.

Uses the single configured SMTP account (Hostinger / Gmail / standard SMTP
with app password). Never hardcodes secrets and never logs credentials.
When SMTP is not configured (e.g. local dev before credentials are added),
returns ``sent=False, reason="smtp_not_configured"`` without crashing.
"""
from __future__ import annotations

import html
import logging
import smtplib
from dataclasses import dataclass
from email.message import EmailMessage
from typing import Optional

from app.core.config import settings

logger = logging.getLogger("nitya.email")


@dataclass
class EmailResult:
    sent: bool
    reason: str = "ok"


def send_email(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: Optional[str] = None,
) -> EmailResult:
    if not settings.smtp_configured:
        logger.info("SMTP not configured; skipping email send (subject=%s)", subject)
        return EmailResult(sent=False, reason="smtp_not_configured")

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from
    msg["To"] = to_email
    if text_body:
        msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    smtp_password = (
        settings.SMTP_PASSWORD.replace(" ", "")
        if "gmail.com" in settings.SMTP_HOST.lower()
        else settings.SMTP_PASSWORD
    )

    try:
        if settings.SMTP_USE_SSL or settings.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
                server.login(settings.smtp_username, smtp_password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
                server.ehlo()
                if settings.SMTP_USE_TLS:
                    server.starttls()
                    server.ehlo()
                server.login(settings.smtp_username, smtp_password)
                server.send_message(msg)
        return EmailResult(sent=True, reason="ok")
    except Exception as exc:  # noqa: BLE001 - never leak SMTP credentials in logs
        logger.warning("SMTP send failed (%s)", exc.__class__.__name__)
        return EmailResult(sent=False, reason="smtp_error")


def send_password_reset_email(to_email: str, full_name: str, reset_url: str) -> EmailResult:
    safe_name = html.escape(full_name or "there")
    safe_url = html.escape(reset_url, quote=True)
    subject = "Reset your Nitya CloudTech password"
    text_body = (
        f"Hi {full_name or 'there'},\n\n"
        "We received a request to reset your Nitya CloudTech password.\n"
        f"Open this link within 30 minutes to set a new password:\n{reset_url}\n\n"
        "If you did not request this, you can safely ignore this email."
    )
    html_body = (
        "<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;'>"
        "<h2 style='margin:0 0 12px;color:#0f172a;'>Reset your password</h2>"
        f"<p style='margin:0 0 14px;'>Hi {safe_name},</p>"
        "<p style='margin:0 0 18px;line-height:1.5;'>We received a request to reset your "
        "Nitya CloudTech password. This link expires in 30 minutes and can only be used once.</p>"
        f"<p style='margin:0 0 20px;'><a href='{safe_url}' "
        "style='display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;"
        "padding:10px 18px;border-radius:8px;font-weight:600;'>Reset password</a></p>"
        "<p style='margin:0;font-size:12px;color:#64748b;'>If you did not request this, "
        "you can ignore this message.</p></div>"
    )
    return send_email(to_email, subject, html_body, text_body)
