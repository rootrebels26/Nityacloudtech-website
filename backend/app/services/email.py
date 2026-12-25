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


def send_password_reset_otp_email(to_email: str, full_name: str, otp: str) -> EmailResult:
    safe_name = html.escape(full_name or "there")
    safe_otp = html.escape(otp)
    subject = "Your Nitya CloudTech password reset OTP"
    text_body = (
        f"Hi {full_name or 'there'},\n\n"
        "We received a request to reset your Nitya CloudTech password.\n"
        f"Your 6-digit verification OTP is: {otp}\n\n"
        "This OTP expires in 5 minutes and can only be used once.\n"
        "If you did not request this, you can safely ignore this email."
    )
    html_body = (
        "<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;'>"
        "<h2 style='margin:0 0 12px;color:#0f172a;'>Password Reset OTP</h2>"
        f"<p style='margin:0 0 14px;'>Hi {safe_name},</p>"
        "<p style='margin:0 0 16px;line-height:1.5;'>Use the 6-digit OTP below to reset your "
        "Nitya CloudTech password. It expires in 5 minutes and can only be used once.</p>"
        f"<div style='margin:0 0 20px;padding:14px 20px;background:#eef2ff;border:1px solid #c7d2fe;"
        "border-radius:10px;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#202658;'>"
        f"{safe_otp}</div>"
        "<p style='margin:0;font-size:12px;color:#64748b;'>If you did not request this, "
        "you can ignore this message.</p></div>"
    )
    return send_email(to_email, subject, html_body, text_body)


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


def send_course_enrollment_confirmation_email(
    to_email: str,
    full_name: str,
    course_title: str,
    order_ref: str,
    payment_ref: str,
    amount_inr: float,
    login_url: str,
) -> EmailResult:
    safe_name = html.escape(full_name or "Student")
    safe_course = html.escape(course_title)
    safe_order = html.escape(order_ref)
    safe_payment = html.escape(payment_ref)
    safe_login = html.escape(login_url, quote=True)
    subject = f"Enrollment Confirmed: {course_title} ({order_ref})"
    text_body = (
        f"Hi {full_name or 'Student'},\n\n"
        f"Your payment of Rs.{amount_inr:,.2f} has been confirmed.\n"
        f"Course: {course_title}\n"
        f"Order Reference: {order_ref}\n"
        f"Payment Reference: {payment_ref}\n\n"
        "How to access your course:\n"
        f"1. Sign in to your student dashboard: {login_url}\n"
        "2. Open 'My Courses' to access your course room, group chat, and materials.\n"
    )
    html_body = (
        "<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;'>"
        "<h2 style='margin:0 0 12px;color:#0f172a;'>Payment &amp; Enrollment Confirmed</h2>"
        f"<p style='margin:0 0 12px;'>Hi {safe_name},</p>"
        f"<p style='margin:0 0 14px;line-height:1.5;'>Thank you for enrolling in "
        f"<strong>{safe_course}</strong>. Your payment of <strong>&#8377;{amount_inr:,.2f}</strong> "
        "is verified and your course access is now active.</p>"
        "<div style='background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:0 0 16px;font-size:13px;'>"
        f"<div><strong>Order Reference:</strong> <code>{safe_order}</code></div>"
        f"<div><strong>Payment Reference:</strong> <code>{safe_payment}</code></div>"
        "</div>"
        "<p style='margin:0 0 16px;line-height:1.5;'><strong>Course Access Instructions:</strong><br/>"
        "Sign in with your email and password, then open <strong>My Courses</strong> in your dashboard.</p>"
        f"<p style='margin:0 0 20px;'><a href='{safe_login}' "
        "style='display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;"
        "padding:10px 18px;border-radius:8px;font-weight:600;'>Open Student Dashboard</a></p>"
        "</div>"
    )
    return send_email(to_email, subject, html_body, text_body)


