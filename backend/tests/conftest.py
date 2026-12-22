"""Test configuration.

Environment is configured BEFORE the application package is imported, because
settings are read once at import time.
"""
from __future__ import annotations

import os
import pathlib

TEST_DB = pathlib.Path(__file__).parent / "test_app.db"

os.environ.update(
    {
        "APP_ENV": "test",
        "APP_DEBUG": "false",
        "SECRET_KEY": "test-secret-key-that-is-long-enough-for-validation-1234567890",
        "DATABASE_URL": f"sqlite:///{TEST_DB.as_posix()}",
        "ALLOWED_ORIGINS": "http://localhost:3000",
        "RAZORPAY_KEY_ID": "rzp_test_key",
        "RAZORPAY_KEY_SECRET": "rzp_test_secret",
        "RAZORPAY_WEBHOOK_SECRET": "rzp_test_webhook_secret",
        "AI_PROVIDER": "gemma",
        "AI_API_KEY": "test-gemma-key",
        "BUSINESS_TIMEZONE": "Asia/Kolkata",
    }
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app.core.db import Base, SessionLocal, engine  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.models.identity import (  # noqa: E402
    ROLE_INSTRUCTOR,
    ROLE_ADMIN,
    ROLE_STAFF,
    ROLE_SUPER_ADMIN,
    ROLE_USER,
    Permission,
    Role,
    RolePermission,
    User,
)


def _reset_schema() -> None:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def seed_reference_data() -> None:
    """Roles, permissions and their links (idempotent)."""
    db = SessionLocal()
    try:
        roles = {
            ROLE_SUPER_ADMIN: "Super Admin",
            ROLE_ADMIN: "Admin",
    ROLE_INSTRUCTOR: "Instructor",
            ROLE_STAFF: "Staff",
            ROLE_USER: "Registered User",
        }
        role_objs = {}
        for code, name in roles.items():
            role = db.execute(select(Role).where(Role.code == code)).scalar_one_or_none()
            if role is None:
                role = Role(code=code, name=name)
                db.add(role)
                db.flush()
            role_objs[code] = role

        permissions = {
            "plans.write": "Create and edit subscription plans",
            "plans.read": "View subscription plans",
            "settings.write": "Change system settings",
            "settings.read": "View system settings",
            "courses.write": "Manage courses and materials",
            "courses.read": "View courses",
            "orders.read": "View orders and payments",
            "refund.approve": "Issue refunds",
            "users.read": "View users",
            "users.write": "Edit users and grant plans",
            "analytics.read": "View analytics",
            "popups.write": "Manage popups and announcements",
            "enrollments.write": "Manage enrollments and WhatsApp access",
        }
        perm_objs = {}
        for code, description in permissions.items():
            permission = db.execute(
                select(Permission).where(Permission.code == code)
            ).scalar_one_or_none()
            if permission is None:
                permission = Permission(code=code, description=description)
                db.add(permission)
                db.flush()
            perm_objs[code] = permission

        for code in permissions:
            exists = db.execute(
                select(RolePermission).where(
                    RolePermission.role_id == role_objs[ROLE_ADMIN].id,
                    RolePermission.permission_id == perm_objs[code].id,
                )
            ).scalar_one_or_none()
            if exists is None:
                db.add(
                    RolePermission(
                        role_id=role_objs[ROLE_ADMIN].id,
                        permission_id=perm_objs[code].id,
                    )
                )
        db.commit()
    finally:
        db.close()


@pytest.fixture(scope="session", autouse=True)
def _database():
    if TEST_DB.exists():
        TEST_DB.unlink()
    _reset_schema()
    seed_reference_data()
    yield
    engine.dispose()
    if TEST_DB.exists():
        try:
            TEST_DB.unlink()
        except OSError:
            pass


@pytest.fixture(autouse=True)
def _clear_rate_limits():
    """Keep per-test rate-limit checks isolated across tests in the same session."""
    from app.models.identity import AuthThrottle

    db = SessionLocal()
    try:
        db.query(AuthThrottle).delete()
        db.commit()
    finally:
        db.close()


@pytest.fixture()
def db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


def _role_id(db, code: str) -> int:
    return db.execute(select(Role).where(Role.code == code)).scalar_one().id


@pytest.fixture()
def make_user(db):
    def _make(email: str, password: str = "Password123", role: str = ROLE_USER) -> User:
        user = User(
            email=email.lower(),
            full_name="Test User",
            password_hash=hash_password(password),
            role_id=_role_id(db, role),
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    return _make


@pytest.fixture()
def auth_headers(client):
    def _headers(email: str, password: str = "Password123") -> dict:
        response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
        assert response.status_code == 200, response.text
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _headers


@pytest.fixture()
def make_course(db):
    from decimal import Decimal

    from app.models.catalog import Course

    def _make(slug: str = "demo-course", price: str = "1000.00", **kwargs) -> Course:
        course = Course(
            slug=slug,
            title=kwargs.pop("title", "Demo Course"),
            type=kwargs.pop("type", "recorded"),
            price_inr=Decimal(price),
            discounted_price_inr=kwargs.pop("discounted_price_inr", Decimal("800.00")),
            status="published",
            enrollment_open=True,
            whatsapp_link="https://chat.whatsapp.com/SECRET-GROUP",
            **kwargs,
        )
        db.add(course)
        db.commit()
        db.refresh(course)
        return course

    return _make


@pytest.fixture()
def make_plan(db):
    from decimal import Decimal

    from app.models.billing import PlanProduct, Product, SubscriptionPlan

    def _make(
        slug: str = "resume-starter",
        product_code: str = "RESUME_BUILDER",
        price: str = "100.00",
        resume_limit=None,
        interview_minutes=None,
        trial_enabled: bool = False,
        trial_days: int = 0,
        trial_resume_limit=None,
        trial_interview_minutes=None,
    ) -> SubscriptionPlan:
        product = db.execute(
            select(Product).where(Product.code == product_code)
        ).scalar_one_or_none()
        if product is None:
            product = Product(code=product_code, name=product_code.title())
            db.add(product)
            db.commit()
            db.refresh(product)

        plan = SubscriptionPlan(
            slug=slug,
            name=slug.replace("-", " ").title(),
            price_inr=Decimal(price),
            validity_days=30,
            resume_limit=resume_limit,
            interview_minutes=interview_minutes,
            trial_enabled=trial_enabled,
            trial_days=trial_days,
            trial_resume_limit=trial_resume_limit,
            trial_interview_minutes=trial_interview_minutes,
            status="active",
        )
        db.add(plan)
        db.commit()
        db.refresh(plan)
        db.add(PlanProduct(plan_id=plan.id, product_id=product.id))
        db.commit()
        db.refresh(plan)
        return plan

    return _make


@pytest.fixture()
def activate_subscription(db):
    from datetime import timedelta

    from app.core.db import utcnow
    from app.models.billing import Subscription

    def _activate(user_id: int, plan_id: int, days: int = 30) -> Subscription:
        now = utcnow()
        sub = Subscription(
            user_id=user_id,
            plan_id=plan_id,
            status="active",
            source="admin_grant",
            started_at=now,
            current_period_start=now,
            current_period_end=now + timedelta(days=days),
        )
        db.add(sub)
        db.commit()
        db.refresh(sub)
        return sub

    return _activate
