"""Class resource URL handling: validation, visibility and safe serialisation.

Instructors paste Google Drive links by hand, so no Google API key or OAuth is
involved. This module never fetches a user-supplied URL (that would be an SSRF
surface); it only validates, normalises and stores it encrypted.

What this module can and cannot guarantee
-----------------------------------------
* It *can* guarantee the link is a plain HTTPS URL on a public host.
* It *cannot* verify that the instructor actually shared the Drive file with
  the student. Drive permissions stay with the instructor; the API says so in
  ``resource_payload()['sharing_note']`` so the UI never over-promises.
"""
from __future__ import annotations

import ipaddress
import re
from datetime import datetime
from typing import Iterable, Optional
from urllib.parse import parse_qs, urlparse

from app.core.db import utcnow
from app.core.errors import ValidationError
from app.core.security import decrypt_field, encrypt_field
from app.models.room import RESOURCE_RECORDING, RESOURCE_TYPES, ClassResource

MAX_URL_LENGTH = 500
DRIVE_HOSTS = {"drive.google.com", "docs.google.com", "drive.usercontent.google.com"}
MEETING_HOSTS = {
    "meet.google.com",
    "zoom.us",
    "us02web.zoom.us",
    "teams.microsoft.com",
    "meet.jit.si",
}
_ALLOWED_HOST_SUFFIXES = (".zoom.us", ".google.com")

_BLOCKED_HOSTS = {"localhost", "localhost.localdomain", "metadata.google.internal"}
_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f\s]")

SHARING_NOTE = (
    "The instructor controls this file's Google Drive sharing settings. "
    "If you see 'request access', ask the instructor to share it with your "
    "Google account."
)


def _host_is_private(hostname: str) -> bool:
    """True for loopback / link-local / RFC1918 addresses (defence in depth)."""
    if hostname in _BLOCKED_HOSTS:
        return True
    try:
        address = ipaddress.ip_address(hostname)
    except ValueError:
        return hostname.endswith(".local")
    return (
        address.is_private
        or address.is_loopback
        or address.is_link_local
        or address.is_reserved
        or address.is_multicast
    )


def _drive_file_id(parsed) -> Optional[str]:
    query = parse_qs(parsed.query)
    for key in ("id", "fileId"):
        if query.get(key):
            return query[key][0]
    match = re.search(r"/(?:file|document|spreadsheets|presentation)/d/([A-Za-z0-9_-]{10,})", parsed.path)
    if match:
        return match.group(1)
    match = re.search(r"/folders/([A-Za-z0-9_-]{10,})", parsed.path)
    if match:
        return match.group(1)
    return None


def _looks_like_drive(parsed) -> bool:
    return parsed.hostname in DRIVE_HOSTS or parsed.hostname in MEETING_HOSTS


def normalize_url(raw: str, resource_type: str = "link") -> str:
    """Validate a resource URL and return a canonical form.

    Rejects unsafe schemes (``javascript:``, ``data:``, ``file:``), embedded
    credentials, control characters, over-long values and private hosts.
    """
    value = (raw or "").strip()
    if not value:
        raise ValidationError("A resource needs a URL.")
    if len(value) > MAX_URL_LENGTH:
        raise ValidationError(f"Links must be at most {MAX_URL_LENGTH} characters.")
    if _CONTROL_CHARS.search(value):
        raise ValidationError("The link contains whitespace or control characters.")

    parsed = urlparse(value)
    if parsed.scheme.lower() != "https":
        raise ValidationError("Only https:// links are accepted.")
    if not parsed.hostname:
        raise ValidationError("That link has no host name.")
    if parsed.username or parsed.password:
        raise ValidationError("Links must not contain credentials.")
    if _host_is_private(parsed.hostname):
        raise ValidationError("Links to private or local addresses are not allowed.")

    if resource_type == RESOURCE_RECORDING and not _looks_like_drive(parsed):
        # Not fatal — an instructor may host a recording elsewhere — but the UI
        # must be able to explain why playback may fail.
        return value

    if parsed.hostname in DRIVE_HOSTS and not parsed.path.startswith("/folders/"):
        file_id = _drive_file_id(parsed)
        if file_id:
            # Canonical /file/d/<id>/view keeps the id readable in the URL.
            return f"https://drive.google.com/file/d/{file_id}/view"
    return value


def store_url(resource: ClassResource, raw: Optional[str]) -> None:
    if raw is None:
        return
    value = raw.strip()
    resource.url_enc = encrypt_field(normalize_url(value, resource.resource_type)) if value else None


def resource_is_visible(resource: ClassResource, now: Optional[datetime] = None) -> bool:
    moment = now or utcnow()
    return resource.visibility_from is None or resource.visibility_from <= moment


def resource_payload(resource: ClassResource, *, include_url: bool = True) -> dict:
    payload = {
        "id": resource.id,
        "class_id": resource.class_id,
        "title": resource.title,
        "type": resource.resource_type,
        "description": resource.description,
        "sort_order": resource.sort_order,
        "visibility_from": resource.visibility_from.isoformat() + "Z"
        if resource.visibility_from
        else None,
        "created_at": resource.created_at.isoformat() + "Z",
        "is_visible": resource_is_visible(resource),
        "sharing_note": SHARING_NOTE if resource.resource_type != "link" else None,
    }
    if include_url:
        payload["url"] = decrypt_field(resource.url_enc)
    return payload


def visible_payloads(
    resources: Iterable[ClassResource], *, include_url: bool = True
) -> list[dict]:
    """Only resources a student may see right now."""
    return [
        resource_payload(item, include_url=include_url)
        for item in resources
        if resource_is_visible(item)
    ]


def is_known_type(resource_type: str) -> bool:
    return resource_type in RESOURCE_TYPES
