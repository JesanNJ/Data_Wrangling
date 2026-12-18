from __future__ import annotations

import math
import re
from pathlib import Path
from typing import Any, Optional

import numpy as np
from PIL import Image
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

# ── Civic Issue Categories & Departments ──────────────────────────────────────
CATEGORIES: list[str] = [
    "Roads & Potholes",
    "Water & Drainage",
    "Streetlight & Electricity",
    "Waste & Sanitation",
    "Public Safety & Hazards",
    "Parks & Infrastructure",
    "Traffic & Signage",
    "Noise & Pollution",
]

CATEGORY_DEPARTMENTS: dict[str, str] = {
    "Roads & Potholes": "Department of Transportation & Roadways",
    "Water & Drainage": "Water & Stormwater Utilities Authority",
    "Streetlight & Electricity": "Municipal Electrical & Lighting Division",
    "Waste & Sanitation": "Sanitation & Solid Waste Management",
    "Public Safety & Hazards": "Public Works Emergency & Safety Unit",
    "Parks & Infrastructure": "Parks, Recreation & Civic Facilities",
    "Traffic & Signage": "Traffic Engineering & Signal Operations",
    "Noise & Pollution": "Environmental Protection & Code Enforcement",
}

CATEGORY_BASE_RISK: dict[str, int] = {
    "Public Safety & Hazards": 78,
    "Water & Drainage": 66,
    "Traffic & Signage": 64,
    "Streetlight & Electricity": 58,
    "Roads & Potholes": 55,
    "Waste & Sanitation": 48,
    "Noise & Pollution": 42,
    "Parks & Infrastructure": 38,
}

# Curated training corpus for the on-device Scikit-Learn classifier
TRAINING_CORPUS: list[tuple[str, str]] = [
    # Roads & Potholes
    ("deep pothole on main street damaging car tires and causing swerving", "Roads & Potholes"),
    ("road asphalt cracked and sinking near crosswalk intersection", "Roads & Potholes"),
    ("broken sidewalk pavement slab tripping pedestrians", "Roads & Potholes"),
    ("large crater in roadway lane after heavy rain", "Roads & Potholes"),
    ("bridge expansion joint loose and uneven road surface", "Roads & Potholes"),
    ("curb crumbling and gravel spilling onto bicycle lane", "Roads & Potholes"),
    # Water & Drainage
    ("water main pipe burst flooding residential street and basements", "Water & Drainage"),
    ("storm drain clogged with debris causing standing water puddle", "Water & Drainage"),
    ("sewer manhole overflowing foul wastewater onto alley", "Water & Drainage"),
    ("broken fire hydrant leaking gallons of clean water", "Water & Drainage"),
    ("drainage culvert blocked near underpass flash flood risk", "Water & Drainage"),
    ("muddy tap water and low pressure on oak avenue", "Water & Drainage"),
    # Streetlight & Electricity
    ("streetlight lamp out leaving dark intersection unsafe at night", "Streetlight & Electricity"),
    ("flickering street lamp pole buzzing electrical sparks", "Streetlight & Electricity"),
    ("fallen power line cable hanging low over sidewalk", "Streetlight & Electricity"),
    ("transformer box humming loudly and street blackout", "Streetlight & Electricity"),
    ("park pathway lights completely dark after sunset", "Streetlight & Electricity"),
    ("exposed electrical junction box cover missing on pole", "Streetlight & Electricity"),
    # Waste & Sanitation
    ("overflowing public garbage bins attracting rats and odor", "Waste & Sanitation"),
    ("illegal dumping of construction debris and mattresses in alley", "Waste & Sanitation"),
    ("missed trash pickup for two weeks rotting waste bags", "Waste & Sanitation"),
    ("broken glass bottles and litter scattered around market square", "Waste & Sanitation"),
    ("dead animal carcass on roadside needing sanitation cleanup", "Waste & Sanitation"),
    ("recycling dumpster overflowing onto pedestrian walkway", "Waste & Sanitation"),
    # Public Safety & Hazards
    ("uncovered open manhole hole in middle of street dangerous", "Public Safety & Hazards"),
    ("collapsed retaining wall bricks falling near school gate", "Public Safety & Hazards"),
    ("fallen large tree blocking road and crushing parked car", "Public Safety & Hazards"),
    ("gas leak smell strong near underground utility trench", "Public Safety & Hazards"),
    ("abandoned building fence broken sharp metal hazard", "Public Safety & Hazards"),
    ("sinkhole opening rapidly next to bus stop shelter", "Public Safety & Hazards"),
    # Parks & Infrastructure
    ("broken swing set chains at community playground unsafe for kids", "Parks & Infrastructure"),
    ("vandalized park benches and damaged public restroom door", "Parks & Infrastructure"),
    ("overgrown weeds blocking park trail and broken fountain", "Parks & Infrastructure"),
    ("damaged bus shelter roof glass shattered at transit stop", "Parks & Infrastructure"),
    ("community center ramp handrail loose and rusted", "Parks & Infrastructure"),
    ("graffiti covering public library entrance wall", "Parks & Infrastructure"),
    # Traffic & Signage
    ("traffic light stuck on red causing huge gridlock jam", "Traffic & Signage"),
    ("stop sign knocked down at four way intersection", "Traffic & Signage"),
    ("pedestrian crosswalk signal button broken and faded lines", "Traffic & Signage"),
    ("speed limit sign obscured by tree branches near school zone", "Traffic & Signage"),
    ("malfunctioning railroad crossing barrier warning lights", "Traffic & Signage"),
    ("one way street sign missing causing wrong way drivers", "Traffic & Signage"),
    # Noise & Pollution
    ("construction jackhammer noise past midnight violating curfew", "Noise & Pollution"),
    ("black diesel smoke and chemical fumes from factory vent", "Noise & Pollution"),
    ("loud commercial generator running all night next to apartments", "Noise & Pollution"),
    ("illegal burning of plastic trash creating toxic smoke", "Noise & Pollution"),
    ("oil spill chemical sheen entering neighborhood creek", "Noise & Pollution"),
    ("excessive late night club bass vibration and noise", "Noise & Pollution"),
]

