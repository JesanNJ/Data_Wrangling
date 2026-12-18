from __future__ import annotations

import uuid
from pathlib import Path
from typing import Optional
from fastapi import UploadFile

from app.core.config import get_settings

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


async def save_issue_image(file: UploadFile) -> tuple[str, Path]:
    settings = get_settings()
    orig_name = file.filename or "issue.jpg"
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        ext = ".jpg"

    filename = f"{uuid.uuid4().hex}{ext}"
    local_path = settings.UPLOAD_DIR / filename

    contents = await file.read()
    local_path.write_bytes(contents)

    # Optionally mirror to Supabase Storage if service role key is configured
    public_url: Optional[str] = None
    if (
        settings.SUPABASE_URL
        and settings.SUPABASE_SERVICE_ROLE_KEY
        and "[PROJECT-REF]" not in settings.SUPABASE_URL
        and "[YOUR-SUPABASE-SERVICE-ROLE-KEY]" not in settings.SUPABASE_SERVICE_ROLE_KEY
    ):
        try:
            import httpx

            upload_endpoint = (
                f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/"
                f"{settings.SUPABASE_STORAGE_BUCKET}/{filename}"
            )
            headers = {
                "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
                "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
                "Content-Type": file.content_type or "image/jpeg",
                "x-upsert": "true",
            }
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(upload_endpoint, content=contents, headers=headers)
                if resp.status_code in (200, 201):
                    public_url = (
                        f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/public/"
                        f"{settings.SUPABASE_STORAGE_BUCKET}/{filename}"
                    )
        except Exception:
            public_url = None

    return (public_url or f"/uploads/{filename}"), local_path
