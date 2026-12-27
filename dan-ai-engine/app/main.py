from fastapi import FastAPI
from app.shared.config.config import settings
from app.modules.rag.router import router as rag_router
from app.modules.orchestration.router import router as orchestration_router
from app.modules.forecasting.router import router as forecasting_router
from app.modules.classification.router import router as classification_router
from app.modules.optimization.router import router as optimization_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Python FastAPI AI Engine: Hybrid RAG (BM25+Cosine+RRF), OLS Forecasting + Z-Score, Naive Bayes, K-Means & UCB1 Bandit.",
    version=settings.VERSION,
)

app.include_router(rag_router, prefix=settings.API_V1_STR)
app.include_router(orchestration_router, prefix=settings.API_V1_STR)
app.include_router(forecasting_router, prefix=settings.API_V1_STR)
app.include_router(classification_router, prefix=settings.API_V1_STR)
app.include_router(optimization_router, prefix=settings.API_V1_STR)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "dan-ai-engine",
        "version": settings.VERSION,
    }
