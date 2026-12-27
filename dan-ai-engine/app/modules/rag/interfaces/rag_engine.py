from abc import ABC, abstractmethod
from app.shared.schemas.common_schema import StandardResponse
from app.modules.rag.schemas.rag_schema import (
    DocumentIngestRequest,
    DocumentIngestData,
    HybridSearchQueryRequest,
    HybridSearchQueryData,
)


class RagEngine(ABC):
    """Abstract OOP interface for hybrid vector/sparse RAG engines."""

    @abstractmethod
    async def ingest_document(self, request_payload: DocumentIngestRequest) -> StandardResponse[DocumentIngestData]:
        raise NotImplementedError

    @abstractmethod
    async def query_hybrid_rag(self, request_payload: HybridSearchQueryRequest) -> StandardResponse[HybridSearchQueryData]:
        raise NotImplementedError
