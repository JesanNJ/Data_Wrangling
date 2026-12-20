from __future__ import annotations

import io
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

# Use isolated test SQLite DB so tests never mutate dev DB
TEST_DB = Path(__file__).resolve().parent / "test_civicpulse.db"
if TEST_DB.exists():
    TEST_DB.unlink()

os.environ["DATABASE_URL"] = ""
os.environ["ALLOW_SQLITE_FALLBACK"] = "true"
os.environ["SQLITE_FALLBACK_URL"] = f"sqlite:///{TEST_DB.as_posix()}"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    if TEST_DB.exists():
        TEST_DB.unlink()


def _make_png_bytes() -> bytes:
    img = Image.new("RGB", (120, 90), color=(45, 55, 72))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_and_seeded_issues(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["database_connected"] is True

    issues_res = client.get("/api/issues")
    assert issues_res.status_code == 200
    issues = issues_res.json()
    assert len(issues) >= 8


def test_auth_register_and_login(client: TestClient):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Sam Rivera",
            "email": "sam.rivera@example.com",
            "password": "Password123!",
            "neighborhood": "Downtown",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["role"] == "citizen"

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "sam.rivera@example.com"


def test_ai_classification_and_duplicate_detection(client: TestClient):
    res = client.post(
        "/api/ai/analyze",
        json={
            "title": "Deep pothole near Market Street crosswalk",
            "description": "Large asphalt pothole crater damaging tires near Market St & 5th",
            "latitude": 37.7766,
            "longitude": -122.4171,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["predicted_category"] == "Roads & Potholes"
    assert data["confidence"] >= 0.48
    assert len(data["potential_duplicates"]) >= 1


def test_issue_lifecycle_upload_upvote_comment_admin(client: TestClient):
    # Login as seeded citizen
    cit_login = client.post(
        "/api/auth/login",
        json={"email": "citizen@civicpulse.ai", "password": "Citizen123!"},
    )
    assert cit_login.status_code == 200
    cit_token = cit_login.json()["access_token"]

    # Create issue with uploaded PNG
    png_bytes = _make_png_bytes()
    create_res = client.post(
        "/api/issues",
        headers={"Authorization": f"Bearer {cit_token}"},
        data={
            "title": "Sparking streetlight pole near Elm Avenue school",
            "description": "Live wire sparking inside broken streetlight pole next to elementary school crosswalk.",
            "latitude": "37.7751",
            "longitude": "-122.4182",
            "address": "100 Elm Ave",
            "neighborhood": "Elm District",
        },
        files={"image": ("lamp.png", png_bytes, "image/png")},
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["tracking_code"].startswith("CP-")
    assert created["image_url"] is not None
    assert created["image_analysis"]["resolution"] == "120x90"
    assert created["priority"] in ("Critical", "High")
    issue_id = created["id"]

    # Citizen cannot perform admin update
    forbidden = client.patch(
        f"/api/issues/{issue_id}",
        headers={"Authorization": f"Bearer {cit_token}"},
        json={"status": "Resolved"},
    )
    assert forbidden.status_code == 403

    # Upvote toggle by second citizen
    cit2_login = client.post(
        "/api/auth/login",
        json={"email": "arjun@civicpulse.ai", "password": "Citizen123!"},
    )
    cit2_token = cit2_login.json()["access_token"]
    upv = client.post(
        f"/api/issues/{issue_id}/upvote",
        headers={"Authorization": f"Bearer {cit2_token}"},
    )
    assert upv.status_code == 200
    assert upv.json()["upvotes_count"] == 2

    # Admin updates status to Resolved
    adm_login = client.post(
        "/api/auth/login",
        json={"email": "admin@civicpulse.ai", "password": "Admin123!"},
    )
    assert adm_login.status_code == 200
    adm_token = adm_login.json()["access_token"]

    patch_res = client.patch(
        f"/api/issues/{issue_id}",
        headers={"Authorization": f"Bearer {adm_token}"},
        json={
            "status": "Resolved",
            "assigned_department": "Municipal Electrical & Lighting Division",
            "admin_notes": "Replaced damaged wiring and sealed pole base.",
        },
    )
    assert patch_res.status_code == 200
    patched = patch_res.json()
    assert patched["status"] == "Resolved"
    assert patched["resolved_at"] is not None
    assert len(patched["timeline"]) >= 2

    # Comment by admin
    comm_res = client.post(
        f"/api/issues/{issue_id}/comments",
        headers={"Authorization": f"Bearer {adm_token}"},
        json={"content": "Safety inspection passed after repair."},
    )
    assert comm_res.status_code == 201
    assert comm_res.json()["is_official"] is True

    # Citizen notifications received
    notif_res = client.get(
        "/api/notifications",
        headers={"Authorization": f"Bearer {cit_token}"},
    )
    assert notif_res.status_code == 200
    assert len(notif_res.json()) >= 2

    # Analytics overview
    ana_res = client.get("/api/analytics/overview")
    assert ana_res.status_code == 200
    ana = ana_res.json()
    assert ana["kpis"]["total_issues"] >= 9
    assert len(ana["trend"]) == 10
