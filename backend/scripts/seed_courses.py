"""Seed the existing course catalogue from the TypeScript sources.

Only entries whose price could be read directly from the current code are
imported, so no product is ever sold at a guessed price. The script prints the
slugs that still need a confirmed price before the site switches to DB reads.
"""
from __future__ import annotations

import sys
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402

from app.core.db import SessionLocal  # noqa: E402
from app.models.catalog import COURSE_LIVE, COURSE_RECORDED, Course  # noqa: E402

# Verified against src/app/programs/live/data/programData.ts and
# src/app/recorded/data/recordedData.ts
COURSES = [
    {
        "type": COURSE_LIVE,
        "slug": "microsoft-fabric-data-engineer",
        "title": "Microsoft Fabric Data Engineer Program",
        "short_description": "Learn Microsoft Fabric, Spark, OneLake and Lakehouse architecture.",
        "duration_label": "6 Weeks Enterprise Training",
        "price_inr": "20500.00",
        "discounted_price_inr": "20000.00",
        "thumbnail_path": "/images/cloudimage.webp",
        "syllabus_path": "/pdfs/data-engineer.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/JLfRtvLEyMc7mP68arR9FU",
        "overview": (
            "An enterprise-focused data engineering program covering Microsoft Fabric, "
            "Spark processing, Lakehouse modelling and scalable cloud data architecture."
        ),
        "curriculum_json": [
            {"phase": "Fabric Foundations",
             "topics": ["Fabric architecture", "Workspace & security", "Capacity", "OneLake"]},
            {"phase": "Data Ingestion & Lakehouse",
             "topics": ["Dataflows Gen2", "Pipelines", "Delta tables", "Incremental loading"]},
            {"phase": "Spark & Transformation",
             "topics": ["Notebooks", "Joins", "Window functions", "SCD 1 & 2"]},
            {"phase": "Warehouse & Monitoring",
             "topics": ["Modelling", "SQL endpoint", "Monitoring", "Cost optimisation"]},
            {"phase": "Enterprise Project",
             "topics": ["Bronze-Silver-Gold", "Performance tuning", "End-to-end delivery"]},
        ],
        "internship_json": [
            "Enterprise cloud data project",
            "Real-time pipeline implementation",
            "Internship certification",
        ],
        "career_support_json": [
            "Azure/Fabric interview preparation",
            "Mock technical sessions",
            "Resume and LinkedIn optimisation",
            "Placement assistance",
        ],
        "outcomes_json": [
            "Data Engineer",
            "Azure Data Engineer",
            "Cloud Data Engineer",
            "BI Data Engineer",
        ],
    },
    {
        "type": COURSE_RECORDED,
        "slug": "microsoft-fabric",
        "title": "Microsoft Fabric Data Engineering",
        "short_description": "End-to-end data engineering with Microsoft Fabric and Lakehouse.",
        "duration_label": "4 Hours",
        "level": "Intermediate",
        "price_inr": "11000.00",
        "discounted_price_inr": "8000.00",
        "thumbnail_path": "/recorded_images/microsoft-fabric.webp",
        "whatsapp_link": "https://chat.whatsapp.com/Gp5U2hCRD8H4oQKIyRMkEZ",
        "curriculum_json": [
            "Introduction to Microsoft Fabric",
            "Lakehouse Architecture",
            "Data Pipelines & ETL",
            "Real-world Project",
        ],
        "videos": [
            {
                "title": "Introduction to Microsoft Fabric",
                "vdocipher_video_id": "8da306b88e1345f8997f8ca06725f832",
            }
        ],
    },
    {
        "type": COURSE_RECORDED,
        "slug": "powerbi",
        "title": "Power BI Dashboard Mastery",
        "short_description": "Build professional dashboards and learn DAX with real datasets.",
        "duration_label": "5+ Hours",
        "level": "Beginner to Intermediate",
        "price_inr": "9999.00",
        "discounted_price_inr": "7000.00",
        "thumbnail_path": "/recorded_images/power-bi.webp",
        "whatsapp_link": "https://chat.whatsapp.com/COOep5ckZQ3CclyEFHSBI5",
        "curriculum_json": [
            "Power BI Basics",
            "Data Modelling",
            "DAX Functions",
            "Dashboard Project",
        ],
    },
    {
        "type": COURSE_RECORDED,
        "slug": "sql",
        "title": "SQL for Data Analysis",
        "short_description": "Master SQL from basics to advanced analytics queries.",
        "duration_label": "4+ Hours",
        "level": "Beginner",
        "price_inr": "6999.00",
        "discounted_price_inr": "5999.00",
        "thumbnail_path": "/recorded_images/data-analyst.webp",
        "whatsapp_link": "https://chat.whatsapp.com/B8WCwuvthSM2E39zqlq6GL",
        "curriculum_json": [
            "SQL Basics",
            "Joins & Filtering",
            "Advanced Queries",
            "Real-world Use Cases",
        ],
    },
]

PENDING = [
    "live: data-analyst, data-science, ai-ml, aws-data-engineer, databricks, "
    "snowflake-data-engineer (price needs confirming before import)",
    "workshops: ai-ml, data-science, microsoft-fabric, data-analyst, python-programming "
    "(free or in-person; needs the zero-price checkout decision)",
]


def run() -> None:
    from app.models.catalog import CourseVideo

    db = SessionLocal()
    try:
        created, updated = 0, 0
        for spec in COURSES:
            data = dict(spec)
            videos = data.pop("videos", [])
            course = db.execute(
                select(Course).where(Course.slug == data["slug"], Course.type == data["type"])
            ).scalar_one_or_none()
            if course is None:
                course = Course(**data, status="published", enrollment_open=True)
                db.add(course)
                created += 1
            else:
                for key, value in data.items():
                    setattr(course, key, value)
                updated += 1
            db.flush()

            if videos:
                existing = {
                    video.vdocipher_video_id
                    for video in db.execute(
                        select(CourseVideo).where(CourseVideo.course_id == course.id)
                    ).scalars().all()
                }
                for index, video in enumerate(videos):
                    if video["vdocipher_video_id"] in existing:
                        continue
                    db.add(
                        CourseVideo(
                            course_id=course.id,
                            title=video["title"],
                            vdocipher_video_id=video["vdocipher_video_id"],
                            sort_order=index,
                        )
                    )
        db.commit()
        print(f"Courses seeded: {created} created, {updated} updated.")
        print("\nStill to import (price confirmation required):")
        for line in PENDING:
            print("  -", line)
    finally:
        db.close()


if __name__ == "__main__":
    run()