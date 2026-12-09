"""Server-side Deepgram WebSocket proxy.

The browser never receives the Deepgram API key. Audio chunks are relayed
through this endpoint while the backend authenticates with the secret.
"""
import asyncio
from urllib.parse import urlencode

import websockets
from fastapi import WebSocket, WebSocketDisconnect

from ..config import DEEPGRAM_API_KEY

ALLOWED_PARAMS = {
    "model",
    "language",
    "smart_format",
    "interim_results",
    "endpointing",
    "keywords",
    "punctuate",
    "diarize",
    "filler_words",
    "numerals",
    "profanity_filter",
    "redact",
    "tag",
    "version",
    "utterance_end_ms",
    "vad_events",
    "encoding",
    "sample_rate",
    "channels",
}


async def stt_websocket(websocket: WebSocket):
    await websocket.accept()

    if not DEEPGRAM_API_KEY:
        await websocket.send_json(
            {
                "type": "error",
                "message": "Deepgram is not configured on the server. Add DEEPGRAM_API_KEY to .env.",
            }
        )
        await websocket.close(code=1011)
        return

    params = [
        (key, value)
        for key, value in websocket.query_params.multi_items()
        if key in ALLOWED_PARAMS
    ]
    supplied = {key for key, _ in params}
    defaults = {
        "model": "nova-2",
        "smart_format": "true",
        "interim_results": "true",
        "endpointing": "300",
        "language": "en-US",
        "filler_words": "false",
    }
    for key, value in defaults.items():
        if key not in supplied:
            params.append((key, value))

    deepgram_url = f"wss://api.deepgram.com/v1/listen?{urlencode(params)}"

    try:
        async with websockets.connect(
            deepgram_url,
            additional_headers={"Authorization": f"Token {DEEPGRAM_API_KEY}"},
            ping_interval=20,
            ping_timeout=20,
            max_size=2**24,
        ) as deepgram:
            await websocket.send_json({"type": "proxy_status", "status": "connected"})

            async def browser_to_deepgram():
                while True:
                    message = await websocket.receive()
                    if message.get("type") == "websocket.disconnect":
                        return
                    if message.get("bytes") is not None:
                        await deepgram.send(message["bytes"])
                    elif message.get("text") is not None:
                        await deepgram.send(message["text"])

            async def deepgram_to_browser():
                async for message in deepgram:
                    if isinstance(message, bytes):
                        await websocket.send_bytes(message)
                    else:
                        await websocket.send_text(message)

            tasks = [
                asyncio.create_task(browser_to_deepgram()),
                asyncio.create_task(deepgram_to_browser()),
            ]
            done, pending = await asyncio.wait(
                tasks, return_when=asyncio.FIRST_COMPLETED
            )
            for task in pending:
                task.cancel()
            for task in done:
                exception = task.exception()
                if exception:
                    raise exception
    except WebSocketDisconnect:
        return
    except Exception as exc:
        try:
            await websocket.send_json(
                {"type": "error", "message": f"Speech proxy unavailable: {exc}"}
            )
            await websocket.close(code=1011)
        except Exception:
            pass
