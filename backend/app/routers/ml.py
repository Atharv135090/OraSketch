from fastapi import APIRouter, HTTPException
from starlette.concurrency import run_in_threadpool

from ..schemas import CommandRequest
from ..services.ml_service import get_model_info, load_model, predict_intent
from ..services.training_runner import run_training

router = APIRouter()


@router.get("/ml/info")
def ml_info():
    return get_model_info()


@router.post("/ml/predict")
def ml_predict(request: CommandRequest):
    return predict_intent(request.text)


@router.post("/ml/train")
async def ml_train():
    result = await run_in_threadpool(run_training)
    if result.get("status") == "error":
        raise HTTPException(status_code=500, detail=result.get("message", "Training failed"))
    load_model(force=True)
    return result
