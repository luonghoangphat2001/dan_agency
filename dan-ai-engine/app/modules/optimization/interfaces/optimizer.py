from abc import ABC, abstractmethod
from app.shared.schemas.common_schema import StandardResponse
from app.modules.optimization.schemas.optimization_schema import (
    SkuClusterRequest,
    SkuClusterData,
    BanditFeedbackRequest,
    BanditRankData,
)


class SegmentClusterer(ABC):
    """Abstract OOP interface for unsupervised clustering algorithms."""

    @abstractmethod
    def cluster_skus(self, payload: SkuClusterRequest) -> StandardResponse[SkuClusterData]:
        raise NotImplementedError


class StrategyBandit(ABC):
    """Abstract OOP interface for online reinforcement learning bandit rankers."""

    @abstractmethod
    def record_feedback(self, payload: BanditFeedbackRequest) -> StandardResponse[BanditRankData]:
        raise NotImplementedError

    @abstractmethod
    def rank_arms(self) -> StandardResponse[BanditRankData]:
        raise NotImplementedError