KEYWORD_BOOSTS: dict[str, tuple[str, ...]] = {
    "Roads & Potholes": ("pothole", "asphalt", "pavement", "sidewalk", "road", "crater", "curb", "lane", "crack"),
    "Water & Drainage": ("water", "drain", "flood", "pipe", "leak", "sewer", "hydrant", "storm", "puddle", "culvert"),
    "Streetlight & Electricity": ("streetlight", "lamp", "light", "dark", "power", "wire", "electric", "pole", "blackout", "spark"),
    "Waste & Sanitation": ("garbage", "trash", "waste", "dump", "litter", "bin", "sanitation", "odor", "rats", "debris"),
    "Public Safety & Hazards": ("manhole", "sinkhole", "collapsed", "fallen tree", "gas leak", "hazard", "emergency", "fire", "unsafe", "exposed"),
    "Parks & Infrastructure": ("park", "playground", "bench", "swing", "shelter", "fountain", "graffiti", "trail", "restroom"),
    "Traffic & Signage": ("traffic", "signal", "stop sign", "crosswalk", "intersection", "gridlock", "speed", "signage"),
    "Noise & Pollution": ("noise", "loud", "smoke", "fume", "pollution", "toxic", "chemical", "burning", "curfew", "smell"),
}

CRITICAL_TERMS = {
    "live wire", "electrocution", "spark", "gas leak", "sinkhole", "collapsed",
    "open manhole", "uncovered manhole", "flooding", "flash flood", "fire",
    "fallen tree", "accident", "hospital", "school", "emergency", "toxic", "burst",
}
HIGH_TERMS = {
    "dangerous", "hazard", "broken", "stuck", "blackout", "overflowing",
    "deep pothole", "traffic light", "stop sign", "sewer", "unsafe", "blocking",
}
LOW_TERMS = {"minor", "cosmetic", "faded", "graffiti", "small", "paint", "weeds"}


