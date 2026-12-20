from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user, require_admin
from app.models.models import (
    Issue,
    IssueComment,
    IssueTimeline,
    IssueUpvote,
    User,
)
from app.schemas.schemas import (
    CommentCreate,
    CommentOut,
    DuplicateCandidate,
    IssueDetailOut,
    IssueOut,
    IssueUpdateAdmin,
    TimelineEntryOut,
)
from app.services.ai_engine import CATEGORIES, CATEGORY_DEPARTMENTS, ai_engine
from app.services.realtime import broadcaster, create_notification, notify_admins
from app.services.storage import save_issue_image

router = APIRouter(prefix="/api/issues", tags=["Civic Issues"])

VALID_STATUSES = {
    "Submitted",
    "Triaged",
    "Assigned",
    "In Progress",
    "Resolved",
    "Rejected",
    "Duplicate",
}
VALID_PRIORITIES = {"Critical", "High", "Medium", "Low"}


def _serialize_issue(issue: Issue, current_user: Optional[User]) -> IssueOut:
    user_upvoted = False
    if current_user:
        user_upvoted = any(u.user_id == current_user.id for u in issue.upvotes)

    return IssueOut(
        id=issue.id,
        tracking_code=issue.tracking_code,
        reporter_id=issue.reporter_id,
        reporter_name=issue.reporter.full_name if issue.reporter else "Citizen",
        reporter_avatar_color=issue.reporter.avatar_color if issue.reporter else "#2563eb",
        title=issue.title,
        description=issue.description,
        category=issue.category,
        ai_confidence=issue.ai_confidence,
        ai_reasoning=issue.ai_reasoning,
        ai_tags=issue.ai_tags or [],
        suggested_department=issue.suggested_department,
        assigned_department=issue.assigned_department,
        priority=issue.priority,
        priority_score=issue.priority_score,
        status=issue.status,
        latitude=issue.latitude,
        longitude=issue.longitude,
        address=issue.address,
        neighborhood=issue.neighborhood,
        image_url=issue.image_url,
        image_analysis=issue.image_analysis,
        duplicate_of_id=issue.duplicate_of_id,
        upvotes_count=issue.upvotes_count,
        duplicate_reports_count=issue.duplicate_reports_count,
        user_has_upvoted=user_upvoted,
        admin_notes=issue.admin_notes,
        resolved_at=issue.resolved_at,
        created_at=issue.created_at,
        updated_at=issue.updated_at,
    )


def _generate_tracking_code(db: Session) -> str:
    last_issue = db.query(Issue).order_by(Issue.id.desc()).first()
    next_num = (last_issue.id + 1) if last_issue else 1
    year = datetime.now(timezone.utc).year
    return f"CP-{year}-{next_num:04d}"


@router.get("", response_model=list[IssueOut])
def list_issues(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    mine_only: bool = Query(default=False),
    limit: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    query = db.query(Issue).options(joinedload(Issue.reporter), joinedload(Issue.upvotes))

    if mine_only:
        if not current_user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
        query = query.filter(Issue.reporter_id == current_user.id)

    if status_filter and status_filter != "All":
        query = query.filter(Issue.status == status_filter)
    if category and category != "All":
        query = query.filter(Issue.category == category)
    if priority and priority != "All":
        query = query.filter(Issue.priority == priority)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Issue.title.ilike(pattern),
                Issue.description.ilike(pattern),
                Issue.address.ilike(pattern),
                Issue.tracking_code.ilike(pattern),
                Issue.neighborhood.ilike(pattern),
            )
        )

    issues = query.order_by(desc(Issue.created_at)).limit(limit).all()
    return [_serialize_issue(iss, current_user) for iss in issues]


