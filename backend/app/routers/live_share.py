"""REST + WebSocket routes for QR-based live session sharing."""
from __future__ import annotations

import json
import os
import socket
import time
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..services.live_share import MAX_SIGNAL_BYTES, MAX_STATE_BYTES, hub

router = APIRouter()


def _lan_ip() -> str:
    override = os.getenv("ORASKETCH_LAN_IP", "").strip()
    if override:
        return override
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            probe.connect(("8.8.8.8", 80))
            return probe.getsockname()[0]
    except OSError:
        return "127.0.0.1"


@router.post("/share/sessions")
def create_share_session() -> dict[str, Any]:
    session = hub.create_session()
    return {
        "token": session.token,
        "teacher_key": session.teacher_key,
        "created_at": session.created_at,
        "expires_at": session.created_at + 12 * 60 * 60,
    }


@router.get("/share/network")
def network_info() -> dict[str, Any]:
    return {
        "lan_ip": _lan_ip(),
        "frontend_port": int(os.getenv("ORASKETCH_FRONTEND_PORT", "5173")),
        "server_time": time.time(),
    }


DEFAULT_STUN_URLS = [
    "stun:stun.l.google.com:19302",
    "stun:stun1.l.google.com:19302",
    "stun:stun.cloudflare.com:3478",
]


def _env_list(*names: str) -> list[str]:
    for name in names:
        raw = os.getenv(name, "").strip()
        if not raw:
            continue
        return [item.strip() for item in raw.split(",") if item.strip()]
    return []


def _ice_servers() -> list[dict[str, Any]]:
    """Return browser-safe ICE servers.

    Prefer a complete ``ORASKETCH_ICE_SERVERS`` JSON array. Otherwise build a
    STUN list and append the TURN relay configured through the discrete
    ``ORASKETCH_TURN_*`` variables. TURN credentials are intentionally public
    to the session peers (they are required by WebRTC), but they are never
    written to logs.
    """
    raw = os.getenv("ORASKETCH_ICE_SERVERS", "").strip()
    if raw:
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, list):
                servers = [
                    item
                    for item in parsed
                    if isinstance(item, dict) and item.get("urls")
                ]
                if servers:
                    return servers
        except json.JSONDecodeError:
            pass

    servers: list[dict[str, Any]] = [{"urls": DEFAULT_STUN_URLS}]
    turn_urls = _env_list("ORASKETCH_TURN_URLS", "ORASKETCH_TURN_URL")
    if turn_urls:
        turn: dict[str, Any] = {"urls": turn_urls}
        username = os.getenv("ORASKETCH_TURN_USERNAME", "").strip()
        credential = os.getenv("ORASKETCH_TURN_CREDENTIAL", "").strip()
        if username:
            turn["username"] = username
        if credential:
            turn["credential"] = credential
        servers.append(turn)
    return servers


@router.get("/share/ice")
def ice_config() -> dict[str, Any]:
    servers = _ice_servers()
    has_turn = any(
        any(str(url).startswith(("turn:", "turns:")) for url in server.get("urls", []))
        if isinstance(server.get("urls"), list)
        else str(server.get("urls", "")).startswith(("turn:", "turns:"))
        for server in servers
    )
    return {"iceServers": servers, "turnConfigured": has_turn}


async def live_session_websocket(
    websocket: WebSocket,
    token: str,
    role: str = "viewer",
    key: str = "",
) -> None:
    session = hub.get_session(token)
    if session is None:
        await websocket.accept()
        await websocket.send_json(
            {"type": "error", "code": "not_found", "message": "Session not found or expired."}
        )
        await websocket.close(code=4404)
        return

    if role == "teacher":
        connected = await hub.connect_teacher(session, key, websocket)
        if not connected:
            return
        try:
            while True:
                raw = await websocket.receive_text()
                if len(raw.encode("utf-8")) > MAX_STATE_BYTES + 4096:
                    await websocket.send_json({"type": "error", "code": "too_large"})
                    continue
                try:
                    message = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                if not isinstance(message, dict):
                    continue
                message_type = message.get("type")
                if message_type == "state":
                    await hub.publish_state(session, websocket, message.get("state"))
                elif message_type == "signal":
                    await hub.signal_to_viewer(
                        session,
                        websocket,
                        str(message.get("to") or ""),
                        message.get("signal"),
                    )
                elif message_type == "camera":
                    await hub.set_camera_status(session, websocket, message.get("status"))
                elif message_type == "end":
                    await hub.end_session(session, websocket)
                    return
        except WebSocketDisconnect:
            pass
        except Exception:
            pass
        finally:
            await hub.disconnect_teacher(session, websocket)
        return

    await hub.connect_viewer(session, websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            if len(raw.encode("utf-8")) > MAX_SIGNAL_BYTES + 4096:
                await websocket.send_json({"type": "error", "code": "too_large"})
                continue
            if not raw.lstrip().startswith("{"):
                # Plain-text heartbeat from the viewer.
                continue
            try:
                message = json.loads(raw)
            except json.JSONDecodeError:
                continue
            if isinstance(message, dict) and message.get("type") == "signal":
                await hub.signal_to_teacher(session, websocket, message.get("signal"))
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        await hub.disconnect_viewer(session, websocket)
