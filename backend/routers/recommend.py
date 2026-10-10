from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool

from backend.models.schemas import RecommendRequest, RecommendResponse
from backend.rag.catalog import get_catalog
from backend.rag.pipeline import LlmError, RateLimited, recommend

router = APIRouter(prefix="/api")


@router.get("/health")
def health() -> dict:
    cat = get_catalog()
    return {"status": "ok", "bikes": len(cat.bikes), "insights_chars": len(cat.insights)}


@router.post("/recommend", response_model=RecommendResponse)
async def post_recommend(req: RecommendRequest) -> RecommendResponse:
    if req.messages[-1].role != "user":
        raise HTTPException(422, "The last message must come from the user.")
    try:
        # the Gemini SDK call is blocking — keep it off the event loop
        return await run_in_threadpool(recommend, req)
    except RateLimited as e:
        raise HTTPException(429, "Hệ thống AI đang nhận quá nhiều yêu cầu. Vui lòng thử lại sau khoảng 1 phút.") from e
    except LlmError as e:
        raise HTTPException(502, "Hệ thống AI tạm thời không phản hồi. Vui lòng thử lại sau.") from e


@router.post("/catalog/refresh")
def refresh_catalog() -> dict:
    cat = get_catalog(force=True)
    return {"bikes": len(cat.bikes)}
