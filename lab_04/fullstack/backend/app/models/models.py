from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="citizen")  # 'citizen' | 'admin'
    phone = Column(String(30), nullable=True)
    neighborhood = Column(String(120), nullable=True)
    department = Column(String(120), nullable=True)
    avatar_color = Column(String(32), nullable=False, default="#2563eb")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    issues = relationship("Issue", back_populates="reporter", foreign_keys="Issue.reporter_id")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


class Issue(Base):
    __tablename__ = "issues"

    id = Column(Integer, primary_key=True, index=True)
    tracking_code = Column(String(32), unique=True, index=True, nullable=False)
    reporter_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(80), nullable=False, index=True)

    ai_confidence = Column(Float, nullable=False, default=0.0)
    ai_reasoning = Column(Text, nullable=True)
    ai_tags = Column(JSON, nullable=False, default=list)
    suggested_department = Column(String(120), nullable=False)
    assigned_department = Column(String(120), nullable=True)

    priority = Column(String(20), nullable=False, default="Medium", index=True)  # Critical, High, Medium, Low
    priority_score = Column(Integer, nullable=False, default=50)
    status = Column(String(30), nullable=False, default="Submitted", index=True)

    latitude = Column(Float, nullable=False, index=True)
    longitude = Column(Float, nullable=False, index=True)
    address = Column(String(300), nullable=False)
    neighborhood = Column(String(120), nullable=True)

    image_url = Column(String(500), nullable=True)
    image_analysis = Column(JSON, nullable=True)

    duplicate_of_id = Column(Integer, ForeignKey("issues.id", ondelete="SET NULL"), nullable=True)
    upvotes_count = Column(Integer, nullable=False, default=1)
    duplicate_reports_count = Column(Integer, nullable=False, default=0)
    admin_notes = Column(Text, nullable=True)

    resolved_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)

    reporter = relationship("User", back_populates="issues", foreign_keys=[reporter_id])
    upvotes = relationship("IssueUpvote", back_populates="issue", cascade="all, delete-orphan")
    comments = relationship("IssueComment", back_populates="issue", cascade="all, delete-orphan", order_by="IssueComment.created_at.asc()")
    timeline = relationship("IssueTimeline", back_populates="issue", cascade="all, delete-orphan", order_by="IssueTimeline.created_at.asc()")
    duplicate_of = relationship("Issue", remote_side=[id])


class IssueUpvote(Base):
    __tablename__ = "issue_upvotes"
    __table_args__ = (UniqueConstraint("issue_id", "user_id", name="uq_issue_user_upvote"),)

    id = Column(Integer, primary_key=True, index=True)
    issue_id = Column(Integer, ForeignKey("issues.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    issue = relationship("Issue", back_populates="upvotes")


class IssueComment(Base):
    __tablename__ = "issue_comments"

    id = Column(Integer, primary_key=True, index=True)
    issue_id = Column(Integer, ForeignKey("issues.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    content = Column(Text, nullable=False)
    is_official = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    issue = relationship("Issue", back_populates="comments")
    author = relationship("User")


class IssueTimeline(Base):
    __tablename__ = "issue_timeline"

    id = Column(Integer, primary_key=True, index=True)
    issue_id = Column(Integer, ForeignKey("issues.id", ondelete="CASCADE"), nullable=False, index=True)
    actor_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_name = Column(String(120), nullable=False)
    actor_role = Column(String(20), nullable=False)
    event_type = Column(String(40), nullable=False)
    old_value = Column(String(120), nullable=True)
    new_value = Column(String(120), nullable=True)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    issue = relationship("Issue", back_populates="timeline")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    issue_id = Column(Integer, ForeignKey("issues.id", ondelete="CASCADE"), nullable=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    notif_type = Column(String(40), nullable=False, default="status_update")
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    user = relationship("User", back_populates="notifications")