def send_guest_activation_email(
    to_email: str,
    full_name: str,
    order_ref: str,
    course_title: str,
    activation_url: str,
) -> EmailResult:
    safe_name = html.escape(full_name or "there")
    safe_ref = html.escape(order_ref)
    safe_course = html.escape(course_title)
    safe_url = html.escape(activation_url, quote=True)
    subject = f"Activate your Nitya CloudTech account ({order_ref})"
    text_body = (
        f"Hi {full_name or 'there'},\n\n"
        f"Thank you for purchasing {course_title} (Order {order_ref}).\n"
        f"Open this link within 24 hours to set your password and access your student dashboard:\n"
        f"{activation_url}\n\n"
        "This link can only be used once."
    )
    html_body = (
        "<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;'>"
        "<h2 style='margin:0 0 12px;color:#0f172a;'>Activate your student account</h2>"
        f"<p style='margin:0 0 12px;'>Hi {safe_name},</p>"
        f"<p style='margin:0 0 16px;line-height:1.5;'>Your payment for <strong>{safe_course}</strong> "
        f"(Order <code>{safe_ref}</code>) is verified.</p>"
        "<p style='margin:0 0 18px;line-height:1.5;'>Click below within 24 hours to set your password "
        "and unlock your course dashboard:</p>"
        f"<p style='margin:0 0 20px;'><a href='{safe_url}' "
        "style='display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;"
        "padding:10px 18px;border-radius:8px;font-weight:600;'>Activate Account</a></p>"
        "<p style='margin:0;font-size:12px;color:#475569;'>Single-use link. Never share it with anyone.</p>"
        "</div>"
    )
    return send_email(to_email, subject, html_body, text_body)


def send_course_enrollment_confirmation_email(
    to_email: str,
    full_name: str,
    course_title: str,
    order_ref: str,
    payment_ref: str,
    amount_inr: float,
    login_url: str,
) -> EmailResult:
    safe_name = html.escape(full_name or "Student")
    safe_course = html.escape(course_title)
    safe_order = html.escape(order_ref)
    safe_payment = html.escape(payment_ref)
    safe_login = html.escape(login_url, quote=True)
    subject = f"Enrollment Confirmed: {course_title} ({order_ref})"
    text_body = (
        f"Hi {full_name or 'Student'},\n\n"
        f"Your payment of Rs.{amount_inr:,.2f} has been confirmed.\n"
        f"Course: {course_title}\n"
        f"Order Reference: {order_ref}\n"
        f"Payment Reference: {payment_ref}\n\n"
        "How to access your course:\n"
        f"1. Sign in to your student dashboard: {login_url}\n"
        "2. Open 'My Courses' to access your course room, group chat, and materials.\n"
    )
    html_body = (
        "<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;'>"
        "<h2 style='margin:0 0 12px;color:#0f172a;'>Payment &amp; Enrollment Confirmed</h2>"
        f"<p style='margin:0 0 12px;'>Hi {safe_name},</p>"
        f"<p style='margin:0 0 14px;line-height:1.5;'>Thank you for enrolling in "
        f"<strong>{safe_course}</strong>. Your payment of <strong>&#8377;{amount_inr:,.2f}</strong> "
        "is verified and your course access is now active.</p>"
        "<div style='background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:0 0 16px;font-size:13px;'>"
        f"<div><strong>Order Reference:</strong> <code>{safe_order}</code></div>"
        f"<div><strong>Payment Reference:</strong> <code>{safe_payment}</code></div>"
        "</div>"
        "<p style='margin:0 0 16px;line-height:1.5;'><strong>Course Access Instructions:</strong><br/>"
        "Sign in with your email and password, then open <strong>My Courses</strong> in your dashboard.</p>"
        f"<p style='margin:0 0 20px;'><a href='{safe_login}' "
        "style='display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;"
        "padding:10px 18px;border-radius:8px;font-weight:600;'>Open Student Dashboard</a></p>"
        "</div>"
    )
    return send_email(to_email, subject, html_body, text_body)


