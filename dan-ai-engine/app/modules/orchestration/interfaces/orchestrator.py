from abc import ABC, abstractmethod
from app.shared.schemas.common_schema import StandardResponse
from app.modules.orchestration.schemas.agent_schema import AgentOrchestrationData


class AgentOrchestrator(ABC):
    """Abstract OOP interface for multi-agent executive orchestration engines."""

    @abstractmethod
    async def run(self, prompt: str, user_id: str, executive_role: str = "ceo") -> StandardResponse[AgentOrchestrationData]:
        raise NotImplementedError
