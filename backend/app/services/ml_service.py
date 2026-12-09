"""Loads and queries the trained scikit-learn intent classifier."""
import json

import joblib

from ..config import METRICS_FILE, MODEL_FILE

_model = None
_loaded_mtime = None


def model_available() -> bool:
    return MODEL_FILE.exists()


def load_model(force: bool = False):
    global _model, _loaded_mtime
    if not MODEL_FILE.exists():
        _model = None
        _loaded_mtime = None
        return None
    mtime = MODEL_FILE.stat().st_mtime
    if force or _model is None or _loaded_mtime != mtime:
        _model = joblib.load(MODEL_FILE)
        _loaded_mtime = mtime
    return _model


def predict_intent(text: str) -> dict:
    model = load_model()
    if model is None:
        return {"intent": "UNKNOWN", "confidence": 0.0, "source": "rules"}

    try:
        prediction = str(model.predict([text])[0])
        confidence = 0.75
        if hasattr(model, "predict_proba"):
            probabilities = model.predict_proba([text])[0]
            confidence = float(max(probabilities))
        return {
            "intent": prediction,
            "confidence": round(confidence, 4),
            "source": "ml",
        }
    except Exception as exc:  # pragma: no cover - defensive
        return {
            "intent": "UNKNOWN",
            "confidence": 0.0,
            "source": "rules",
            "error": str(exc),
        }


def get_model_info() -> dict:
    if not METRICS_FILE.exists():
        return {
            "status": "not_trained",
            "model_available": MODEL_FILE.exists(),
            "message": "Train the model to generate real evaluation metrics.",
        }
    try:
        with open(METRICS_FILE, encoding="utf-8") as handle:
            metrics = json.load(handle)
        metrics["model_available"] = MODEL_FILE.exists()
        return metrics
    except Exception as exc:  # pragma: no cover - defensive
        return {"status": "error", "message": str(exc)}