@router.get("/{issue_id}", response_model=IssueDetailOut)
def get_issue_detail(
    issue_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    issue = (
        db.query(Issue)
        .options(
            joinedload(Issue.reporter),
            joinedload(Issue.upvotes),
            joinedload(Issue.timeline),
            joinedload(Issue.comments).joinedload(IssueComment.author),
        )
        .filter(Issue.id == issue_id)
        .first()
    )
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")

    other_issues = db.query(Issue).filter(Issue.id != issue.id).all()
    similar = ai_engine.find_duplicates(
        title=issue.title,
        description=issue.description,
        latitude=issue.latitude,
        longitude=issue.longitude,
        existing_issues=other_issues,
        predicted_category=issue.category,
        radius_meters=750.0,
    )

    base = _serialize_issue(issue, current_user)
    comments_out = [
        CommentOut(
            id=c.id,
            issue_id=c.issue_id,
            user_id=c.user_id,
            author_name=c.author.full_name if c.author else "User",
            author_role=c.author.role if c.author else "citizen",
            author_avatar_color=c.author.avatar_color if c.author else "#2563eb",
            content=c.content,
            is_official=c.is_official,
            created_at=c.created_at,
        )
        for c in issue.comments
    ]

    return IssueDetailOut(
        **base.model_dump(),
        timeline=[TimelineEntryOut.model_validate(t) for t in issue.timeline],
        comments=comments_out,
        similar_issues=[DuplicateCandidate(**s) for s in similar],
    )


@router.post("", response_model=IssueDetailOut, status_code=status.HTTP_201_CREATED)
async def create_issue(
    title: str = Form(..., min_length=4, max_length=200),
    description: str = Form(..., min_length=10, max_length=4000),
    latitude: float = Form(...),
    longitude: float = Form(...),
    address: str = Form(..., min_length=3, max_length=300),
    neighborhood: Optional[str] = Form(default=None),
    category_override: Optional[str] = Form(default=None),
    duplicate_of_id: Optional[int] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    image_url = None
    image_analysis = None
    if image and image.filename:
        image_url, local_path = await save_issue_image(image)
        image_analysis = ai_engine.analyze_image(local_path)

    ai_result = ai_engine.classify_issue(
        title=title,
        description=description,
        image_analysis=image_analysis,
        category_hint=category_override,
    )

    final_category = (
        category_override
        if category_override and category_override in CATEGORIES
        else ai_result["predicted_category"]
    )
    suggested_dept = CATEGORY_DEPARTMENTS.get(final_category, ai_result["suggested_department"])

    initial_status = "Submitted"
    if duplicate_of_id:
        parent = db.query(Issue).filter(Issue.id == duplicate_of_id).first()
        if parent:
            initial_status = "Duplicate"
            parent.duplicate_reports_count += 1
            parent.upvotes_count += 1
            p_info = ai_engine.compute_priority(
                category=parent.category,
                title=parent.title,
                description=parent.description,
                upvotes_count=parent.upvotes_count,
                duplicate_reports_count=parent.duplicate_reports_count,
            )
            parent.priority = p_info["priority"]
            parent.priority_score = p_info["priority_score"]
            db.add(IssueTimeline(
                issue_id=parent.id,
                actor_id=current_user.id,
                actor_name=current_user.full_name,
                actor_role=current_user.role,
                event_type="duplicate_linked",
                new_value=f"+1 corroborating report",
                note=f"Corroborated by {current_user.full_name}: {title}",
            ))

    tracking_code = _generate_tracking_code(db)
    issue = Issue(
        tracking_code=tracking_code,
        reporter_id=current_user.id,
        title=title.strip(),
        description=description.strip(),
        category=final_category,
        ai_confidence=ai_result["confidence"],
        ai_reasoning=ai_result["reasoning"],
        ai_tags=ai_result["tags"],
        suggested_department=suggested_dept,
        priority=ai_result["priority"],
        priority_score=ai_result["priority_score"],
        status=initial_status,
        latitude=latitude,
        longitude=longitude,
        address=address.strip(),
        neighborhood=neighborhood.strip() if neighborhood else None,
        image_url=image_url,
        image_analysis=image_analysis,
        duplicate_of_id=duplicate_of_id if initial_status == "Duplicate" else None,
        upvotes_count=1,
    )
    db.add(issue)
    db.flush()

    db.add(IssueUpvote(issue_id=issue.id, user_id=current_user.id))
    db.add(IssueTimeline(
        issue_id=issue.id,
        actor_id=current_user.id,
        actor_name=current_user.full_name,
        actor_role=current_user.role,
        event_type="created",
        new_value=initial_status,
        note=f"AI Engine classified as {final_category} ({int(ai_result['confidence'] * 100)}% confidence) • Priority: {ai_result['priority']}",
    ))

    # Create notifications for reporter & admins
    create_notification(
        db=db,
        user_id=current_user.id,
        issue_id=issue.id,
        title=f"Report {tracking_code} Received",
        message=f"Classified under {final_category} with {ai_result['priority']} priority.",
        notif_type="status_update",
    )
    notif_type = "critical_alert" if issue.priority in ("Critical", "High") else "new_issue"
    notify_admins(
        db=db,
        issue_id=issue.id,
        title=f"[{issue.priority}] New Issue {tracking_code}",
        message=f"{issue.title} at {issue.address} ({final_category}).",
        notif_type=notif_type,
    )

    db.commit()
    db.refresh(issue)

    broadcaster.publish_sync("issue_created", {
        "id": issue.id,
        "tracking_code": issue.tracking_code,
        "title": issue.title,
        "category": issue.category,
        "priority": issue.priority,
        "status": issue.status,
    })

    return get_issue_detail(issue.id, db, current_user)


@router.post("/{issue_id}/upvote", response_model=IssueOut)
def toggle_upvote(
    issue_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    issue = db.query(Issue).options(joinedload(Issue.reporter), joinedload(Issue.upvotes)).filter(Issue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")

    existing = (
        db.query(IssueUpvote)
        .filter(IssueUpvote.issue_id == issue_id, IssueUpvote.user_id == current_user.id)
        .first()
    )
    if existing:
        db.delete(existing)
        issue.upvotes_count = max(0, issue.upvotes_count - 1)
    else:
        db.add(IssueUpvote(issue_id=issue_id, user_id=current_user.id))
        issue.upvotes_count += 1

    # Recalculate priority score with new upvote count
    p_info = ai_engine.compute_priority(
        category=issue.category,
        title=issue.title,
        description=issue.description,
        upvotes_count=issue.upvotes_count,
        duplicate_reports_count=issue.duplicate_reports_count,
    )
    issue.priority_score = p_info["priority_score"]
    if issue.priority != "Critical":
        issue.priority = p_info["priority"]

    db.commit()
    db.refresh(issue)

    broadcaster.publish_sync("issue_updated", {
        "id": issue.id,
        "tracking_code": issue.tracking_code,
        "upvotes_count": issue.upvotes_count,
        "priority": issue.priority,
        "status": issue.status,
    })
    return _serialize_issue(issue, current_user)


@router.post("/{issue_id}/comments", response_model=CommentOut, status_code=status.HTTP_201_CREATED)
def add_comment(
    issue_id: int,
    payload: CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    issue = db.query(Issue).filter(Issue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")

    is_official = current_user.role == "admin"
    comment = IssueComment(
        issue_id=issue_id,
        user_id=current_user.id,
        content=payload.content.strip(),
        is_official=is_official,
    )
    db.add(comment)
    db.add(IssueTimeline(
        issue_id=issue_id,
        actor_id=current_user.id,
        actor_name=current_user.full_name,
        actor_role=current_user.role,
        event_type="comment",
        note=payload.content.strip()[:140],
    ))

    if issue.reporter_id != current_user.id:
        create_notification(
            db=db,
            user_id=issue.reporter_id,
            issue_id=issue.id,
            title=f"New {'Official ' if is_official else ''}Comment on {issue.tracking_code}",
            message=f"{current_user.full_name}: {payload.content.strip()[:100]}",
            notif_type="comment",
        )

    db.commit()
    db.refresh(comment)

    broadcaster.publish_sync("comment_added", {"issue_id": issue.id, "tracking_code": issue.tracking_code})
    return CommentOut(
        id=comment.id,
        issue_id=comment.issue_id,
        user_id=comment.user_id,
        author_name=current_user.full_name,
        author_role=current_user.role,
        author_avatar_color=current_user.avatar_color,
        content=comment.content,
        is_official=comment.is_official,
        created_at=comment.created_at,
    )


@router.patch("/{issue_id}", response_model=IssueDetailOut)
def update_issue_admin(
    issue_id: int,
    payload: IssueUpdateAdmin,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    issue = db.query(Issue).filter(Issue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")

    changes: list[str] = []

    if payload.status and payload.status != issue.status:
        if payload.status not in VALID_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid status value")
        old_status = issue.status
        issue.status = payload.status
        if payload.status == "Resolved" and not issue.resolved_at:
            issue.resolved_at = datetime.now(timezone.utc)
        elif payload.status != "Resolved":
            issue.resolved_at = None

        db.add(IssueTimeline(
            issue_id=issue.id,
            actor_id=admin_user.id,
            actor_name=admin_user.full_name,
            actor_role="admin",
            event_type="status_change",
            old_value=old_status,
            new_value=payload.status,
            note=payload.admin_notes or f"Status transitioned from {old_status} to {payload.status}",
        ))
        changes.append(f"status → {payload.status}")

    if payload.priority and payload.priority != issue.priority:
        if payload.priority not in VALID_PRIORITIES:
            raise HTTPException(status_code=400, detail="Invalid priority value")
        old_priority = issue.priority
        issue.priority = payload.priority
        priority_scores = {"Critical": 92, "High": 72, "Medium": 50, "Low": 28}
        issue.priority_score = priority_scores[payload.priority]
        db.add(IssueTimeline(
            issue_id=issue.id,
            actor_id=admin_user.id,
            actor_name=admin_user.full_name,
            actor_role="admin",
            event_type="priority_change",
            old_value=old_priority,
            new_value=payload.priority,
            note=payload.admin_notes or f"Priority updated from {old_priority} to {payload.priority}",
        ))
        changes.append(f"priority → {payload.priority}")

    if payload.assigned_department is not None and payload.assigned_department != issue.assigned_department:
        old_dept = issue.assigned_department or "Unassigned"
        issue.assigned_department = payload.assigned_department
        db.add(IssueTimeline(
            issue_id=issue.id,
            actor_id=admin_user.id,
            actor_name=admin_user.full_name,
            actor_role="admin",
            event_type="assigned",
            old_value=old_dept,
            new_value=payload.assigned_department,
            note=f"Assigned to {payload.assigned_department}",
        ))
        changes.append(f"assigned to {payload.assigned_department}")

    if payload.category and payload.category in CATEGORIES:
        issue.category = payload.category

    if payload.admin_notes is not None:
        issue.admin_notes = payload.admin_notes

    if payload.duplicate_of_id is not None and payload.duplicate_of_id != issue.id:
        parent = db.query(Issue).filter(Issue.id == payload.duplicate_of_id).first()
        if not parent:
            raise HTTPException(status_code=404, detail="Target parent issue not found")
        issue.duplicate_of_id = parent.id
        issue.status = "Duplicate"
        parent.duplicate_reports_count += 1
        db.add(IssueTimeline(
            issue_id=issue.id,
            actor_id=admin_user.id,
            actor_name=admin_user.full_name,
            actor_role="admin",
            event_type="duplicate_linked",
            new_value=parent.tracking_code,
            note=f"Marked as duplicate of {parent.tracking_code}",
        ))
        changes.append(f"linked as duplicate of {parent.tracking_code}")

    issue.updated_at = datetime.now(timezone.utc)

    if changes:
        create_notification(
            db=db,
            user_id=issue.reporter_id,
            issue_id=issue.id,
            title=f"Update on {issue.tracking_code}",
            message=f"Administrator updated your report: {', '.join(changes)}.",
            notif_type="status_update",
        )

    db.commit()
    broadcaster.publish_sync("issue_updated", {
        "id": issue.id,
        "tracking_code": issue.tracking_code,
        "status": issue.status,
        "priority": issue.priority,
        "assigned_department": issue.assigned_department,
    })

    return get_issue_detail(issue.id, db, admin_user)


@router.delete("/{issue_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_issue_admin(
    issue_id: int,
    db: Session = Depends(get_db),
    _admin_user: User = Depends(require_admin),
):
    issue = db.query(Issue).filter(Issue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")
    db.delete(issue)
    db.commit()
    broadcaster.publish_sync("issue_deleted", {"id": issue_id})
