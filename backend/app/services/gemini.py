"""Gemini command-understanding client.

The API key stays on the backend. If Gemini is unavailable, the caller falls
back to the custom ML intent model and deterministic parsing rules.
"""
import json
import re

import httpx

from ..config import GEMINI_API_KEY, GEMINI_MODEL

PROMPT = """You are the command-understanding engine for OraSketch, an AI teaching assistant.
Parse the teacher's command into strict JSON with these keys:
- intent: one of GENERATE_DIAGRAM, EXPLAIN_CONCEPT, SHOW_FORMULA, COMPARE_CONCEPTS,
  RETRIEVE_IMAGE, ADD_ANNOTATION, REMOVE_VISUAL, MODIFY_VISUAL, CLEAR_CANVAS
- subject: school subject such as Mathematics, Biology, Physics, Chemistry, Geography, Computer Science
- topic: the main visual topic, e.g. "square", "human heart", "photosynthesis"
- visual_type: GEOMETRIC_DIAGRAM, SCIENCE_DIAGRAM, FLOWCHART, COMPARISON, IMAGE, ILLUSTRATION
- display_mode: WHITEBOARD or CAMERA_OVERLAY
- labels: an array of useful diagram labels (empty array if none)
- action: for modifications, the requested action (e.g. "move right", "make bigger")
- explanation: one short sentence describing what should happen

Return JSON only. Do not wrap it in markdown."""


async def parse_with_gemini(text: str, ml_intent: str = "") -> dict | None:
    if not GEMINI_API_KEY:
        return None

    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    )
    prompt = f"{PROMPT}\n\nTeacher command: {text}\nCustom ML intent hint: {ml_intent or 'unknown'}"
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(url, json=payload)
        if response.status_code >= 400:
            return None
        data = response.json()
        content = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
        )
        content = content.strip()
        content = re.sub(r"^```(?:json)?", "", content).strip()
        content = re.sub(r"```$", "", content).strip()
        parsed = json.loads(content)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        return None
