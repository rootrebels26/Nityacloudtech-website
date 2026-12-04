"""Create the first SUPER_ADMIN.

There is no public admin registration. Two supported modes:

1. Environment-driven (CI / first boot):
     SUPER_ADMIN_EMAIL=owner@example.com SUPER_ADMIN_PASSWORD='...' python scripts/create_super_admin.py
2. Interactive (local):
     python scripts/create_super_admin.py

Refuses to overwrite an existing account.
"""
from __future__ import annotations

import getpass
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402

from app.core.db import SessionLocal  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.identity import ROLE_SUPER_ADMIN, Role, User  # noqa: E402


def _prompt() -> tuple[str, str, str]:
    email = os.getenv("SUPER_ADMIN_EMAIL") or input("Super admin email: ").strip()
    password = os.getenv("SUPER_ADMIN_PASSWORD")
    if not password:
        password = getpass.getpass("Password (min 10 chars): ")
        confirm = getpass.getpass("Confirm password: ")
        if password != confirm:
            raise SystemExit("Passwords do not match.")
    name = os.getenv("SUPER_ADMIN_NAME") or "Super Admin"
    return email.lower(), password, name


def main() -> None:
    email, password, full_name = _prompt()
    if len(password) < 10:
        raise SystemExit("Password must be at least 10 characters.")

    db = SessionLocal()
    try:
        role = db.execute(select(Role).where(Role.code == ROLE_SUPER_ADMIN)).scalar_one_or_none()
        if role is None:
            raise SystemExit("Roles are missing. Run: python scripts/bootstrap.py")

        existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if existing is not None:
            raise SystemExit(f"An account with {email} already exists. Nothing was changed.")

        user = User(
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            role_id=role.id,
            is_active=True,
            is_email_verified=True,
        )
        db.add(user)
        db.commit()
        print(f"Super admin created: {email} (id={user.id})")
    finally:
        db.close()


if __name__ == "__main__":
    main()
