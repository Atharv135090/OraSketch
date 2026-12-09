from typing import List

from pydantic import BaseModel, Field


class CommandRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)


class CommandResponse(BaseModel):
    intent: str
    subject: str = ""
    topic: str = ""
    visual_type: str = ""
    display_mode: str = "WHITEBOARD"
    labels: List[str] = Field(default_factory=list)
    action: str = ""
    confidence: float = 0.0
    source: str = "ml"
    explanation: str = ""
    raw_text: str = ""
