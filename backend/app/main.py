from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import FRONTEND_ORIGINS, FRONTEND_ORIGIN_REGEX
from .routers import command, health, live_share, ml, visuals
from .routers.live_share import live_session_websocket
from .routers.stt import stt_websocket

app = FastAPI(
    title="OraSketch API",
    description="Secure backend for speech, command understanding, ML, visual retrieval, and live sharing.",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_origin_regex=FRONTEND_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api/orasketch", tags=["health"])
app.include_router(command.router, prefix="/api/orasketch", tags=["command"])
app.include_router(visuals.router, prefix="/api/orasketch", tags=["visuals"])
app.include_router(ml.router, prefix="/api/orasketch", tags=["ml"])
app.include_router(live_share.router, prefix="/api/orasketch", tags=["live-share"])
app.add_api_websocket_route("/ws/stt", stt_websocket)
app.add_api_websocket_route("/ws/live/{token}", live_session_websocket)


@app.get("/")
def root():
    return {
        "name": "OraSketch API",
        "status": "ok",
        "docs": "/docs",
        "frontend": "http://localhost:5173/orasketch",
    }
