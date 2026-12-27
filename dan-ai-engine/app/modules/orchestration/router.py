from fastapi import APIRouter, Depends, status, HTTPException
from app.shared.schemas.common_schema import StandardResponse
from app.modules.orchestration.interfaces.orchestrator import AgentOrchestrator
from app.modules.orchestration.schemas.agent_schema import AgentOrchestrationRequest, AgentOrchestrationData
from app.modules.orchestration.services.esr_orchestration_service import DSROrchestrationService

router = APIRouter(prefix="/agent", tags=["orchestration"])


def get_orchestration_service() -> AgentOrchestrator:
    return DSROrchestrationService()


@router.post("/orchestrate", response_model=StandardResponse[AgentOrchestrationData], status_code=status.HTTP_200_OK)
async def orchestrate_agent(
    request_payload: AgentOrchestrationRequest,
    orchestrator: AgentOrchestrator = Depends(get_orchestration_service),
):
    """Triggers LangGraph StateGraph ESR Orchestrator across 5 Sub-Agents."""
    try:
        return await orchestrator.run(
            prompt=request_payload.prompt,
            user_id=request_payload.user_id,
            executive_role=request_payload.executive_role or "ceo",
        )
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Agent orchestration failed: {str(error)}",
        )
