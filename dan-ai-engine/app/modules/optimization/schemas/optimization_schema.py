from typing import Dict, List
from pydantic import BaseModel, Field


class SkuFeatureItem(BaseModel):
    sku: str = Field(..., min_length=1)
    price: float = Field(..., ge=0)
    stock: int = Field(..., ge=0)
    monthly_sales: float = Field(..., ge=0)


class SkuClusterRequest(BaseModel):
    items: List[SkuFeatureItem] = Field(..., min_length=2)
    k: int = Field(default=3, ge=2, le=10)


class SkuClusterAssignment(BaseModel):
    sku: str
    cluster_id: int
    segment_label: str


class SkuClusterData(BaseModel):
    k: int
    iterations: int
    assignments: List[SkuClusterAssignment]
    centroids: List[Dict[str, float]]


class BanditFeedbackRequest(BaseModel):
    arm_id: str = Field(..., min_length=1)
    reward: float = Field(..., ge=0.0, le=1.0)


class BanditArmStats(BaseModel):
    arm_id: str
    pulls: int
    mean_reward: float
    ucb1_score: float


class BanditRankData(BaseModel):
    total_pulls: int
    arms: List[BanditArmStats]
