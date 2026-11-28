"""Request/response models of the recommendation API, and the JSON schemas Gemini must follow."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Segment = Literal["sport", "naked", "adventure", "sport_touring", "touring", "cruiser", "retro"]
Purpose = Literal["city_commute", "touring", "offroad", "track", "cruising", "leisure", "passenger"]
Experience = Literal["beginner", "intermediate", "experienced"]
Priority = Literal["power", "comfort", "light_weight", "low_seat", "value", "long_range", "prestige"]
Intent = Literal["recommend", "compare", "question", "chitchat", "maintenance"]


# ---------------------------------------------------------------- API in/out

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


Lang = Literal["en", "vi"]


class RecommendRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=20)
    # language of the written answer; follows the site's EN/VN switch (default vi: the
    # evaluation scenarios are Vietnamese)
    lang: Lang = "vi"


class BikeCard(BaseModel):
    """Facts shown to the user. Always copied from the DB, never from model output."""
    model_key: str
    brand: str
    brand_label: str
    model_name: str
    segment: str | None
    category: str | None
    price_vnd: int | None
    price_status: str | None
    displacement_cc: float | None
    horsepower_hp: float | None
    torque_nm: float | None
    weight_kg: float | None
    seat_height_mm: float | None
    tank_liter: float | None
    price_tier: str | None
    price_value_flag: str | None
    price_residual_pct: float | None
    model_status: str | None
    source_url: str | None


class Recommendation(BaseModel):
    bike: BikeCard
    match_score: int
    headline: str
    reasons: list[str]
    caveats: list[str]
    retrieval_score: float


class WebSource(BaseModel):
    """A page behind a servicing-cost answer, as reported by Google Search."""
    title: str
    url: str


class RecommendResponse(BaseModel):
    reply: str
    recommendations: list[Recommendation]
    follow_up_question: str | None
    needs: "UserNeeds"
    candidates_considered: int
    dropped_picks: list[str]
    model: str
    # sentences removed because they claim equipment the register does not list for the bike
    removed_claims: list[str] = []
    # only for a servicing-cost answer: the web pages it was written from
    sources: list[WebSource] = []


# ---------------------------------------------------------------- Gemini schemas

class UserNeeds(BaseModel):
    """Structured needs extracted from the conversation (step 1)."""
    intent: Intent
    budget_min_vnd: int | None = None
    budget_max_vnd: int | None = None
    purposes: list[Purpose] = []
    experience: Experience | None = None
    preferred_segments: list[Segment] = []
    rider_height_cm: int | None = None
    priorities: list[Priority] = []
    preferred_brands: list[str] = []
    excluded_brands: list[str] = []
    mentioned_models: list[str] = []
    notes: str | None = None


class LlmPick(BaseModel):
    model_key: str
    match_score: int
    headline: str
    reasons: list[str]
    caveats: list[str]


class LlmAnswer(BaseModel):
    """Ranking + explanation (step 3). Picks must come from the candidate list."""
    reply: str
    picks: list[LlmPick]
    follow_up_question: str | None = None


RecommendResponse.model_rebuild()
