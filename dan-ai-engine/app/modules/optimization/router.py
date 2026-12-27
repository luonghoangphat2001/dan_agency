from fastapi import APIRouter, Depends, status
from app.shared.schemas.common_schema import StandardResponse
from app.modules.optimization.interfaces.optimizer import SegmentClusterer, StrategyBandit
from app.modules.optimization.schemas.optimization_schema import (
    SkuClusterRequest,
    SkuClusterData,
    BanditFeedbackRequest,
    BanditRankData,
)
from app.modules.optimization.services.kmeans_clustering_service import KMeansClusteringService
from app.modules.optimization.services.ucb1_bandit_service import UCB1BanditService

router = APIRouter(prefix="/optimize", tags=["optimization"])
_bandit_instance = UCB1BanditService()


def get_clusterer() -> SegmentClusterer:
    return KMeansClusteringService()


def get_bandit() -> StrategyBandit:
    return _bandit_instance


@router.post("/cluster-skus", response_model=StandardResponse[SkuClusterData], status_code=status.HTTP_200_OK)
def cluster_skus(
    payload: SkuClusterRequest,
    clusterer: SegmentClusterer = Depends(get_clusterer),
):
    return clusterer.cluster_skus(payload)


@router.post("/bandit/feedback", response_model=StandardResponse[BanditRankData], status_code=status.HTTP_200_OK)
def record_bandit_feedback(
    payload: BanditFeedbackRequest,
    bandit: StrategyBandit = Depends(get_bandit),
):
    return bandit.record_feedback(payload)


@router.get("/bandit/rank", response_model=StandardResponse[BanditRankData], status_code=status.HTTP_200_OK)
def rank_bandit_arms(
    bandit: StrategyBandit = Depends(get_bandit),
):
    return bandit.rank_arms()
