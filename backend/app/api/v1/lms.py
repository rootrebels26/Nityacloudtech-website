"""Batch-scoped LMS endpoints: instructor overview, batch roster, assignments, submissions, attendance, notifications, certificates & student orders."""
from __future__ import annotations

import re
import secrets
import uuid
from datetime import datetime
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db, utcnow
from app.core.deps import (
    get_current_user,
    is_platform_admin,
    require_admin,
    require_course_manager,
)
from app.core.errors import Forbidden, NotFound, ValidationError
from app.models.catalog import Course, CourseBatch, CourseMaterial
from app.models.commerce import Enrollment, Order, Payment
from app.models.content import Announcement, AnnouncementDismissal
from app.models.identity import ROLE_INSTRUCTOR, ROLE_USER, User
from app.models.lms import (
    ATTENDANCE_STATUSES,
    Assignment,
    AssignmentSubmission,
    AttendanceRecord,
    CourseCertificate,
    StudentNotification,
)
from app.models.room import CourseClass, CourseMessage
from app.services import batch_access, chat_service
from app.services.course_resources import normalize_url

router = APIRouter(prefix="/lms", tags=["LMS"])


class BatchCreateRequest(BaseModel):
    course_id: int = Field(ge=1)
    name: str = Field(min_length=2, max_length=120)
    instructor_user_id: Optional[int] = Field(default=None, ge=1)
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    seats_total: Optional[int] = Field(default=None, ge=1)
    status: str = Field(default="open", pattern="^(open|full|closed|completed)$")


class BatchAssignInstructorRequest(BaseModel):
    instructor_user_id: Optional[int] = Field(default=None, ge=1)


class AssignmentCreateRequest(BaseModel):
    course_id: int = Field(ge=1)
    batch_id: Optional[int] = Field(default=None, ge=1)
    title: str = Field(min_length=2, max_length=200)
    description: Optional[str] = Field(default=None, max_length=6000)
    due_at: Optional[datetime] = None
    max_score: int = Field(default=100, ge=1, le=1000)
    attachment_url: Optional[str] = Field(default=None, max_length=512)
    notify_students: bool = True


class SubmissionCreateRequest(BaseModel):
    submission_text: Optional[str] = Field(default=None, max_length=12000)
    submission_url: Optional[str] = Field(default=None, max_length=512)


class SubmissionGradeRequest(BaseModel):
    score: Optional[int] = Field(default=None, ge=0, le=1000)
    feedback: Optional[str] = Field(default=None, max_length=4000)
    status: str = Field(default="graded", pattern="^(reviewed|graded|returned)$")


class AttendanceEntry(BaseModel):
    student_user_id: int = Field(ge=1)
    status: str = Field(default="present")
    notes: Optional[str] = Field(default=None, max_length=255)


class AttendanceBulkRequest(BaseModel):
    course_id: int = Field(ge=1)
    batch_id: Optional[int] = Field(default=None, ge=1)
    class_id: Optional[int] = Field(default=None, ge=1)
    session_date: Optional[datetime] = None
    records: List[AttendanceEntry] = Field(min_length=1, max_length=200)


