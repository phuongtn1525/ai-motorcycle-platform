from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool

from backend.models.schemas import RecommendRequest, RecommendResponse
from backend.rag.catalog import get_catalog
from backend.rag.pipeline import LlmError, RateLimited, recommend

router = APIRouter(prefix="/api")

_MESSAGES = {
    "daily": {
        "vi": "Hệ thống AI đã dùng hết lượt hôm nay. Vui lòng thử lại vào ngày mai.",
        "en": "The AI service has used up today's requests. Please try again tomorrow.",
    },
    "minute": {
        "vi": "Hệ thống AI đang nhận quá nhiều yêu cầu. Vui lòng thử lại sau khoảng 1 phút.",
        "en": "The AI service is receiving too many requests. Please try again in about a minute.",
    },
    "down": {
        "vi": "Hệ thống AI tạm thời không phản hồi. Vui lòng thử lại sau.",
        "en": "The AI service is not responding at the moment. Please try again later.",
    },
}


def _msg(kind: str, lang: str) -> str:
    return _MESSAGES[kind].get(lang, _MESSAGES[kind]["vi"])
log = logging.getLogger("elarus.api")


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
    # the user sees a short message in the site's language; the real cause goes to the server log
    except RateLimited as e:
        log.error("recommend: %s", e)
        raise HTTPException(429, _msg("daily" if e.daily else "minute", req.lang)) from e
    except LlmError as e:
        log.error("recommend: %s", e)
        raise HTTPException(502, _msg("down", req.lang)) from e


@router.post("/catalog/refresh")
def refresh_catalog() -> dict:
    cat = get_catalog(force=True)
    return {"bikes": len(cat.bikes)}
