from __future__ import annotations

from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, EmailStr, Field


# ── Auth & Users ──────────────────────────────────────────────────────────────
class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    phone: Optional[str] = Field(default=None, max_length=30)
    neighborhood: Optional[str] = Field(default=None, max_length=120)
    role: Optional[str] = Field(default="citizen", pattern="^(citizen|admin)$")
    admin_passcode: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    phone: Optional[str] = None
    neighborhood: Optional[str] = None
    department: Optional[str] = None
    avatar_color: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ── AI Analysis & Duplicate Detection ─────────────────────────────────────────
class AIAnalyzeRequest(BaseModel):
    title: str = Field(default="", max_length=200)
    description: str = Field(..., min_length=5, max_length=4000)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    category_hint: Optional[str] = None


class DuplicateCandidate(BaseModel):
    issue_id: int
    tracking_code: str
    title: str
    category: str
    status: str
    priority: str
    address: str
    distance_meters: float
    similarity_score: float
    combined_match_score: float
    upvotes_count: int
    created_at: datetime


class AIAnalyzeResponse(BaseModel):
    predicted_category: str
    confidence: float
    suggested_department: str
    priority: str
    priority_score: int
    tags: list[str]
    reasoning: str
    potential_duplicates: list[DuplicateCandidate]


# ── Issues, Comments, Timeline ────────────────────────────────────────────────
class TimelineEntryOut(BaseModel):
    id: int
    actor_id: Optional[int] = None
    actor_name: str
    actor_role: str
    event_type: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    note: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class CommentCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)


class CommentOut(BaseModel):
    id: int
    issue_id: int
    user_id: int
    author_name: str
    author_role: str
    author_avatar_color: str
    content: str
    is_official: bool
    created_at: datetime


class IssueUpdateAdmin(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    assigned_department: Optional[str] = None
    category: Optional[str] = None
    admin_notes: Optional[str] = None
    duplicate_of_id: Optional[int] = None


class IssueOut(BaseModel):
    id: int
    tracking_code: str
    reporter_id: int
    reporter_name: str
    reporter_avatar_color: str
    title: str
    description: str
    category: str
    ai_confidence: float
    ai_reasoning: Optional[str] = None
    ai_tags: list[str] = []
    suggested_department: str
    assigned_department: Optional[str] = None
    priority: str
    priority_score: int
    status: str
    latitude: float
    longitude: float
    address: str
    neighborhood: Optional[str] = None
    image_url: Optional[str] = None
    image_analysis: Optional[dict[str, Any]] = None
    duplicate_of_id: Optional[int] = None
    upvotes_count: int
    duplicate_reports_count: int
    user_has_upvoted: bool = False
    admin_notes: Optional[str] = None
    resolved_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class IssueDetailOut(IssueOut):
    timeline: list[TimelineEntryOut] = []
    comments: list[CommentOut] = []
    similar_issues: list[DuplicateCandidate] = []


# ── Notifications ─────────────────────────────────────────────────────────────
class NotificationOut(BaseModel):
    id: int
    user_id: int
    issue_id: Optional[int] = None
    title: str
    message: str
    notif_type: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}
