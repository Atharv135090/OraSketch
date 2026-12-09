from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import FRONTEND_ORIGINS
from .routers import command, health, ml, visuals
from .routers.stt import stt_websocket

app = FastAPI(
    title="OraSketch API",
    description="Secure backend for speech, command understanding, ML, and visual retrieval.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api/orasketch", tags=["health"])
app.include_router(command.router, prefix="/api/orasketch", tags=["command"])
app.include_router(visuals.router, prefix="/api/orasketch", tags=["visuals"])
app.include_router(ml.router, prefix="/api/orasketch", tags=["ml"])
app.add_api_websocket_route("/ws/stt", stt_websocket)


@app.get("/")
def root():
    return {
        "name": "OraSketch API",
        "status": "ok",
        "docs": "/docs",
        "frontend": "http://localhost:5173/orasketch",
    }
