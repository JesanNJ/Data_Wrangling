from __future__ import annotations

import asyncio
from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

from app.services.realtime import broadcaster

router = APIRouter(prefix="/api/events", tags=["Real-Time Updates"])


@router.get("/stream")
async def event_stream(request: Request):
    queue = broadcaster.subscribe()

    async def generator():
        try:
            yield 'data: {"type": "connected", "message": "CivicPulse live stream active"}\n\n'
            while True:
                if await request.is_disconnected():
                    break
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield f"data: {payload}\n\n"
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            broadcaster.unsubscribe(queue)

    return StreamingResponse(
        generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
