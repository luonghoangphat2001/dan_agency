from fastapi import APIRouter, Depends, status, HTTPException
from app.shared.schemas.common_schema import StandardResponse
from app.modules.rag.interfaces.rag_engine import RagEngine
from app.modules.rag.schemas.rag_schema import (
    DocumentIngestRequest,
    DocumentIngestData,
    HybridSearchQueryRequest,
    HybridSearchQueryData,
)
from app.modules.rag.services.hybrid_rag_service import HybridRAGService

router = APIRouter(prefix="/rag", tags=["rag"])


def get_rag_service() -> RagEngine:
    return HybridRAGService()


@router.post("/ingest", response_model=StandardResponse[DocumentIngestData], status_code=status.HTTP_201_CREATED)
async def ingest_document(
    request_payload: DocumentIngestRequest,
    rag_service: RagEngine = Depends(get_rag_service),
):
    """Ingest text content into Qdrant Vector DB with dense/sparse embeddings."""
    try:
        return await rag_service.ingest_document(request_payload)
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Document ingestion failed: {str(error)}",
        )


@router.post("/query", response_model=StandardResponse[HybridSearchQueryData], status_code=status.HTTP_200_OK)
async def query_hybrid_rag(
    request_payload: HybridSearchQueryRequest,
    rag_service: RagEngine = Depends(get_rag_service),
):
    """Perform Hybrid Search (Dense Vector + Sparse BM25 + Reciprocal Rank Fusion)."""
    try:
        return await rag_service.query_hybrid_rag(request_payload)
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Hybrid search query failed: {str(error)}",
        )
