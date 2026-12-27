from fastapi import FastAPI
from app.shared.config.config import settings
from app.modules.rag.router import router as rag_router
from app.modules.orchestration.router import router as orchestration_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Python FastAPI backend for Hybrid RAG, Vector Search & LangGraph Multi-Agent Orchestration.",
    version=settings.VERSION,
)

app.include_router(rag_router, prefix=settings.API_V1_STR)
app.include_router(orchestration_router, prefix=settings.API_V1_STR)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "dan-ai-engine",
        "version": settings.VERSION,
    }