class CivicAIEngine:
    def __init__(self) -> None:
        texts = [t for t, _ in TRAINING_CORPUS]
        labels = [lbl for _, lbl in TRAINING_CORPUS]
        self.classifier: Pipeline = Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), stop_words="english")),
            ("nb", MultinomialNB(alpha=0.35)),
        ])
        self.classifier.fit(texts, labels)
        self.similarity_vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")

    def classify_issue(
        self,
        title: str,
        description: str,
        image_analysis: Optional[dict[str, Any]] = None,
        category_hint: Optional[str] = None,
    ) -> dict[str, Any]:
        combined_text = f"{title} {description}".strip()
        lowered = combined_text.lower()

        probs = self.classifier.predict_proba([combined_text])[0]
        classes = list(self.classifier.classes_)
        scores: dict[str, float] = {cls: float(prob) for cls, prob in zip(classes, probs)}

        matched_keywords: dict[str, list[str]] = {}
        for category, keywords in KEYWORD_BOOSTS.items():
            hits = [kw for kw in keywords if kw in lowered]
            matched_keywords[category] = hits
            if hits:
                scores[category] = scores.get(category, 0.0) + min(0.45, 0.14 * len(hits))

        # Subtle visual cues from uploaded image analysis
        if image_analysis:
            brightness = image_analysis.get("mean_brightness", 128)
            dominant = image_analysis.get("dominant_tone", "")
            if brightness < 65:
                scores["Streetlight & Electricity"] += 0.12
            if dominant == "cool_blue":
                scores["Water & Drainage"] += 0.08
            elif dominant == "earthy_gray":
                scores["Roads & Potholes"] += 0.06

        if category_hint and category_hint in CATEGORIES:
            scores[category_hint] = scores.get(category_hint, 0.0) + 0.18

        total = sum(scores.values()) or 1.0
        normalized = {k: v / total for k, v in scores.items()}
        predicted_category = max(normalized, key=normalized.get)
        confidence = round(min(0.98, max(0.48, normalized[predicted_category] * 1.15)), 2)

        # Extract concise tags
        tags: list[str] = []
        for kw in matched_keywords.get(predicted_category, []):
            tags.append(kw)
        for term in CRITICAL_TERMS | HIGH_TERMS:
            if term in lowered and term not in tags:
                tags.append(term)
        if not tags:
            tokens = re.findall(r"[a-z]{4,}", lowered)
            stop = {"this", "that", "with", "from", "near", "have", "been", "there", "issue", "problem"}
            for tok in tokens:
                if tok not in stop and tok not in tags:
                    tags.append(tok)
                if len(tags) >= 4:
                    break
        tags = tags[:5]

        priority_info = self.compute_priority(
            category=predicted_category,
            title=title,
            description=description,
            upvotes_count=1,
            duplicate_reports_count=0,
        )

        hit_list = matched_keywords.get(predicted_category, [])
        if hit_list:
            kw_phrase = ", ".join(f"'{k}'" for k in hit_list[:4])
            reasoning = (
                f"Classified as {predicted_category} ({int(confidence * 100)}% confidence) "
                f"from civic language patterns and key indicators ({kw_phrase}). "
                f"Routed to {CATEGORY_DEPARTMENTS[predicted_category]}."
            )
        else:
            reasoning = (
                f"Classified as {predicted_category} ({int(confidence * 100)}% confidence) "
                f"via semantic NLP similarity. Routed to {CATEGORY_DEPARTMENTS[predicted_category]}."
            )

        return {
            "predicted_category": predicted_category,
            "confidence": confidence,
            "suggested_department": CATEGORY_DEPARTMENTS[predicted_category],
            "priority": priority_info["priority"],
            "priority_score": priority_info["priority_score"],
            "tags": tags,
            "reasoning": reasoning,
        }

    def compute_priority(
        self,
        category: str,
        title: str,
        description: str,
        upvotes_count: int = 1,
        duplicate_reports_count: int = 0,
    ) -> dict[str, Any]:
        lowered = f"{title} {description}".lower()
        score = CATEGORY_BASE_RISK.get(category, 50)

        critical_hits = sum(1 for t in CRITICAL_TERMS if t in lowered)
        high_hits = sum(1 for t in HIGH_TERMS if t in lowered)
        low_hits = sum(1 for t in LOW_TERMS if t in lowered)

        score += critical_hits * 16
        score += high_hits * 8
        score -= low_hits * 10

        # Community endorsement & duplicate cluster amplification
        score += min(18, max(0, upvotes_count - 1) * 3)
        score += min(15, duplicate_reports_count * 5)

        score = max(15, min(99, int(round(score))))

        if score >= 80 or critical_hits >= 1 and score >= 75:
            priority = "Critical"
        elif score >= 62:
            priority = "High"
        elif score >= 40:
            priority = "Medium"
        else:
            priority = "Low"

        return {"priority": priority, "priority_score": score}

    def analyze_image(self, file_path: Path) -> Optional[dict[str, Any]]:
        try:
            with Image.open(file_path) as img:
                width, height = img.size
                rgb = img.convert("RGB").resize((96, 96))
                arr = np.asarray(rgb, dtype=np.float32)
                mean_rgb = arr.mean(axis=(0, 1))
                r, g, b = float(mean_rgb[0]), float(mean_rgb[1]), float(mean_rgb[2])
                brightness = round((0.299 * r + 0.587 * g + 0.114 * b), 1)

                if b > r + 15 and b > g + 10:
                    tone = "cool_blue"
                elif g > r + 15 and g > b + 10:
                    tone = "foliage_green"
                elif abs(r - g) < 18 and abs(g - b) < 18:
                    tone = "earthy_gray"
                else:
                    tone = "warm_amber"

                return {
                    "resolution": f"{width}x{height}",
                    "mean_brightness": brightness,
                    "is_low_light": brightness < 65,
                    "dominant_tone": tone,
                }
        except Exception:
            return None

    @staticmethod
    def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        r = 6371000.0
        phi1, phi2 = math.radians(lat1), math.radians(lat2)
        dphi = math.radians(lat2 - lat1)
        dlambda = math.radians(lon2 - lon1)
        a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
        return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))

    def find_duplicates(
        self,
        title: str,
        description: str,
        latitude: Optional[float],
        longitude: Optional[float],
        existing_issues: list[Any],
        predicted_category: Optional[str] = None,
        radius_meters: float = 500.0,
    ) -> list[dict[str, Any]]:
        if not existing_issues:
            return []

        query_text = f"{title} {description}".strip()
        if not query_text:
            return []

        active_issues = [
            issue for issue in existing_issues
            if issue.status not in ("Rejected", "Duplicate")
        ]
        if not active_issues:
            return []

        corpus = [query_text] + [f"{iss.title} {iss.description}" for iss in active_issues]
        try:
            tfidf_matrix = self.similarity_vectorizer.fit_transform(corpus)
            sims = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten()
        except Exception:
            sims = np.zeros(len(active_issues))

        candidates: list[dict[str, Any]] = []
        for idx, iss in enumerate(active_issues):
            text_sim = float(sims[idx])
            if latitude is not None and longitude is not None:
                dist = self.haversine_meters(latitude, longitude, iss.latitude, iss.longitude)
                if dist > radius_meters and text_sim < 0.52:
                    continue
                geo_score = max(0.0, 1.0 - (dist / radius_meters))
            else:
                dist = 0.0
                geo_score = 0.35

            cat_bonus = 0.15 if (predicted_category and iss.category == predicted_category) else 0.0
            combined = min(0.99, (0.58 * text_sim) + (0.32 * geo_score) + cat_bonus)

            if combined >= 0.34 or (dist <= 150.0 and text_sim >= 0.18):
                candidates.append({
                    "issue_id": iss.id,
                    "tracking_code": iss.tracking_code,
                    "title": iss.title,
                    "category": iss.category,
                    "status": iss.status,
                    "priority": iss.priority,
                    "address": iss.address,
                    "distance_meters": round(dist, 1),
                    "similarity_score": round(text_sim, 2),
                    "combined_match_score": round(combined, 2),
                    "upvotes_count": iss.upvotes_count,
                    "created_at": iss.created_at,
                })

        candidates.sort(key=lambda c: c["combined_match_score"], reverse=True)
        return candidates[:4]


ai_engine = CivicAIEngine()
