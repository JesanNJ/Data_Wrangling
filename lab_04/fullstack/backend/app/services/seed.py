from __future__ import annotations

from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.models import Issue, IssueComment, IssueTimeline, IssueUpvote, Notification, User
from app.services.ai_engine import ai_engine


def seed_database_if_empty(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    now = datetime.now(timezone.utc)

    citizen_1 = User(
        full_name="Maya Lin",
        email="citizen@civicpulse.ai",
        password_hash=hash_password("Citizen123!"),
        role="citizen",
        phone="+1 (555) 234-8910",
        neighborhood="Downtown Civic District",
        avatar_color="#2563eb",
        created_at=now - timedelta(days=30),
    )
    citizen_2 = User(
        full_name="Arjun Mehta",
        email="arjun@civicpulse.ai",
        password_hash=hash_password("Citizen123!"),
        role="citizen",
        phone="+1 (555) 892-1140",
        neighborhood="Riverside Heights",
        avatar_color="#0d9488",
        created_at=now - timedelta(days=25),
    )
    admin_1 = User(
        full_name="Elena Rostova",
        email="admin@civicpulse.ai",
        password_hash=hash_password("Admin123!"),
        role="admin",
        phone="+1 (555) 900-4100",
        neighborhood="City Hall",
        department="Municipal Operations Command",
        avatar_color="#7c3aed",
        created_at=now - timedelta(days=60),
    )
    db.add_all([citizen_1, citizen_2, admin_1])
    db.flush()

    sample_issues = [
        {
            "tracking_code": "CP-2026-0001",
            "reporter": citizen_1,
            "title": "Deep pothole damaging vehicles near Market & 5th crosswalk",
            "description": "A severe asphalt crater about 2 feet wide has formed in the northbound lane right before the crosswalk. Several cars have hit it hard and swerved into the bike lane.",
            "status": "In Progress",
            "priority_override": None,
            "assigned_department": "Department of Transportation & Roadways",
            "latitude": 37.7765,
            "longitude": -122.4172,
            "address": "485 Market St & 5th St",
            "neighborhood": "Downtown Civic District",
            "upvotes": 14,
            "days_ago": 5,
            "admin_notes": "Asphalt patching crew dispatched; cones placed around perimeter.",
        },
        {
            "tracking_code": "CP-2026-0002",
            "reporter": citizen_2,
            "title": "Uncovered manhole and stormwater overflow on Riverside Ave",
            "description": "Heavy storm runoff lifted the sewer manhole cover leaving an open drop in the middle of the street with foul water flooding the curb.",
            "status": "Assigned",
            "priority_override": "Critical",
            "assigned_department": "Public Works Emergency & Safety Unit",
            "latitude": 37.7812,
            "longitude": -122.4095,
            "address": "210 Riverside Ave",
            "neighborhood": "Riverside Heights",
            "upvotes": 22,
            "days_ago": 2,
            "admin_notes": "Emergency barricade crew en route. Priority escalated to Critical.",
        },
        {
            "tracking_code": "CP-2026-0003",
            "reporter": citizen_1,
            "title": "Three streetlights out along Oak Park pedestrian walkway",
            "description": "The street lamps between Oak St and Pine St have been completely dark for 4 nights, creating an unsafe blind spot for evening commuters.",
            "status": "Triaged",
            "priority_override": None,
            "assigned_department": "Municipal Electrical & Lighting Division",
            "latitude": 37.7718,
            "longitude": -122.4238,
            "address": "740 Oak Park Walkway",
            "neighborhood": "Oakwood Terrace",
            "upvotes": 9,
            "days_ago": 3,
            "admin_notes": "Scheduled underground conduit inspection.",
        },
        {
            "tracking_code": "CP-2026-0004",
            "reporter": citizen_2,
            "title": "Traffic signal stuck on red at Valencia & 16th intersection",
            "description": "Eastbound traffic light is malfunctioning and stays red for over 5 minutes, causing severe gridlock and horn honking near the school zone.",
            "status": "Resolved",
            "priority_override": None,
            "assigned_department": "Traffic Engineering & Signal Operations",
            "latitude": 37.7649,
            "longitude": -122.4218,
            "address": "Valencia St & 16th St",
            "neighborhood": "Mission Corridor",
            "upvotes": 17,
            "days_ago": 7,
            "resolved_days_ago": 5,
            "admin_notes": "Signal controller board replaced and timing verified.",
        },
        {
            "tracking_code": "CP-2026-0005",
            "reporter": citizen_1,
            "title": "Overflowing municipal waste bins behind Central Plaza",
            "description": "Four public garbage dumpsters have not been emptied in over a week. Bags are spilling onto the alley and attracting pests.",
            "status": "Submitted",
            "priority_override": None,
            "assigned_department": None,
            "latitude": 37.7793,
            "longitude": -122.4139,
            "address": "118 Central Plaza Alley",
            "neighborhood": "Downtown Civic District",
            "upvotes": 6,
            "days_ago": 1,
            "admin_notes": None,
        },
        {
            "tracking_code": "CP-2026-0006",
            "reporter": citizen_2,
            "title": "Broken playground swing chains & splintered bench at Willow Park",
            "description": "Two swings have snapped metal chains and one wooden bench near the toddler area has exposed rusty nails.",
            "status": "Resolved",
            "priority_override": None,
            "assigned_department": "Parks, Recreation & Civic Facilities",
            "latitude": 37.7695,
            "longitude": -122.4310,
            "address": "Willow Community Park, Gate B",
            "neighborhood": "Westside Greenbelt",
            "upvotes": 11,
            "days_ago": 9,
            "resolved_days_ago": 6,
            "admin_notes": "Replaced swing chains and installed new composite bench slats.",
        },
        {
            "tracking_code": "CP-2026-0007",
            "reporter": citizen_1,
            "title": "Water main pipe leak flooding bike lane on Cedar Blvd",
            "description": "Clean pressurized water is bubbling up through cracked pavement near the fire hydrant and running down two blocks.",
            "status": "In Progress",
            "priority_override": None,
            "assigned_department": "Water & Stormwater Utilities Authority",
            "latitude": 37.7845,
            "longitude": -122.4265,
            "address": "902 Cedar Blvd",
            "neighborhood": "Northpoint",
            "upvotes": 12,
            "days_ago": 2,
            "admin_notes": "Valve isolation scheduled; excavation crew active on site.",
        },
        {
            "tracking_code": "CP-2026-0008",
            "reporter": citizen_2,
            "title": "Late-night industrial diesel generator noise & exhaust fumes",
            "description": "Unpermitted commercial generator running past 1 AM emitting loud vibration and dark diesel smoke beside apartment windows.",
            "status": "Triaged",
            "priority_override": None,
            "assigned_department": "Environmental Protection & Code Enforcement",
            "latitude": 37.7734,
            "longitude": -122.4041,
            "address": "330 Harbor Industrial Way",
            "neighborhood": "Bayfront",
            "upvotes": 5,
            "days_ago": 4,
            "admin_notes": "Code enforcement inspector assigned for decibel & emissions check.",
        },
    ]

    created_issues: list[Issue] = []
    for item in sample_issues:
        ai_res = ai_engine.classify_issue(item["title"], item["description"])
        created_at = now - timedelta(days=item["days_ago"])
        resolved_at = (
            now - timedelta(days=item["resolved_days_ago"])
            if item.get("resolved_days_ago") is not None
            else None
        )
        priority_info = ai_engine.compute_priority(
            category=ai_res["predicted_category"],
            title=item["title"],
            description=item["description"],
            upvotes_count=item["upvotes"],
        )
        final_priority = item["priority_override"] or priority_info["priority"]

        issue = Issue(
            tracking_code=item["tracking_code"],
            reporter_id=item["reporter"].id,
            title=item["title"],
            description=item["description"],
            category=ai_res["predicted_category"],
            ai_confidence=ai_res["confidence"],
            ai_reasoning=ai_res["reasoning"],
            ai_tags=ai_res["tags"],
            suggested_department=ai_res["suggested_department"],
            assigned_department=item["assigned_department"],
            priority=final_priority,
            priority_score=priority_info["priority_score"],
            status=item["status"],
            latitude=item["latitude"],
            longitude=item["longitude"],
            address=item["address"],
            neighborhood=item["neighborhood"],
            upvotes_count=item["upvotes"],
            admin_notes=item["admin_notes"],
            resolved_at=resolved_at,
            created_at=created_at,
            updated_at=resolved_at or (created_at + timedelta(hours=6)),
        )
        db.add(issue)
        db.flush()
        created_issues.append(issue)

        # Upvote by reporter
        db.add(IssueUpvote(issue_id=issue.id, user_id=item["reporter"].id, created_at=created_at))

        # Timeline
        db.add(IssueTimeline(
            issue_id=issue.id,
            actor_id=item["reporter"].id,
            actor_name=item["reporter"].full_name,
            actor_role="citizen",
            event_type="created",
            new_value="Submitted",
            note=f"AI classified as {issue.category} ({int(issue.ai_confidence * 100)}% confidence)",
            created_at=created_at,
        ))

        if item["status"] != "Submitted":
            db.add(IssueTimeline(
                issue_id=issue.id,
                actor_id=admin_1.id,
                actor_name=admin_1.full_name,
                actor_role="admin",
                event_type="status_change",
                old_value="Submitted",
                new_value=item["status"],
                note=item["admin_notes"] or f"Updated status to {item['status']}",
                created_at=resolved_at or (created_at + timedelta(hours=5)),
            ))

    # Add sample comments & notifications
    db.add(IssueComment(
        issue_id=created_issues[0].id,
        user_id=admin_1.id,
        content="Roadway maintenance crew has placed safety cones and scheduled hot-mix asphalt repair for tomorrow morning.",
        is_official=True,
        created_at=now - timedelta(days=3),
    ))
    db.add(IssueComment(
        issue_id=created_issues[1].id,
        user_id=citizen_1.id,
        content="Confirmed — water is still rising near the bus stop corner, please prioritize!",
        is_official=False,
        created_at=now - timedelta(days=1),
    ))

    db.add_all([
        Notification(
            user_id=citizen_1.id,
            issue_id=created_issues[0].id,
            title="Issue CP-2026-0001 In Progress",
            message="Roadway maintenance crew has been dispatched to 485 Market St & 5th St.",
            notif_type="status_update",
            is_read=False,
            created_at=now - timedelta(hours=12),
        ),
        Notification(
            user_id=citizen_1.id,
            issue_id=created_issues[3].id,
            title="Issue CP-2026-0004 Resolved",
            message="Traffic signal at Valencia St & 16th St has been repaired and verified.",
            notif_type="status_update",
            is_read=True,
            created_at=now - timedelta(days=5),
        ),
        Notification(
            user_id=admin_1.id,
            issue_id=created_issues[1].id,
            title="Critical Hazard Alert: CP-2026-0002",
            message="Uncovered manhole and stormwater overflow on Riverside Ave requires immediate dispatch.",
            notif_type="critical_alert",
            is_read=False,
            created_at=now - timedelta(hours=4),
        ),
    ])

    db.commit()
