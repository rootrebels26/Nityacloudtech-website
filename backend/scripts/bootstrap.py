"""Idempotent bootstrap: roles, permissions, products and default settings.

Safe to run repeatedly. Run this before create_super_admin.py.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import bcrypt  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.db import SessionLocal, create_all  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.billing import PRODUCT_COMBO, PRODUCT_INTERVIEW, PRODUCT_RESUME, Product  # noqa: E402
from app.models.identity import (  # noqa: E402
    ROLE_INSTRUCTOR,
    ROLE_ADMIN,
    ROLE_STAFF,
    ROLE_SUPER_ADMIN,
    ROLE_USER,
    Permission,
    Role,
    RolePermission,
    SystemSetting,
    User,
)

ROLES = {
    ROLE_SUPER_ADMIN: "Super Admin",
    ROLE_ADMIN: "Admin",
    ROLE_STAFF: "Staff",
    ROLE_INSTRUCTOR: "Instructor",
    ROLE_USER: "Registered User",
}

PERMISSIONS = {
    "plans.write": "Create and edit subscription plans",
    "plans.read": "View subscription plans",
    "settings.write": "Change system settings",
    "settings.read": "View system settings",
    "courses.write": "Manage courses, batches and materials",
    "courses.read": "View courses",
    "orders.read": "View orders and payments",
    "refund.approve": "Issue refunds",
    "users.read": "View users",
    "users.write": "Edit users and grant plans",
    "analytics.read": "View analytics",
    "popups.write": "Manage popups and announcements",
    "enrollments.write": "Manage enrollments and WhatsApp access",
}

ADMIN_PERMISSIONS = [
    "plans.write",
    "plans.read",
    "settings.write",
    "settings.read",
    "courses.write",
    "courses.read",
    "orders.read",
    "refund.approve",
    "users.read",
    "users.write",
    "analytics.read",
    "popups.write",
    "enrollments.write",
]

STAFF_PERMISSIONS = ["plans.read", "settings.read", "courses.read", "orders.read", "analytics.read"]

# Instructors only touch the courses they own.
INSTRUCTOR_PERMISSIONS = ["courses.read", "courses.write"]

PRODUCTS = {
    PRODUCT_RESUME: "AI Resume Builder",
    PRODUCT_INTERVIEW: "AI Interview Coach",
    PRODUCT_COMBO: "Resume + Interview Bundle",
}

DEFAULT_SETTINGS = [
    ("branding", {"name": "Nitya CloudTech", "tagline": "Dream • Achieve • Succeed"}, "branding", False),
    ("contact", {"email": "support@nityacloudtech.com", "phone": "", "address": ""}, "contact", False),
    ("social", {"linkedin": "", "youtube": "", "instagram": "", "whatsapp": ""}, "social", False),
    ("maintenance_mode", False, "maintenance", False),
    ("ai_settings", {"provider": "deepseek", "resume_enabled": True, "interview_enabled": True}, "ai", False),
    ("whatsapp_access_enabled", True, "whatsapp", False),
    ("trial_config", {"enabled": True, "enforce_one_per_product": True}, "trials", False),
]


def run() -> None:
    create_all()
    db = SessionLocal()
    try:
        role_objs = {}
        for code, name in ROLES.items():
            role = db.execute(select(Role).where(Role.code == code)).scalar_one_or_none()
            if role is None:
                role = Role(code=code, name=name)
                db.add(role)
                db.flush()
            role_objs[code] = role

        perm_objs = {}
        for code, description in PERMISSIONS.items():
            permission = db.execute(
                select(Permission).where(Permission.code == code)
            ).scalar_one_or_none()
            if permission is None:
                permission = Permission(code=code, description=description)
                db.add(permission)
                db.flush()
            perm_objs[code] = permission

        def link(role_code: str, codes: list[str]) -> None:
            for code in codes:
                exists = db.execute(
                    select(RolePermission).where(
                        RolePermission.role_id == role_objs[role_code].id,
                        RolePermission.permission_id == perm_objs[code].id,
                    )
                ).scalar_one_or_none()
                if exists is None:
                    db.add(
                        RolePermission(
                            role_id=role_objs[role_code].id,
                            permission_id=perm_objs[code].id,
                        )
                    )

        link(ROLE_ADMIN, ADMIN_PERMISSIONS)
        link(ROLE_STAFF, STAFF_PERMISSIONS)
        link(ROLE_INSTRUCTOR, INSTRUCTOR_PERMISSIONS)

        for code, name in PRODUCTS.items():
            product = db.execute(select(Product).where(Product.code == code)).scalar_one_or_none()
            if product is None:
                db.add(Product(code=code, name=name, is_enabled=True, is_paid=True))

        for key, value, group, is_secret in DEFAULT_SETTINGS:
            if db.get(SystemSetting, key) is None:
                db.add(
                    SystemSetting(
                        key=key, value_json=value, group=group, is_secret=is_secret
                    )
                )

        if not settings.is_production and settings.SUPER_ADMIN_EMAIL.strip() and settings.SUPER_ADMIN_PASSWORD:
            admin_email = settings.SUPER_ADMIN_EMAIL.strip().lower()
            admin_pw = settings.SUPER_ADMIN_PASSWORD
            pw_hash = (
                hash_password(admin_pw)
                if len(admin_pw) >= 8
                else bcrypt.hashpw(admin_pw.encode("utf-8")[:72], bcrypt.gensalt(rounds=12)).decode()
            )
            admin_user = db.execute(select(User).where(User.email == admin_email)).scalar_one_or_none()
            super_role_id = role_objs[ROLE_SUPER_ADMIN].id
            if admin_user is None:
                db.add(
                    User(
                        email=admin_email,
                        full_name="Super Admin",
                        password_hash=pw_hash,
                        role_id=super_role_id,
                        is_active=True,
                        is_email_verified=True,
                        must_change_password=False,
                    )
                )
            else:
                admin_user.role_id = super_role_id
                admin_user.password_hash = pw_hash
                admin_user.is_active = True
                admin_user.is_email_verified = True
                admin_user.must_change_password = False

        db.commit()
        print(f"Bootstrap complete: {len(ROLES)} roles, {len(PERMISSIONS)} permissions, "
              f"{len(PRODUCTS)} products, {len(DEFAULT_SETTINGS)} settings.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