def send_guest_existing_link_email(
    to_email: str,
    full_name: str,
    order_ref: str,
    course_title: str,
    link_url: str,
) -> EmailResult:
    safe_name = html.escape(full_name or "there")
    safe_ref = html.escape(order_ref)
    safe_course = html.escape(course_title)
    safe_url = html.escape(link_url, quote=True)
    subject = f"Link your purchase {order_ref} to your Nitya CloudTech account"
    text_body = (
        f"Hi {full_name or 'there'},\n\n"
        f"Your payment for {course_title} (Order {order_ref}) is verified.\n"
        "Because an account already exists with this email, verify ownership by signing in or "
        f"entering your password here within 24 hours:\n{link_url}\n"
    )
    html_body = (
        "<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;'>"
        "<h2 style='margin:0 0 12px;color:#0f172a;'>Link purchase to your account</h2>"
        f"<p style='margin:0 0 12px;'>Hi {safe_name},</p>"
        f"<p style='margin:0 0 16px;line-height:1.5;'>Your payment for <strong>{safe_course}</strong> "
        f"(Order <code>{safe_ref}</code>) is verified.</p>"
        "<p style='margin:0 0 18px;line-height:1.5;'>An account already exists with this email. "
        "Verify your account to attach this course to your dashboard:</p>"
        f"<p style='margin:0 0 20px;'><a href='{safe_url}' "
        "style='display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;"
        "padding:10px 18px;border-radius:8px;font-weight:600;'>Verify &amp; Link Course</a></p>"
        "</div>"
    )
    return send_email(to_email, subject, html_body, text_body)


def send_course_enrollment_confirmation_email(
    to_email: str,
    full_name: str,
    course_title: str,
    order_ref: str,
    payment_ref: str,
    amount_inr: float,
    login_url: str,
) -> EmailResult:
    safe_name = html.escape(full_name or "Student")
    safe_course = html.escape(course_title)
    safe_order = html.escape(order_ref)
    safe_payment = html.escape(payment_ref)
    safe_login = html.escape(login_url, quote=True)
    subject = f"Enrollment Confirmed: {course_title} ({order_ref})"
    text_body = (
        f"Hi {full_name or 'Student'},\n\n"
        f"Your payment of Rs.{amount_inr:,.2f} has been confirmed.\n"
        f"Course: {course_title}\n"
        f"Order Reference: {order_ref}\n"
        f"Payment Reference: {payment_ref}\n\n"
        "How to access your course:\n"
        f"1. Sign in to your student dashboard: {login_url}\n"
        "2. Open 'My Courses' to access your course room, group chat, and materials.\n"
    )
    html_body = (
        "<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;'>"
        "<h2 style='margin:0 0 12px;color:#0f172a;'>Payment &amp; Enrollment Confirmed</h2>"
        f"<p style='margin:0 0 12px;'>Hi {safe_name},</p>"
        f"<p style='margin:0 0 14px;line-height:1.5;'>Thank you for enrolling in "
        f"<strong>{safe_course}</strong>. Your payment of <strong>&#8377;{amount_inr:,.2f}</strong> "
        "is verified and your course access is now active.</p>"
        "<div style='background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:0 0 16px;font-size:13px;'>"
        f"<div><strong>Order Reference:</strong> <code>{safe_order}</code></div>"
        f"<div><strong>Payment Reference:</strong> <code>{safe_payment}</code></div>"
        "</div>"
        "<p style='margin:0 0 16px;line-height:1.5;'><strong>Course Access Instructions:</strong><br/>"
        "Sign in with your email and password, then open <strong>My Courses</strong> in your dashboard.</p>"
        f"<p style='margin:0 0 20px;'><a href='{safe_login}' "
        "style='display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;"
        "padding:10px 18px;border-radius:8px;font-weight:600;'>Open Student Dashboard</a></p>"
        "</div>"
    )
    return send_email(to_email, subject, html_body, text_body)
