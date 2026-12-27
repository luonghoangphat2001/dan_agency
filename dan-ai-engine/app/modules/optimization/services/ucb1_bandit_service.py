import math
from typing import Dict
from app.shared.schemas.common_schema import StandardResponse
from app.modules.optimization.interfaces.optimizer import StrategyBandit
from app.modules.optimization.schemas.optimization_schema import (
    BanditFeedbackRequest,
    BanditArmStats,
    BanditRankData,
)


class UCB1BanditService(StrategyBandit):
    """
    Upper Confidence Bound (UCB1) Multi-Armed Bandit for online strategy/SOP ranking
    from CEO approval/rejection feedback ($0, pure Python).
    """

    def __init__(self, exploration_c: float = 1.4142):
        self._exploration_c = exploration_c
        self._pulls: Dict[str, int] = {}
        self._reward_sums: Dict[str, float] = {}
        self._total_pulls: int = 0

    def record_feedback(self, payload: BanditFeedbackRequest) -> StandardResponse[BanditRankData]:
        arm = payload.arm_id
        self._pulls[arm] = self._pulls.get(arm, 0) + 1
        self._reward_sums[arm] = self._reward_sums.get(arm, 0.0) + float(payload.reward)
        self._total_pulls += 1
        return self.rank_arms()

    def rank_arms(self) -> StandardResponse[BanditRankData]:
        arms = []
        for arm_id, pulls in self._pulls.items():
            mean_reward = self._reward_sums[arm_id] / max(pulls, 1)
            bonus = self._exploration_c * math.sqrt(math.log(max(self._total_pulls, 1) + 1.0) / max(pulls, 1))
            arms.append(
                BanditArmStats(
                    arm_id=arm_id,
                    pulls=pulls,
                    mean_reward=round(mean_reward, 4),
                    ucb1_score=round(mean_reward + bonus, 4),
                )
            )
        arms.sort(key=lambda a: a.ucb1_score, reverse=True)
        data = BanditRankData(total_pulls=self._total_pulls, arms=arms)
        return StandardResponse.success(data=data, message="UCB1 bandit arm rankings computed.")
