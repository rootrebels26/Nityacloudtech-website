"""Seed the example AI plans described in the brief (admin can edit them).

Idempotent: existing slugs are updated, never duplicated.
"""
from __future__ import annotations

import sys
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402

from app.core.db import SessionLocal  # noqa: E402
from app.models.billing import (  # noqa: E402
    PRODUCT_COMBO,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    PlanProduct,
    Product,
    SubscriptionPlan,
)

PLANS = [
    {
        "slug": "resume-starter",
        "name": "Resume Starter",
        "description": "Everything you need to build and tailor ATS-ready resumes.",
        "price_inr": "100.00",
        "products": [PRODUCT_RESUME],
        "resume_limit": 30,
        "interview_minutes": None,
        "trial_enabled": True,
        "trial_days": 7,
        "trial_resume_limit": 3,
        "trial_interview_minutes": None,
        "features": [
            "30 AI resume generations per month",
            "All professional templates",
            "ATS compatibility scoring",
            "Job-description matching",
            "PDF export",
        ],
        "sort_order": 10,
    },
    {
        "slug": "interview-starter",
        "name": "Interview Starter",
        "description": "Practise realistic AI mock interviews with detailed feedback.",
        "price_inr": "499.00",
        "products": [PRODUCT_INTERVIEW],
        "resume_limit": None,
        "interview_minutes": 900,
        "trial_enabled": True,
        "trial_days": 7,
        "trial_resume_limit": None,
        "trial_interview_minutes": 30,
        "features": [
            "900 interview minutes per month",
            "Role and company specific questions",
            "Six-factor answer evaluation",
            "Detailed performance reports",
        ],
        "sort_order": 20,
    },
    {
        "slug": "career-pro",
        "name": "Career Pro (Bundle)",
        "description": "Resume Builder and Interview Coach together at a better price.",
        "price_inr": "699.00",
        "promo_price_inr": "549.00",
        "products": [PRODUCT_RESUME, PRODUCT_INTERVIEW, PRODUCT_COMBO],
        "resume_limit": 50,
        "interview_minutes": 1200,
        "trial_enabled": True,
        "trial_days": 7,
        "trial_resume_limit": 5,
        "trial_interview_minutes": 60,
        "features": [
            "50 resume generations per month",
            "1200 interview minutes per month",
            "All templates and reports",
            "Priority support",
        ],
        "sort_order": 30,
    },
]


def run() -> None:
    db = SessionLocal()
    try:
        for spec in PLANS:
            plan = db.execute(
                select(SubscriptionPlan).where(SubscriptionPlan.slug == spec["slug"])
            ).scalar_one_or_none()
            if plan is None:
                plan = SubscriptionPlan(slug=spec["slug"], name=spec["name"], validity_days=30)
                db.add(plan)
                db.flush()

            plan.name = spec["name"]
            plan.description = spec["description"]
            plan.price_inr = Decimal(spec["price_inr"])
            plan.promo_price_inr = (
                Decimal(spec["promo_price_inr"]) if spec.get("promo_price_inr") else None
            )
            plan.resume_limit = spec["resume_limit"]
            plan.interview_minutes = spec["interview_minutes"]
            plan.trial_enabled = spec["trial_enabled"]
            plan.trial_days = spec["trial_days"]
            plan.trial_resume_limit = spec["trial_resume_limit"]
            plan.trial_interview_minutes = spec["trial_interview_minutes"]
            plan.features_json = spec["features"]
            plan.sort_order = spec["sort_order"]
            plan.status = "active"

            db.query(PlanProduct).filter(PlanProduct.plan_id == plan.id).delete()
            for code in spec["products"]:
                product = db.execute(
                    select(Product).where(Product.code == code)
                ).scalar_one_or_none()
                if product is None:
                    product = Product(code=code, name=code.replace("_", " ").title())
                    db.add(product)
                    db.flush()
                db.add(PlanProduct(plan_id=plan.id, product_id=product.id))

        db.commit()
        print(f"Seeded {len(PLANS)} plans.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
