# OraSketch Backend

FastAPI service for OraSketch. It keeps Deepgram and Gemini keys server-side.

## Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

The backend reads secrets from the project root `.env` first (the existing
`DEEPGRAM_API_KEY` and `GEMINI_API_KEY`), then from `backend/.env`.

## Train the intent model

```powershell
python ml\train.py
```

This writes the real trained model and evaluation metrics to `ml/artifacts/`.

## Run

```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

API docs: http://127.0.0.1:8000/docs

## Main endpoints

- `GET /api/orasketch/health`
- `POST /api/orasketch/command`
- `GET /api/orasketch/visuals?q=human%20heart`
- `GET /api/orasketch/visual/svg?topic=square`
- `GET /api/orasketch/ml/info`
- `POST /api/orasketch/ml/train`
- `WS /ws/stt` (Deepgram proxy)