class BatchAnnouncementRequest(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    body: str = Field(min_length=2, max_length=3000)
    pin_in_chat: bool = True


class CertificateIssueRequest(BaseModel):
    user_id: int = Field(ge=1)
    course_id: int = Field(ge=1)
    batch_id: Optional[int] = Field(default=None, ge=1)
    notes: Optional[str] = Field(default=None, max_length=255)


def _batch_payload(db: Session, b: CourseBatch, course: Optional[Course]) -> dict:
    inst = db.get(User, b.instructor_user_id) if b.instructor_user_id else None
    enrolled_count = db.execute(
        select(func.count(Enrollment.id)).where(
            Enrollment.course_id == b.course_id,
            Enrollment.batch_id == b.id,
            Enrollment.status == "active",
        )
    ).scalar_one()
    room = db.execute(
        select(CourseBatch).where(CourseBatch.id == b.id)
    ).scalar_one_or_none()
    _ = room
    return {
        "id": b.id,
        "course_id": b.course_id,
        "course_slug": course.slug if course else None,
        "course_title": course.title if course else None,
        "name": b.name,
        "instructor_user_id": b.instructor_user_id,
        "instructor_name": inst.full_name if inst else (course.instructor_name if course else None),
        "start_date": b.start_date.isoformat() if b.start_date else None,
        "end_date": b.end_date.isoformat() if b.end_date else None,
        "seats_total": b.seats_total,
        "seats_available": b.seats_available,
        "status": b.status,
        "enrolled_students": int(enrolled_count or 0),
    }


def _active_batch_student_ids(
    db: Session, course_id: int, batch_id: Optional[int]
) -> list[int]:
    now = utcnow()
    q = select(Enrollment.user_id).where(
        Enrollment.course_id == course_id,
        Enrollment.status == "active",
        (Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now),
    )
    if batch_id is not None:
        q = q.where(Enrollment.batch_id == batch_id)
    return list(set(db.execute(q).scalars().all()))


@router.get("/instructor/overview")
def instructor_overview(
    user: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    if is_platform_admin(user):
        courses = db.execute(select(Course).where(Course.status != "archived")).scalars().all()
        batches = db.execute(select(CourseBatch)).scalars().all()
        students_count = db.execute(
            select(func.count(func.distinct(Enrollment.user_id))).where(Enrollment.status == "active")
        ).scalar_one()
        assignments_count = db.execute(select(func.count(Assignment.id))).scalar_one()
        pending_submissions = db.execute(
            select(func.count(AssignmentSubmission.id)).where(
                AssignmentSubmission.status == "submitted"
            )
        ).scalar_one()
    else:
        cids = batch_access.instructor_course_ids(db, user.id)
        bids = batch_access.instructor_batch_ids(db, user.id)
        courses = (
            db.execute(select(Course).where(Course.id.in_(cids))).scalars().all() if cids else []
        )
        batches = (
            db.execute(select(CourseBatch).where(CourseBatch.id.in_(bids))).scalars().all()
            if bids
            else []
        )
        if bids or cids:
            cond = (
                Enrollment.batch_id.in_(bids)
                if bids and not cids
                else or_(
                    Enrollment.batch_id.in_(bids) if bids else False,
                    Enrollment.course_id.in_(cids) if cids else False,
                )
            )
            students_count = db.execute(
                select(func.count(func.distinct(Enrollment.user_id))).where(
                    Enrollment.status == "active", cond
                )
            ).scalar_one()
            assignments_count = db.execute(
                select(func.count(Assignment.id)).where(
                    or_(
                        Assignment.batch_id.in_(bids) if bids else False,
                        (Assignment.course_id.in_(cids) & Assignment.batch_id.is_(None)) if cids else False,
                    )
                )
            ).scalar_one()
            pending_submissions = db.execute(
                select(func.count(AssignmentSubmission.id))
                .join(Assignment, Assignment.id == AssignmentSubmission.assignment_id)
                .where(
                    AssignmentSubmission.status == "submitted",
                    or_(
                        Assignment.batch_id.in_(bids) if bids else False,
                        (Assignment.course_id.in_(cids) & Assignment.batch_id.is_(None)) if cids else False,
                    ),
                )
            ).scalar_one()
        else:
            students_count = 0
            assignments_count = 0
            pending_submissions = 0

    course_map = {c.id: c for c in courses}
    course_ids = [c.id for c in courses]
    students_by_course: dict[int, list[dict]] = {cid: [] for cid in course_ids}
    if course_ids:
        enr_rows = db.execute(
            select(Enrollment.course_id, User.id, User.full_name, User.email)
            .join(User, User.id == Enrollment.user_id)
            .where(
                Enrollment.course_id.in_(course_ids),
                Enrollment.status == "active",
                User.deleted_at.is_(None),
            )
            .order_by(User.full_name, User.id)
        ).all()
        seen_by_course: dict[int, set[int]] = {cid: set() for cid in course_ids}
        for cid, uid, full_name, email in enr_rows:
            if uid in seen_by_course[cid]:
                continue
            seen_by_course[cid].add(uid)
            students_by_course[cid].append(
                {"id": uid, "full_name": full_name, "email": email}
            )

    return {
        "role": user.role_code,
        "courses_count": len(courses),
        "batches_count": len(batches),
        "students_count": int(students_count or 0),
        "assignments_count": int(assignments_count or 0),
        "pending_submissions": int(pending_submissions or 0),
        "courses": [
            {
                "id": c.id,
                "slug": c.slug,
                "title": c.title,
                "logo_key": c.logo_key,
                "status": c.status,
                "enrolled_students": len(students_by_course.get(c.id, [])),
                "students": students_by_course.get(c.id, []),
            }
            for c in courses
        ],
        "batches": [_batch_payload(db, b, course_map.get(b.course_id) or db.get(Course, b.course_id)) for b in batches],
    }


@router.get("/batches")
def list_batches(
    course_id: Optional[int] = Query(default=None, ge=1),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if is_platform_admin(user):
        stmt = select(CourseBatch).order_by(CourseBatch.course_id, CourseBatch.id)
        if course_id:
            stmt = stmt.where(CourseBatch.course_id == course_id)
        batches = db.execute(stmt).scalars().all()
    elif user.role_code == ROLE_INSTRUCTOR:
        bids = batch_access.instructor_batch_ids(db, user.id)
        if not bids:
            return {"items": []}
        stmt = select(CourseBatch).where(CourseBatch.id.in_(bids))
        if course_id:
            stmt = stmt.where(CourseBatch.course_id == course_id)
        batches = db.execute(stmt).scalars().all()
    else:
        enrollments = batch_access.active_student_enrollments(db, user.id, course_id=course_id)
        bids = [e.batch_id for e in enrollments if e.batch_id]
        if not bids:
            return {"items": []}
        batches = db.execute(select(CourseBatch).where(CourseBatch.id.in_(bids))).scalars().all()

    cids = {b.course_id for b in batches}
    courses = (
        {c.id: c for c in db.execute(select(Course).where(Course.id.in_(cids))).scalars().all()}
        if cids
        else {}
    )
    return {"items": [_batch_payload(db, b, courses.get(b.course_id)) for b in batches]}


@router.post("/batches", status_code=201)
def create_batch(
    payload: BatchCreateRequest,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    course = db.get(Course, payload.course_id)
    if course is None:
        raise NotFound("Course not found.")
    if payload.instructor_user_id is not None:
        inst = db.get(User, payload.instructor_user_id)
        if inst is None or inst.deleted_at is not None:
            raise NotFound("Instructor account not found.")
    batch = CourseBatch(
        course_id=course.id,
        instructor_user_id=payload.instructor_user_id,
        name=payload.name.strip(),
        start_date=payload.start_date.date() if payload.start_date else None,
        end_date=payload.end_date.date() if payload.end_date else None,
        seats_total=payload.seats_total,
        seats_available=payload.seats_total,
        status=payload.status,
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)
    batch_access.ensure_chat_room(db, course, batch)
    return {"batch": _batch_payload(db, batch, course)}


@router.patch("/batches/{batch_id}/assign-instructor")
def assign_batch_instructor(
    batch_id: int,
    payload: BatchAssignInstructorRequest,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    batch = db.get(CourseBatch, batch_id)
    if batch is None:
        raise NotFound("Batch not found.")
    if payload.instructor_user_id is not None:
        inst = db.get(User, payload.instructor_user_id)
        if inst is None or inst.deleted_at is not None:
            raise NotFound("Instructor user not found.")
    batch.instructor_user_id = payload.instructor_user_id
    db.commit()
    db.refresh(batch)
    course = db.get(Course, batch.course_id)
    return {"batch": _batch_payload(db, batch, course)}


@router.get("/batches/{batch_id}/students")
def list_batch_students(
    batch_id: int,
    user: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    batch = db.get(CourseBatch, batch_id)
    if batch is None:
        raise NotFound("Batch not found.")
    course = db.get(Course, batch.course_id)
    if course is None or not batch_access.can_manage_batch(db, user, course, batch):
        raise Forbidden("You do not have permission to view this batch's students.")

    enrs = db.execute(
        select(Enrollment).where(
            Enrollment.batch_id == batch.id,
            Enrollment.status == "active",
        )
    ).scalars().all()
    uids = [e.user_id for e in enrs if e.user_id]
    users = (
        {u.id: u for u in db.execute(select(User).where(User.id.in_(uids))).scalars().all()}
        if uids
        else {}
    )
    return {
        "batch_id": batch.id,
        "items": [
            {
                "enrollment_id": e.id,
                "user_id": e.user_id,
                "full_name": users[e.user_id].full_name if e.user_id in users else "Learner",
                "email": users[e.user_id].email if e.user_id in users else None,
                "enrolled_at": e.enrolled_at.isoformat() + "Z",
            }
            for e in enrs
            if e.user_id in users
        ],
    }


@router.post("/batches/{batch_id}/announce", status_code=201)
def send_batch_announcement(
    batch_id: int,
    payload: BatchAnnouncementRequest,
    user: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    batch = db.get(CourseBatch, batch_id)
    if batch is None:
        raise NotFound("Batch not found.")
    course = db.get(Course, batch.course_id)
    if course is None or not batch_access.can_manage_batch(db, user, course, batch):
        raise Forbidden("You cannot announce to another instructor's batch.")

    room = batch_access.ensure_chat_room(db, course, batch)
    msg = chat_service.create_room_message(
        db,
        user,
        room,
        body=f"[{payload.title.strip()}] {payload.body.strip()}",
        is_pinned=payload.pin_in_chat,
        message_type="announcement",
    )
    student_ids = _active_batch_student_ids(db, course.id, batch.id)
    for sid in student_ids:
        db.add(
            StudentNotification(
                user_id=sid,
                kind="announcement",
                title=f"{batch.name}: {payload.title.strip()}"[:160],
                body=payload.body.strip()[:2000],
                link_url=f"/dashboard/courses/{course.slug}",
            )
        )
    db.commit()
    return {"message": msg, "notified_students": len(student_ids)}


@router.get("/assignments")
def list_assignments(
    course_id: Optional[int] = Query(default=None, ge=1),
    batch_id: Optional[int] = Query(default=None, ge=1),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(Assignment).order_by(desc(Assignment.created_at))
    if course_id:
        stmt = stmt.where(Assignment.course_id == course_id)
    if batch_id:
        stmt = stmt.where(Assignment.batch_id == batch_id)

    if is_platform_admin(user):
        rows = db.execute(stmt).scalars().all()
    elif user.role_code == ROLE_INSTRUCTOR:
        bids = batch_access.instructor_batch_ids(db, user.id)
        owned_cids = set(
            db.execute(select(Course.id).where(Course.instructor_user_id == user.id))
            .scalars()
            .all()
        )
        if not bids and not owned_cids:
            return {"items": []}
        rows = db.execute(
            stmt.where(
                or_(
                    Assignment.batch_id.in_(bids) if bids else False,
                    (Assignment.course_id.in_(owned_cids) & Assignment.batch_id.is_(None))
                    if owned_cids
                    else False,
                )
            )
        ).scalars().all()
    else:
        enrollments = batch_access.active_student_enrollments(db, user.id, course_id=course_id)
        if not enrollments:
            return {"items": []}
        allowed = []
        for e in enrollments:
            if e.batch_id:
                allowed.append(
                    (Assignment.course_id == e.course_id)
                    & ((Assignment.batch_id == e.batch_id) | (Assignment.batch_id.is_(None)))
                )
            else:
                allowed.append(
                    (Assignment.course_id == e.course_id) & (Assignment.batch_id.is_(None))
                )
        rows = db.execute(stmt.where(Assignment.is_published.is_(True), or_(*allowed))).scalars().all()

    sub_map: dict[int, AssignmentSubmission] = {}
    if user.role_code == ROLE_USER and rows:
        subs = db.execute(
            select(AssignmentSubmission).where(
                AssignmentSubmission.student_user_id == user.id,
                AssignmentSubmission.assignment_id.in_([a.id for a in rows]),
            )
        ).scalars().all()
        sub_map = {s.assignment_id: s for s in subs}

    cids = {a.course_id for a in rows}
    courses = (
        {c.id: c.title for c in db.execute(select(Course).where(Course.id.in_(cids))).scalars().all()}
        if cids
        else {}
    )
    return {
        "items": [
            {
                "id": a.id,
                "course_id": a.course_id,
                "course_title": courses.get(a.course_id),
                "batch_id": a.batch_id,
                "title": a.title,
                "description": a.description,
                "due_at": a.due_at.isoformat() + "Z" if a.due_at else None,
                "max_score": a.max_score,
                "attachment_url": a.attachment_url,
                "created_at": a.created_at.isoformat() + "Z",
                "my_submission": {
                    "id": sub_map[a.id].id,
                    "status": sub_map[a.id].status,
                    "score": sub_map[a.id].score,
                    "feedback": sub_map[a.id].feedback,
                    "submitted_at": sub_map[a.id].submitted_at.isoformat() + "Z",
                }
                if a.id in sub_map
                else None,
            }
            for a in rows
        ]
    }


@router.post("/assignments", status_code=201)
def create_assignment(
    payload: AssignmentCreateRequest,
    user: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    course = db.get(Course, payload.course_id)
    if course is None:
        raise NotFound("Course not found.")
    batch = db.get(CourseBatch, payload.batch_id) if payload.batch_id else None
    if payload.batch_id and (batch is None or batch.course_id != course.id):
        raise NotFound("Batch does not belong to this course.")
    if not batch_access.can_manage_batch(db, user, course, batch):
        raise Forbidden("You do not manage this course/batch.")

    clean_url = normalize_url(payload.attachment_url, "link") if payload.attachment_url else None
    item = Assignment(
        course_id=course.id,
        batch_id=batch.id if batch else None,
        instructor_user_id=user.id,
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
        due_at=payload.due_at,
        max_score=payload.max_score,
        attachment_url=clean_url,
    )
    db.add(item)
    db.flush()

    if payload.notify_students:
        for sid in _active_batch_student_ids(db, course.id, batch.id if batch else None):
            db.add(
                StudentNotification(
                    user_id=sid,
                    kind="assignment",
                    title=f"New assignment: {item.title}"[:160],
                    body=f"{course.title}" + (f" ({batch.name})" if batch else ""),
                    link_url="/dashboard/assignments",
                )
            )
    db.commit()
    db.refresh(item)
    return {"id": item.id, "title": item.title, "batch_id": item.batch_id}


@router.post("/assignments/{assignment_id}/submit", status_code=201)
def submit_assignment(
    assignment_id: int,
    payload: SubmissionCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    item = db.get(Assignment, assignment_id)
    if item is None:
        raise NotFound("Assignment not found.")

    enrollments = batch_access.active_student_enrollments(db, user.id, course_id=item.course_id)
    matching = next(
        (
            e
            for e in enrollments
            if item.batch_id is None or e.batch_id == item.batch_id
        ),
        None,
    )
    if matching is None and not is_platform_admin(user):
        raise Forbidden("You are not enrolled in the batch for this assignment.")

    text = (payload.submission_text or "").strip()
    url = normalize_url(payload.submission_url, "link") if payload.submission_url else None
    if not text and not url:
        raise ValidationError("Provide submission notes or a valid HTTPS link.")

    existing = db.execute(
        select(AssignmentSubmission).where(
            AssignmentSubmission.assignment_id == item.id,
            AssignmentSubmission.student_user_id == user.id,
        )
    ).scalar_one_or_none()
    if existing is None:
        existing = AssignmentSubmission(
            assignment_id=item.id,
            student_user_id=user.id,
            batch_id=item.batch_id,
            submission_text=text or None,
            submission_url=url,
            status="submitted",
        )
        db.add(existing)
    else:
        existing.submission_text = text or existing.submission_text
        existing.submission_url = url or existing.submission_url
        existing.status = "submitted"
        existing.submitted_at = utcnow()
    db.commit()
    db.refresh(existing)
    return {"id": existing.id, "status": existing.status, "submitted_at": existing.submitted_at.isoformat() + "Z"}


@router.get("/assignments/{assignment_id}/submissions")
def list_assignment_submissions(
    assignment_id: int,
    user: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    item = db.get(Assignment, assignment_id)
    if item is None:
        raise NotFound("Assignment not found.")
    course = db.get(Course, item.course_id)
    batch = db.get(CourseBatch, item.batch_id) if item.batch_id else None
    if course is None or not batch_access.can_manage_batch(db, user, course, batch):
        raise Forbidden("You do not have permission to view these submissions.")

    rows = db.execute(
        select(AssignmentSubmission).where(AssignmentSubmission.assignment_id == item.id)
    ).scalars().all()
    uids = [r.student_user_id for r in rows]
    users = (
        {u.id: u for u in db.execute(select(User).where(User.id.in_(uids))).scalars().all()}
        if uids
        else {}
    )
    return {
        "items": [
            {
                "id": r.id,
                "student_user_id": r.student_user_id,
                "student_name": users[r.student_user_id].full_name if r.student_user_id in users else "Learner",
                "student_email": users[r.student_user_id].email if r.student_user_id in users else None,
                "submission_text": r.submission_text,
                "submission_url": r.submission_url,
                "status": r.status,
                "score": r.score,
                "feedback": r.feedback,
                "submitted_at": r.submitted_at.isoformat() + "Z",
                "graded_at": r.graded_at.isoformat() + "Z" if r.graded_at else None,
            }
            for r in rows
        ]
    }


@router.patch("/submissions/{submission_id}/grade")
def grade_submission(
    submission_id: int,
    payload: SubmissionGradeRequest,
    user: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    sub = db.get(AssignmentSubmission, submission_id)
    if sub is None:
        raise NotFound("Submission not found.")
    item = db.get(Assignment, sub.assignment_id)
    if item is None:
        raise NotFound("Assignment not found.")
    course = db.get(Course, item.course_id)
    batch = db.get(CourseBatch, item.batch_id) if item.batch_id else None
    if course is None or not batch_access.can_manage_batch(db, user, course, batch):
        raise Forbidden("You cannot grade submissions for another batch.")

    sub.score = payload.score
    sub.feedback = payload.feedback.strip() if payload.feedback else None
    sub.status = payload.status
    sub.graded_by_user_id = user.id
    sub.graded_at = utcnow()
    db.add(
        StudentNotification(
            user_id=sub.student_user_id,
            kind="assignment",
            title=f"Assignment reviewed: {item.title}"[:160],
            body=f"Status: {sub.status}" + (f" · Score: {sub.score}/{item.max_score}" if sub.score is not None else ""),
            link_url="/dashboard/assignments",
        )
    )
    db.commit()
    return {"id": sub.id, "status": sub.status, "score": sub.score}


@router.post("/attendance", status_code=201)
def mark_attendance(
    payload: AttendanceBulkRequest,
    user: User = Depends(require_course_manager),
    db: Session = Depends(get_db),
) -> dict:
    course = db.get(Course, payload.course_id)
    if course is None:
        raise NotFound("Course not found.")
    batch = db.get(CourseBatch, payload.batch_id) if payload.batch_id else None
    if payload.batch_id and (batch is None or batch.course_id != course.id):
        raise NotFound("Batch not found for course.")
    if not batch_access.can_manage_batch(db, user, course, batch):
        raise Forbidden("You cannot mark attendance for another batch.")

    session_dt = payload.session_date or utcnow()
    saved = 0
    for entry in payload.records:
        if entry.status not in ATTENDANCE_STATUSES:
            raise ValidationError(f"Invalid attendance status: {entry.status}")
        rec = AttendanceRecord(
            course_id=course.id,
            batch_id=batch.id if batch else None,
            class_id=payload.class_id,
            student_user_id=entry.student_user_id,
            marked_by_user_id=user.id,
            session_date=session_dt,
            status=entry.status,
            notes=entry.notes[:255] if entry.notes else None,
        )
        db.add(rec)
        saved += 1
    db.commit()
    return {"saved": saved}


@router.get("/attendance")
def list_attendance(
    course_id: Optional[int] = Query(default=None, ge=1),
    batch_id: Optional[int] = Query(default=None, ge=1),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(AttendanceRecord).order_by(desc(AttendanceRecord.session_date))
    if course_id:
        stmt = stmt.where(AttendanceRecord.course_id == course_id)
    if batch_id:
        stmt = stmt.where(AttendanceRecord.batch_id == batch_id)

    if is_platform_admin(user):
        rows = db.execute(stmt.limit(200)).scalars().all()
    elif user.role_code == ROLE_INSTRUCTOR:
        bids = batch_access.instructor_batch_ids(db, user.id)
        if not bids:
            return {"items": [], "summary": {"total": 0, "present": 0, "rate": 0}}
        rows = db.execute(stmt.where(AttendanceRecord.batch_id.in_(bids)).limit(200)).scalars().all()
    else:
        rows = db.execute(stmt.where(AttendanceRecord.student_user_id == user.id).limit(200)).scalars().all()

    total = len(rows)
    present_count = sum(1 for r in rows if r.status in ("present", "late"))
    return {
        "summary": {
            "total": total,
            "present": present_count,
            "rate": round((present_count / total) * 100) if total else 100,
        },
        "items": [
            {
                "id": r.id,
                "course_id": r.course_id,
                "batch_id": r.batch_id,
                "class_id": r.class_id,
                "student_user_id": r.student_user_id,
                "session_date": r.session_date.isoformat() + "Z",
                "status": r.status,
                "notes": r.notes,
            }
            for r in rows
        ],
    }


@router.get("/me/notifications")
def my_notifications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.execute(
        select(StudentNotification)
        .where(StudentNotification.user_id == user.id)
        .order_by(desc(StudentNotification.created_at))
        .limit(60)
    ).scalars().all()
    unread = sum(1 for n in rows if not n.is_read)
    return {
        "unread": unread,
        "items": [
            {
                "id": n.id,
                "kind": n.kind,
                "title": n.title,
                "body": n.body,
                "link_url": n.link_url,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat() + "Z",
            }
            for n in rows
        ],
    }


@router.post("/me/notifications/read-all")
def mark_all_notifications_read(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.execute(
        select(StudentNotification).where(
            StudentNotification.user_id == user.id,
            StudentNotification.is_read.is_(False),
        )
    ).scalars().all()
    for n in rows:
        n.is_read = True
    db.commit()
    return {"updated": len(rows)}


@router.get("/me/certificates")
def my_certificates(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.execute(
        select(CourseCertificate)
        .where(CourseCertificate.user_id == user.id)
        .order_by(desc(CourseCertificate.issued_at))
    ).scalars().all()
    cids = {c.course_id for c in rows}
    courses = (
        {c.id: c for c in db.execute(select(Course).where(Course.id.in_(cids))).scalars().all()}
        if cids
        else {}
    )
    return {
        "items": [
            {
                "id": c.id,
                "course_id": c.course_id,
                "course_title": courses[c.course_id].title if c.course_id in courses else "Course",
                "course_slug": courses[c.course_id].slug if c.course_id in courses else None,
                "certificate_code": c.certificate_code,
                "notes": c.notes,
                "has_file": bool(c.file_path),
                "download_url": (
                    f"/api/user/proxy/lms/certificates/{c.id}/download"
                    if c.file_path
                    else None
                ),
                "issued_at": c.issued_at.isoformat() + "Z",
            }
            for c in rows
        ]
    }


@router.get("/admin/users/{user_id}/certificates")
def admin_list_student_certificates(
    user_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    student = db.get(User, user_id)
    if student is None:
        raise NotFound("Student not found.")
    rows = db.execute(
        select(CourseCertificate)
        .where(CourseCertificate.user_id == user_id)
        .order_by(desc(CourseCertificate.issued_at))
    ).scalars().all()
    cids = {c.course_id for c in rows}
    courses = (
        {c.id: c for c in db.execute(select(Course).where(Course.id.in_(cids))).scalars().all()}
        if cids
        else {}
    )
    return {
        "items": [
            {
                "id": c.id,
                "course_id": c.course_id,
                "course_title": courses[c.course_id].title if c.course_id in courses else "Course",
                "certificate_code": c.certificate_code,
                "notes": c.notes,
                "has_file": bool(c.file_path),
                "download_url": (
                    f"/api/user/proxy/lms/certificates/{c.id}/download"
                    if c.file_path
                    else None
                ),
                "issued_at": c.issued_at.isoformat() + "Z",
            }
            for c in rows
        ]
    }


@router.post("/certificates/upload", status_code=201)
def upload_certificate_pdf(
    user_id: int = Form(..., ge=1),
    course_id: int = Form(..., ge=1),
    notes: Optional[str] = Form(default=None, max_length=255),
    file: UploadFile = File(...),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    course = db.get(Course, course_id)
    student = db.get(User, user_id)
    if course is None or student is None:
        raise NotFound("Course or student not found.")
    if student.role_code != ROLE_USER:
        raise ValidationError("Certificates can only be issued to student accounts.")

    filename = (file.filename or "certificate.pdf").strip()
    if not filename.lower().endswith(".pdf"):
        raise ValidationError("Only PDF certificate files are allowed.")

    content = file.file.read()
    if not content:
        raise ValidationError("The uploaded file is empty.")
    if len(content) > 10 * 1024 * 1024:
        raise ValidationError("Certificate PDF exceeds the 10 MB limit.")
    if not content[:5].startswith(b"%PDF"):
        raise ValidationError("Invalid PDF file.")

    root = Path(settings.UPLOAD_DIR).resolve()
    cert_dir = root / "certificates"
    cert_dir.mkdir(parents=True, exist_ok=True)
    safe_stem = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(filename).stem)[:50] or "certificate"
    stored_name = f"{uuid.uuid4().hex}_{safe_stem}.pdf"
    (cert_dir / stored_name).write_bytes(content)
    rel_path = f"certificates/{stored_name}"

    existing = db.execute(
        select(CourseCertificate).where(
            CourseCertificate.user_id == student.id,
            CourseCertificate.course_id == course.id,
        )
    ).scalar_one_or_none()
    if existing:
        if existing.file_path:
            old_path = (root / existing.file_path).resolve()
            if root in old_path.parents and old_path.exists():
                old_path.unlink(missing_ok=True)
        existing.file_path = rel_path
        if notes is not None:
            existing.notes = notes.strip() or None
        existing.issued_by_user_id = admin.id
        existing.issued_at = utcnow()
        cert = existing
    else:
        cert = CourseCertificate(
            user_id=student.id,
            course_id=course.id,
            certificate_code=f"NCT-{course.id}-{secrets.token_hex(4).upper()}",
            issued_by_user_id=admin.id,
            notes=(notes or "").strip() or None,
            file_path=rel_path,
        )
        db.add(cert)

    db.add(
        StudentNotification(
            user_id=student.id,
            kind="system",
            title=f"Certificate uploaded for {course.title}"[:160],
            body=f"Certificate code: {cert.certificate_code}",
            link_url="/dashboard/certificates",
        )
    )
    db.commit()
    db.refresh(cert)
    return {
        "id": cert.id,
        "course_id": cert.course_id,
        "course_title": course.title,
        "certificate_code": cert.certificate_code,
        "notes": cert.notes,
        "has_file": True,
        "download_url": f"/api/user/proxy/lms/certificates/{cert.id}/download",
        "issued_at": cert.issued_at.isoformat() + "Z",
    }


@router.get("/certificates/{cert_id}/download")
def download_certificate_pdf(
    cert_id: int,
    inline: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cert = db.get(CourseCertificate, cert_id)
    if cert is None or not cert.file_path:
        raise NotFound("Certificate PDF not found.")
    if cert.user_id != user.id and not is_platform_admin(user):
        raise Forbidden("You do not have access to this certificate.")
    root = Path(settings.UPLOAD_DIR).resolve()
    path = (root / cert.file_path).resolve()
    if root not in path.parents or not path.exists():
        raise NotFound("The certificate file is no longer available.")
    disposition = "inline" if inline else "attachment"
    return FileResponse(
        path,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'{disposition}; filename="{cert.certificate_code}.pdf"'
        },
    )


@router.delete("/certificates/{cert_id}")
def delete_certificate(
    cert_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    cert = db.get(CourseCertificate, cert_id)
    if cert is None:
        raise NotFound("Certificate not found.")
    if cert.file_path:
        root = Path(settings.UPLOAD_DIR).resolve()
        path = (root / cert.file_path).resolve()
        if root in path.parents and path.exists():
            path.unlink(missing_ok=True)
    db.delete(cert)
    db.commit()
    return {"success": True, "id": cert_id}


@router.post("/certificates", status_code=201)
def issue_certificate(
    payload: CertificateIssueRequest,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    course = db.get(Course, payload.course_id)
    student = db.get(User, payload.user_id)
    if course is None or student is None:
        raise NotFound("Course or student not found.")
    if student.role_code != ROLE_USER:
        raise ValidationError("Certificates can only be issued to student accounts.")
    existing = db.execute(
        select(CourseCertificate).where(
            CourseCertificate.user_id == student.id,
            CourseCertificate.course_id == course.id,
        )
    ).scalar_one_or_none()
    if existing:
        return {"id": existing.id, "certificate_code": existing.certificate_code}
    cert = CourseCertificate(
        user_id=student.id,
        course_id=course.id,
        batch_id=payload.batch_id,
        certificate_code=f"NCT-{course.id}-{secrets.token_hex(4).upper()}",
        issued_by_user_id=user.id,
        notes=payload.notes,
    )
    db.add(cert)
    db.add(
        StudentNotification(
            user_id=student.id,
            kind="system",
            title=f"Certificate issued for {course.title}"[:160],
            body=f"Certificate code: {cert.certificate_code}",
            link_url="/dashboard/certificates",
        )
    )
    db.commit()
    db.refresh(cert)
    return {"id": cert.id, "certificate_code": cert.certificate_code}


@router.get("/me/orders")
def my_orders(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    orders = db.execute(
        select(Order).where(Order.user_id == user.id).order_by(desc(Order.created_at)).limit(50)
    ).scalars().all()
    order_ids = [o.id for o in orders]
    payments = (
        db.execute(select(Payment).where(Payment.order_id.in_(order_ids))).scalars().all()
        if order_ids
        else []
    )
    pay_map: dict[int, Payment] = {}
    for p in payments:
        pay_map[p.order_id] = p

    return {
        "items": [
            {
                "id": o.id,
                "order_ref": o.order_ref,
                "status": o.status,
                "total_inr": float(o.total_inr),
                "source": o.source,
                "notes": o.notes,
                "created_at": o.created_at.isoformat() + "Z",
                "paid_at": o.paid_at.isoformat() + "Z" if o.paid_at else None,
                "payment_ref": pay_map[o.id].razorpay_payment_id if o.id in pay_map else None,
            }
            for o in orders
        ]
    }


@router.get("/me/announcements")
def my_targeted_announcements(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Published, active, non-expired announcements targeted to the caller."""
    now = utcnow()
    rows = db.execute(
        select(Announcement)
        .where(
            Announcement.is_active.is_(True),
            Announcement.is_published.is_(True),
            (Announcement.starts_at.is_(None)) | (Announcement.starts_at <= now),
            (Announcement.ends_at.is_(None)) | (Announcement.ends_at >= now),
        )
        .order_by(desc(Announcement.priority), desc(Announcement.id))
    ).scalars().all()

    dismissals = {
        d.announcement_id: d
        for d in db.execute(
            select(AnnouncementDismissal).where(AnnouncementDismissal.user_id == user.id)
        )
        .scalars()
        .all()
    }
    enrs = batch_access.active_student_enrollments(db, user.id)
    enrolled_cids = {e.course_id for e in enrs}
    enrolled_bids = {e.batch_id for e in enrs if e.batch_id}
    inst_cids = batch_access.instructor_course_ids(db, user.id) if user.role_code == ROLE_INSTRUCTOR else set()
    inst_bids = batch_access.instructor_batch_ids(db, user.id) if user.role_code == ROLE_INSTRUCTOR else set()

    visible = []
    for a in rows:
        dis = dismissals.get(a.id)
        if dis and dis.dismissed_at is not None:
            continue
        aud = a.target_audience or "everyone"
        match = False
        if aud == "everyone" or is_platform_admin(user):
            match = True
        elif aud == "students" and user.role_code == ROLE_USER:
            match = True
        elif aud == "instructors" and user.role_code == ROLE_INSTRUCTOR:
            match = True
        elif aud == "course" and a.course_id and (a.course_id in enrolled_cids or a.course_id in inst_cids):
            match = True
        elif aud == "batch" and a.batch_id and (a.batch_id in enrolled_bids or a.batch_id in inst_bids):
            match = True
        elif aud == "users" and a.target_user_ids_json and user.id in a.target_user_ids_json:
            match = True
        if not match:
            continue
        visible.append(
            {
                "id": a.id,
                "title": a.title,
                "message": a.message,
                "kind": a.kind,
                "priority": a.priority,
                "cta_text": a.cta_text,
                "cta_url": a.cta_url,
                "is_read": bool(dis and dis.read_at),
                "ends_at": a.ends_at.isoformat() + "Z" if a.ends_at else None,
            }
        )
    return {"items": visible}


@router.post("/me/announcements/{ann_id}/dismiss")
def dismiss_announcement(
    ann_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    row = db.execute(
        select(AnnouncementDismissal).where(
            AnnouncementDismissal.announcement_id == ann_id,
            AnnouncementDismissal.user_id == user.id,
        )
    ).scalar_one_or_none()
    now = utcnow()
    if row is None:
        db.add(
            AnnouncementDismissal(
                announcement_id=ann_id, user_id=user.id, read_at=now, dismissed_at=now
            )
        )
    else:
        row.dismissed_at = now
        if row.read_at is None:
            row.read_at = now
    db.commit()
    return {"dismissed": True}
