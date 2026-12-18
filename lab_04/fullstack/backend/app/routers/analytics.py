from __future__ import annotations

from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.models import Issue, User

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


@router.get("/overview")
def get_analytics_overview(db: Session = Depends(get_db)):
    issues = db.query(Issue).all()
    total_users = db.query(User).count()

    total = len(issues)
    status_counts = Counter(i.status for i in issues)
    priority_counts = Counter(i.priority for i in issues)
    category_counts = Counter(i.category for i in issues)
    neighborhood_counts = Counter((i.neighborhood or "Citywide") for i in issues)

    resolved_issues = [i for i in issues if i.status == "Resolved" and i.resolved_at]
    avg_resolution_hours = 0.0
    if resolved_issues:
        durations = [
            (_ensure_utc(i.resolved_at) - _ensure_utc(i.created_at)).total_seconds() / 3600.0
            for i in resolved_issues
        ]
        avg_resolution_hours = round(sum(max(0.5, d) for d in durations) / len(durations), 1)

    resolved_count = status_counts.get("Resolved", 0)
    resolution_rate = round((resolved_count / total) * 100, 1) if total > 0 else 0.0
    critical_open = sum(
        1 for i in issues
        if i.priority in ("Critical", "High") and i.status not in ("Resolved", "Rejected", "Duplicate")
    )
    avg_ai_confidence = (
        round(sum(i.ai_confidence for i in issues) / total * 100, 1) if total > 0 else 0.0
    )

    # 10-day timeline trend
    now = datetime.now(timezone.utc)
    daily_submitted: dict[str, int] = defaultdict(int)
    daily_resolved: dict[str, int] = defaultdict(int)
    for offset in range(9, -1, -1):
        day_str = (now - timedelta(days=offset)).strftime("%b %d")
        daily_submitted[day_str] = 0
        daily_resolved[day_str] = 0

    for iss in issues:
        c_day = _ensure_utc(iss.created_at).strftime("%b %d")
        if c_day in daily_submitted:
            daily_submitted[c_day] += 1
        if iss.resolved_at:
            r_day = _ensure_utc(iss.resolved_at).strftime("%b %d")
            if r_day in daily_resolved:
                daily_resolved[r_day] += 1

    trend = [
        {
            "date": day,
            "submitted": daily_submitted[day],
            "resolved": daily_resolved[day],
        }
        for day in daily_submitted.keys()
    ]

    # Department breakdown
    dept_stats: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "resolved": 0, "open": 0})
    for iss in issues:
        dept = iss.assigned_department or iss.suggested_department
        dept_stats[dept]["total"] += 1
        if iss.status == "Resolved":
            dept_stats[dept]["resolved"] += 1
        elif iss.status not in ("Rejected", "Duplicate"):
            dept_stats[dept]["open"] += 1

    return {
        "kpis": {
            "total_issues": total,
            "open_issues": sum(
                1 for i in issues if i.status not in ("Resolved", "Rejected", "Duplicate")
            ),
            "resolved_issues": resolved_count,
            "critical_high_open": critical_open,
            "resolution_rate": resolution_rate,
            "avg_resolution_hours": avg_resolution_hours,
            "avg_ai_confidence": avg_ai_confidence,
            "total_upvotes": sum(i.upvotes_count for i in issues),
            "duplicates_detected": status_counts.get("Duplicate", 0)
            + sum(i.duplicate_reports_count for i in issues),
            "registered_citizens": total_users,
        },
        "by_status": [{"name": k, "count": v} for k, v in status_counts.items()],
        "by_priority": [
            {"name": p, "count": priority_counts.get(p, 0)}
            for p in ["Critical", "High", "Medium", "Low"]
        ],
        "by_category": [
            {"name": k, "count": v}
            for k, v in category_counts.most_common()
        ],
        "by_neighborhood": [
            {"name": k, "count": v}
            for k, v in neighborhood_counts.most_common(6)
        ],
        "by_department": [
            {"department": k, **v}
            for k, v in sorted(dept_stats.items(), key=lambda x: x[1]["total"], reverse=True)
        ],
        "trend": trend,
    }
