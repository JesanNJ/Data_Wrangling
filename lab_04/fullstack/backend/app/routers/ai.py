from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.models import Issue
from app.schemas.schemas import AIAnalyzeRequest, AIAnalyzeResponse, DuplicateCandidate
from app.services.ai_engine import CATEGORIES, CATEGORY_DEPARTMENTS, ai_engine

router = APIRouter(prefix="/api/ai", tags=["AI Intelligence"])


@router.get("/categories")
def list_categories():
    return {
        "categories": [
            {"name": cat, "department": CATEGORY_DEPARTMENTS[cat]}
            for cat in CATEGORIES
        ]
    }


@router.post("/analyze", response_model=AIAnalyzeResponse)
def analyze_issue(payload: AIAnalyzeRequest, db: Session = Depends(get_db)):
    classification = ai_engine.classify_issue(
        title=payload.title,
        description=payload.description,
        category_hint=payload.category_hint,
    )

    existing_issues = db.query(Issue).all()
    duplicates = ai_engine.find_duplicates(
        title=payload.title,
        description=payload.description,
        latitude=payload.latitude,
        longitude=payload.longitude,
        existing_issues=existing_issues,
        predicted_category=classification["predicted_category"],
    )

    return AIAnalyzeResponse(
        predicted_category=classification["predicted_category"],
        confidence=classification["confidence"],
        suggested_department=classification["suggested_department"],
        priority=classification["priority"],
        priority_score=classification["priority_score"],
        tags=classification["tags"],
        reasoning=classification["reasoning"],
        potential_duplicates=[DuplicateCandidate(**d) for d in duplicates],
    )
