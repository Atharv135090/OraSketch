# OraSketch – AI-Powered Visual Teaching Assistant

OraSketch turns spoken or typed teaching commands into live whiteboard visuals.
It is a full-stack teaching assistant built on the existing React/Vite project.

- **Live teaching UI:** camera layouts, speech capture, whiteboard, camera overlay
- **Visual generation:** deterministic editable SVG diagrams plus Wikimedia images
- **Command understanding:** trained TF-IDF + Logistic Regression intent model, Gemini parsing, deterministic fallback
- **Sessions:** saved and resumed locally in the browser
- **Exports:** whiteboard PNG and PDF
- **Privacy:** no camera recording or upload; Deepgram and Gemini keys stay on the server

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Redirects to the OraSketch dashboard |
| `/orasketch` | Dashboard |
| `/orasketch/session` | Live teaching session |
| `/orasketch/whiteboard` | Standalone whiteboard |
| `/orasketch/training` | Real model metrics and training |
| `/orasketch/sessions` | Saved session library |
| `/orasketch/settings` | Readiness and preferences |
| `/demo` | Original Voice Canvas demo (preserved) |

## Frontend

```powershell
npm install
npm run dev
```

Open http://localhost:5173. The root opens the OraSketch dashboard. The Vite dev
server proxies `/api/orasketch` and `/ws` to the backend on port 8000.

Production build and preview:

```powershell
npm run build
npm run preview
```

## Phone sharing over Wi-Fi

Start the backend and Vite dev server, open `/orasketch/session`, start the
camera, then choose **Share session** and scan the QR code with a phone on the
same Wi-Fi network.

On Windows, the browser also needs inbound UDP to receive WebRTC video. If the
phone joins and whiteboard updates arrive but the camera stays black, allow the
browser through Windows Firewall once (approve the UAC prompt):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\orasketch-allow-lan-media.ps1
```

Remove those rules later with `-Remove`. If media still does not connect, the
student viewer shows `Peer … · ICE …` under the waiting state and writes
`[OraSketch WebRTC viewer]` diagnostics to the browser console.

On restrictive networks (guest Wi-Fi, mobile hotspots, corporate firewalls)
configure a TURN relay for the backend. The frontend fetches the ICE server list
from `/api/share/ice`, so no rebuild is needed:

```env
ORASKETCH_TURN_URLS=turn:turn.example.org:3478?transport=udp,turn:turn.example.org:3478?transport=tcp
ORASKETCH_TURN_USERNAME=user
ORASKETCH_TURN_CREDENTIAL=pass
```

`ORASKETCH_ICE_SERVERS` accepts a complete JSON array of `RTCIceServer` objects
instead, and `VITE_ORASKETCH_ICE_SERVERS` overrides everything at build time.

## Backend

See `backend/README.md` for full instructions.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Secrets are read from the project root `.env` or `backend/.env`.
Copy `backend/.env.example` and fill in:

- `DEEPGRAM_API_KEY`
- `GEMINI_API_KEY`
- `GEMINI_MODEL` (optional)
- `FRONTEND_ORIGINS` (optional)

The backend never returns these values; `/api/orasketch/health` only reports
whether each key is configured.

## Intent model

Train and evaluate the intent model with real data:

```powershell
cd backend
.\.venv\Scripts\python.exe ml\train.py
```

The newest run selects the best model and writes evaluation metrics to
`backend/ml/artifacts/metrics.json`. The Training page and dashboard display
those real metrics — nothing is hardcoded.

## Smoke test (optional)

The extended browser test requires a running dev server and backend:

```powershell
node scripts\orasketch-smoke.mjs
```

It exercises all seven routes, camera layouts, speech start/stop, SVG and image
commands, camera overlay, save/resume, PNG/PDF exports, and preference wiring
using the installed Edge browser.
