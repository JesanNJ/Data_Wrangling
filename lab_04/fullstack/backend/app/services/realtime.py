from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from typing import Any, Optional
from sqlalchemy.orm import Session

from app.models.models import Notification, User


class RealtimeBroadcaster:
    """In-memory async pub/sub hub for Server-Sent Events (SSE) live dashboard updates."""

    def __init__(self) -> None:
        self._subscribers: set[asyncio.Queue[str]] = set()

    def subscribe(self) -> asyncio.Queue[str]:
        queue: asyncio.Queue[str] = asyncio.Queue(maxsize=100)
        self._subscribers.add(queue)
        return queue

    def unsubscribe(self, queue: asyncio.Queue[str]) -> None:
        self._subscribers.discard(queue)

    def publish_sync(self, event_type: str, data: dict[str, Any]) -> None:
        payload = json.dumps({
            "type": event_type,
            "data": data,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })
        stale: list[asyncio.Queue[str]] = []
        for queue in list(self._subscribers):
            try:
                queue.put_nowait(payload)
            except asyncio.QueueFull:
                stale.append(queue)
        for q in stale:
            self._subscribers.discard(q)


broadcaster = RealtimeBroadcaster()


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notif_type: str = "status_update",
    issue_id: Optional[int] = None,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        issue_id=issue_id,
        title=title,
        message=message,
        notif_type=notif_type,
    )
    db.add(notif)
    db.flush()
    broadcaster.publish_sync(
        "notification",
        {
            "id": notif.id,
            "user_id": user_id,
            "issue_id": issue_id,
            "title": title,
            "message": message,
            "notif_type": notif_type,
        },
    )
    return notif


def notify_admins(
    db: Session,
    title: str,
    message: str,
    notif_type: str = "new_issue",
    issue_id: Optional[int] = None,
) -> None:
    admins = db.query(User).filter(User.role == "admin").all()
    for admin in admins:
        create_notification(
            db=db,
            user_id=admin.id,
            title=title,
            message=message,
            notif_type=notif_type,
            issue_id=issue_id,
        )
