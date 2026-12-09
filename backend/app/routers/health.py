from fastapi import APIRouter

from ..config import DEEPGRAM_API_KEY, GEMINI_API_KEY, GEMINI_MODEL
from ..services.ml_service import get_model_info, model_available

router = APIRouter()


@router.get("/health")
def health():
    model_info = get_model_info()
    return {
        "status": "ok",
        "service": "orasketch-backend",
        "deepgram_configured": bool(DEEPGRAM_API_KEY),
        "gemini_configured": bool(GEMINI_API_KEY),
        "gemini_model": GEMINI_MODEL,
        "model_available": model_available(),
        "model_status": model_info.get("status", "unknown"),
    }
