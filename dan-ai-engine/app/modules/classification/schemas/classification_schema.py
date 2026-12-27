from typing import Dict, Optional
from pydantic import BaseModel, Field


class ReviewClassifyRequest(BaseModel):
    text: str = Field(..., min_length=1)
    rating: Optional[int] = Field(default=None, ge=1, le=5)


class ReviewClassifyData(BaseModel):
    label: str
    confidence: float
    support_priority: str
    probabilities: Dict[str, float]
