import base64
import json
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException
import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.config import get_settings
from app.database import get_db
from app.models import AuditLog, Observation, User
from app.time_utils import utc_now

router = APIRouter(prefix="/api/vision", tags=["vision"])
settings = get_settings()
_BACKEND_DEMO_ASSETS_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "demo_assets")
)
_FRONTEND_DEMO_ASSETS_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "..", "frontend", "public", "assets", "demo")
)


def _resolve_observation_photo_path(photo_url: str) -> str:
    if photo_url.startswith("/assets/demo/"):
        filename = os.path.basename(photo_url)
        for base_dir in (_BACKEND_DEMO_ASSETS_DIR, _FRONTEND_DEMO_ASSETS_DIR):
            candidate = os.path.abspath(os.path.join(base_dir, filename))
            if candidate.startswith(base_dir + os.sep) and os.path.isfile(candidate):
                return candidate
        raise HTTPException(status_code=404, detail="Demonstration sample image file not found on disk.")

    upload_root = os.path.abspath(settings.UPLOAD_DIR)
    rel_path = photo_url.lstrip("/").replace("uploads/", "", 1)
    file_path = os.path.abspath(os.path.join(upload_root, rel_path))
    if not file_path.startswith(upload_root + os.sep) or not os.path.isfile(file_path):
        raise HTTPException(status_code=404, detail="Uploaded image file not found on disk.")
    return file_path


@router.get("/status")
async def vision_status(current_user: User = Depends(get_current_user)):
    if settings.GEMINI_API_KEY:
        return {"available": True, "provider": "gemini", "model": "gemini-2.5-flash"}
    if settings.OPENAI_API_KEY:
        return {"available": True, "provider": "openai", "model": "gpt-4o-mini"}
    return {
        "available": False,
        "provider": None,
        "model": None,
        "reason": "No vision API key (GEMINI_API_KEY or OPENAI_API_KEY) configured in backend environment. Manual field inspection remains active.",
    }


@router.post("/analyze/{observation_id}")
async def analyze_observation_photo(
    observation_id: str,
    photo_type: str = "before",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(Observation).where(Observation.id == observation_id))
    obs = res.scalar_one_or_none()
    if not obs:
        raise HTTPException(status_code=404, detail="Observation not found.")

    photo_url = obs.before_photo_url if photo_type == "before" else obs.after_photo_url
    if not photo_url:
        raise HTTPException(status_code=400, detail=f"No '{photo_type}' photograph uploaded for this observation.")

    if not settings.GEMINI_API_KEY and not settings.OPENAI_API_KEY:
        obs.ai_review_status = "unavailable"
        await db.commit()
        return {
            "available": False,
            "status": "unavailable",
            "message": (
                "AI photo inspection model is not configured in this environment. "
                "No detections were fabricated; please use manual field categorization and review below."
            ),
            "observation_id": observation_id,
        }

    # Resolve safe path inside UPLOAD_DIR or bundled demo_assets
    file_path = _resolve_observation_photo_path(photo_url)

    with open(file_path, "rb") as f:
        img_bytes = f.read()
    img_b64 = base64.b64encode(img_bytes).decode("utf-8")
    mime = "image/png" if file_path.endswith(".png") else ("image/webp" if file_path.endswith(".webp") else "image/jpeg")

    prompt = (
        "You are assisting coastal drainage inspectors. Inspect this field photo conservatively. "
        "NEVER claim polymer resin chemistry from an ordinary RGB photo, and NEVER estimate kilograms. "
        "Return strict JSON with keys: "
        "bottle_candidates (int), suspected_packaging_litter (int), visible_litter_count_estimate (str range like '5-12'), "
        "suspected_categories (list of strings), image_quality_warnings (list of strings), "
        "areas_requiring_manual_review (list of strings), summary (str)."
    )

    now = utc_now()
    try:
        if settings.GEMINI_API_KEY:
            model_id = "gemini-2.5-flash"
            async with httpx.AsyncClient(timeout=20.0) as client:
                r = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent",
                    headers={"x-goog-api-key": settings.GEMINI_API_KEY},
                    json={
                        "contents": [{
                            "parts": [
                                {"text": prompt},
                                {"inline_data": {"mime_type": mime, "data": img_b64}},
                            ]
                        }],
                        "generationConfig": {"responseMimeType": "application/json"},
                    },
                )
                r.raise_for_status()
                raw_text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
                parsed = json.loads(raw_text)
        else:
            model_id = "gpt-4o-mini"
            async with httpx.AsyncClient(timeout=20.0) as client:
                r = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={
                        "model": model_id,
                        "response_format": {"type": "json_object"},
                        "messages": [{
                            "role": "user",
                            "content": [
                                {"type": "text", "text": prompt},
                                {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{img_b64}"}},
                            ],
                        }],
                    },
                )
                r.raise_for_status()
                parsed = json.loads(r.json()["choices"][0]["message"]["content"])
    except Exception as exc:
        return {
            "available": True,
            "status": "inference_error",
            "message": f"Vision model request failed ({type(exc).__name__}). Manual inspection remains available.",
        }

    parsed["source"] = "ai_generated_requires_operator_review"
    parsed["disclaimer"] = "Visual screening only — does not determine polymer type or verified weight."
    obs.ai_analysis = parsed
    obs.ai_model_version = model_id
    obs.ai_inference_timestamp = now
    obs.ai_review_status = "ai_pending_review"
    obs.updated_at = now

    db.add(
        AuditLog(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            action="ai_vision_analyzed",
            entity_type="observation",
            entity_id=obs.id,
            details={"model": model_id},
        )
    )
    await db.commit()
    return {
        "available": True,
        "status": "success",
        "model_version": model_id,
        "inference_timestamp": now.isoformat(),
        "analysis": parsed,
    }
