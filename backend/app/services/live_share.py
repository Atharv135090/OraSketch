"""In-memory live-share sessions for QR-based mobile viewing.

The backend acts as a small relay: the teacher publishes the current visual
state over a WebSocket and every read-only viewer receives it.  Only the
teacher key returned at creation time can publish.
"""
from __future__ import annotations

import json
import secrets
import time
from dataclasses import dataclass, field
from typing import Any, Dict, Optional

from fastapi import WebSocket

SESSION_TTL_SECONDS = 12 * 60 * 60
MAX_STATE_BYTES = 250_000
MAX_SIGNAL_BYTES = 64_000


@dataclass
class LiveShareSession:
    token: str
    teacher_key: str
    created_at: float
    updated_at: float
    state: Dict[str, Any] = field(default_factory=dict)
    teacher: Optional[WebSocket] = None
    viewers: Dict[str, WebSocket] = field(default_factory=dict)
    viewer_ids: Dict[int, str] = field(default_factory=dict)
    viewer_seq: int = 0
    camera_status: str = "off"
    ended: bool = False


class LiveShareHub:
    def __init__(self) -> None:
        self._sessions: Dict[str, LiveShareSession] = {}

    def _cleanup(self) -> None:
        now = time.time()
        expired = [
            token
            for token, session in self._sessions.items()
            if now - session.created_at > SESSION_TTL_SECONDS
        ]
        for token in expired:
            self._sessions.pop(token, None)

    def create_session(self) -> LiveShareSession:
        self._cleanup()
        now = time.time()
        session = LiveShareSession(
            token=secrets.token_urlsafe(18),
            teacher_key=secrets.token_urlsafe(24),
            created_at=now,
            updated_at=now,
        )
        self._sessions[session.token] = session
        return session

    def get_session(self, token: str) -> Optional[LiveShareSession]:
        self._cleanup()
        return self._sessions.get(token)

    def viewer_count(self, session: LiveShareSession) -> int:
        return len(session.viewers)

    async def _safe_send(self, websocket: WebSocket, payload: Dict[str, Any]) -> bool:
        try:
            await websocket.send_json(payload)
            return True
        except Exception:
            return False

    async def connect_teacher(
        self,
        session: LiveShareSession,
        teacher_key: str,
        websocket: WebSocket,
    ) -> bool:
        await websocket.accept()
        if not secrets.compare_digest(session.teacher_key, teacher_key):
            await self._safe_send(
                websocket,
                {"type": "error", "code": "forbidden", "message": "Invalid teacher key."},
            )
            await websocket.close(code=4403)
            return False

        previous = session.teacher
        session.teacher = websocket
        if previous and previous is not websocket:
            await self._safe_send(previous, {"type": "replaced"})
            try:
                await previous.close(code=4001)
            except Exception:
                pass

        await self._safe_send(
            websocket,
            {
                "type": "ready",
                "role": "teacher",
                "viewers": self.viewer_count(session),
                "has_state": bool(session.state),
            },
        )
        if session.state:
            await self._safe_send(
                websocket,
                {"type": "snapshot", "state": session.state},
            )
        await self._broadcast_teacher_presence(session, True)
        return True

    async def connect_viewer(
        self,
        session: LiveShareSession,
        websocket: WebSocket,
    ) -> bool:
        await websocket.accept()
        session.viewer_seq += 1
        viewer_id = f"v{session.viewer_seq}"
        session.viewers[viewer_id] = websocket
        session.viewer_ids[id(websocket)] = viewer_id
        await self._safe_send(
            websocket,
            {
                "type": "snapshot",
                "viewer_id": viewer_id,
                "state": session.state or {},
                "viewers": self.viewer_count(session),
                "teacher_connected": session.teacher is not None,
                "camera": session.camera_status,
            },
        )
        if session.teacher:
            await self._safe_send(
                session.teacher,
                {"type": "viewer_joined", "viewer_id": viewer_id},
            )
        await self._broadcast_viewer_count(session)
        return True

    async def _broadcast_teacher_presence(
        self,
        session: LiveShareSession,
        connected: bool,
    ) -> None:
        await self._broadcast(
            session,
            {"type": "teacher", "connected": connected},
        )

    async def _broadcast_viewer_count(self, session: LiveShareSession) -> None:
        if session.teacher:
            await self._safe_send(
                session.teacher,
                {"type": "viewers", "count": self.viewer_count(session)},
            )

    async def disconnect_viewer(
        self,
        session: LiveShareSession,
        websocket: WebSocket,
    ) -> None:
        viewer_id = session.viewer_ids.pop(id(websocket), None)
        if viewer_id:
            session.viewers.pop(viewer_id, None)
            if session.teacher:
                await self._safe_send(
                    session.teacher,
                    {"type": "viewer_left", "viewer_id": viewer_id},
                )
        else:
            session.viewers.pop(id(websocket), None)
        await self._broadcast_viewer_count(session)

    async def signal_to_teacher(
        self,
        session: LiveShareSession,
        websocket: WebSocket,
        signal: Any,
    ) -> bool:
        """Relay a WebRTC SDP/ICE payload from a viewer to the teacher."""
        viewer_id = session.viewer_ids.get(id(websocket))
        if not viewer_id or not isinstance(signal, dict):
            return False
        try:
            encoded = json.dumps(signal)
        except (TypeError, ValueError):
            return False
        if len(encoded.encode("utf-8")) > MAX_SIGNAL_BYTES:
            return False
        if not session.teacher:
            return False
        return await self._safe_send(
            session.teacher,
            {"type": "signal", "from": viewer_id, "signal": signal},
        )

    async def signal_to_viewer(
        self,
        session: LiveShareSession,
        websocket: WebSocket,
        viewer_id: str,
        signal: Any,
    ) -> bool:
        """Relay a WebRTC SDP/ICE payload from the teacher to one viewer."""
        if session.teacher is not websocket or not isinstance(signal, dict):
            return False
        target = session.viewers.get(viewer_id)
        if target is None:
            return False
        try:
            encoded = json.dumps(signal)
        except (TypeError, ValueError):
            return False
        if len(encoded.encode("utf-8")) > MAX_SIGNAL_BYTES:
            return False
        sent = await self._safe_send(
            target,
            {"type": "signal", "from": "teacher", "signal": signal},
        )
        if not sent:
            session.viewers.pop(viewer_id, None)
            await self.disconnect_viewer(session, target)
        return sent

    async def set_camera_status(
        self,
        session: LiveShareSession,
        websocket: WebSocket,
        status: Any,
    ) -> bool:
        allowed = {"off", "requesting", "live", "denied", "unavailable", "error"}
        if session.teacher is not websocket or status not in allowed:
            return False
        session.camera_status = status
        await self._broadcast(session, {"type": "camera", "status": status})
        return True

    async def disconnect_teacher(
        self,
        session: LiveShareSession,
        websocket: WebSocket,
    ) -> None:
        if session.teacher is websocket:
            session.teacher = None
            await self._broadcast_teacher_presence(session, False)

    async def publish_state(
        self,
        session: LiveShareSession,
        websocket: WebSocket,
        state: Any,
    ) -> bool:
        if session.teacher is not websocket or not isinstance(state, dict):
            return False
        try:
            encoded = json.dumps(state)
        except (TypeError, ValueError):
            return False
        if len(encoded.encode("utf-8")) > MAX_STATE_BYTES:
            return False
        session.state = state
        session.updated_at = time.time()
        await self._broadcast(session, {"type": "state", "state": state})
        return True

    async def end_session(
        self,
        session: LiveShareSession,
        websocket: Optional[WebSocket] = None,
    ) -> None:
        if websocket is not None and session.teacher is not websocket:
            return
        session.ended = True
        await self._broadcast(session, {"type": "ended"})
        for viewer in list(session.viewers.values()):
            try:
                await viewer.close(code=4000)
            except Exception:
                pass
        session.viewers.clear()
        session.viewer_ids.clear()
        if session.teacher:
            await self._safe_send(session.teacher, {"type": "ended"})
            try:
                await session.teacher.close(code=4000)
            except Exception:
                pass
            session.teacher = None
        self._sessions.pop(session.token, None)

    async def _broadcast(
        self,
        session: LiveShareSession,
        payload: Dict[str, Any],
    ) -> None:
        for viewer_id, viewer in list(session.viewers.items()):
            if not await self._safe_send(viewer, payload):
                session.viewers.pop(viewer_id, None)
                session.viewer_ids.pop(id(viewer), None)
        await self._broadcast_viewer_count(session)


hub = LiveShareHub()
