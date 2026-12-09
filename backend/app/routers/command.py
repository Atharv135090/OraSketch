from fastapi import APIRouter

from ..schemas import CommandRequest, CommandResponse
from ..services.command_parser import parse_command
from ..services.gemini import parse_with_gemini
from ..services.ml_service import predict_intent

router = APIRouter()


@router.post("/command", response_model=CommandResponse)
async def understand_command(request: CommandRequest):
    ml_result = predict_intent(request.text)
    gemini_result = await parse_with_gemini(request.text, ml_result.get("intent", ""))
    return parse_command(request.text, ml_result, gemini_result)
