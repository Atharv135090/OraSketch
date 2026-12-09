"""Configuration for the OraSketch backend.

Secrets are loaded from the project root .env and/or backend/.env.
They are never returned to the browser.
"""
from pathlib import Path
import os

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BACKEND_DIR.parent
ML_DIR = BACKEND_DIR / "ml"
DATA_FILE = ML_DIR / "data" / "commands.csv"
ARTIFACTS_DIR = ML_DIR / "artifacts"
MODEL_FILE = ARTIFACTS_DIR / "intent_model.joblib"
METRICS_FILE = ARTIFACTS_DIR / "metrics.json"

for env_file in (PROJECT_DIR / ".env", BACKEND_DIR / ".env"):
    if env_file.exists():
        load_dotenv(env_file, override=False)

DEEPGRAM_API_KEY = os.getenv("DEEPGRAM_API_KEY", "").strip()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
FRONTEND_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]
FRONTEND_ORIGIN_REGEX = (
    r"^https?://("
    r"localhost|127\.0\.0\.1|\[::1\]|"
    r"10\.\d{1,3}\.\d{1,3}\.\d{1,3}|"
    r"192\.168\.\d{1,3}\.\d{1,3}|"
    r"172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}"
    r")(?::\d+)?$"
)
