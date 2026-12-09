import subprocess
import sys

from ..config import BACKEND_DIR, ML_DIR
from .ml_service import get_model_info


def run_training() -> dict:
    script = ML_DIR / "train.py"
    if not script.exists():
        return {"status": "error", "message": "Training script is missing."}

    try:
        completed = subprocess.run(
            [sys.executable, str(script)],
            cwd=str(BACKEND_DIR),
            capture_output=True,
            text=True,
            timeout=300,
        )
    except subprocess.TimeoutExpired:
        return {"status": "error", "message": "Training timed out after 5 minutes."}

    if completed.returncode != 0:
        message = (completed.stderr or completed.stdout or "Training failed").strip()
        return {"status": "error", "message": message[-3000:]}

    result = get_model_info()
    result["stdout"] = (completed.stdout or "").strip()[-3000:]
    return result
