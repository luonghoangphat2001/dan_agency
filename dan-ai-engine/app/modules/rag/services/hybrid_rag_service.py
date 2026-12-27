import math
import re
import unicodedata
from collections import Counter
from typing import Dict, List, Optional, Tuple
from app.shared.config.config import settings
from app.shared.schemas.common_schema import StandardResponse
from app.modules.rag.interfaces.rag_engine import RagEngine
from app.modules.rag.schemas.rag_schema import (
    DocumentIngestRequest,
    DocumentIngestData,
    HybridSearchQueryRequest,
    HybridSearchQueryData,
    SearchResultItem,
)

BM25_K1 = 1.5
BM25_B = 0.75
RRF_K = 60


def tokenize_vi(text: str) -> List[str]:
    """Vietnamese-aware tokenizer emitting both accented and ASCII-folded tokens."""
    normalized = text.lower().strip()
    accented = re.findall(r"[^\W_]+", normalized, flags=re.UNICODE)
    folded = unicodedata.normalize("NFD", normalized)
    folded = "".join(ch for ch in folded if unicodedata.category(ch) != "Mn").replace("đ", "d")
    ascii_tokens = re.findall(r"[a-z0-9]+", folded)
    tokens: List[str] = []
    seen_pairs = set()
    for tok in accented:
        tokens.append(tok)
        seen_pairs.add(tok)
    for tok in ascii_tokens:
        if tok not in seen_pairs:
            tokens.append(tok)
    return tokens


class HybridRAGService(RagEngine):
    """
    Real Hybrid Retrieval Engine combining:
      1. Sparse BM25 (k1=1.5, b=0.75)
      2. TF-IDF Vector Cosine Similarity
      3. Reciprocal Rank Fusion (RRF, k=60)
    Zero external paid API required ($0).
    """

    def __init__(self, qdrant_url: str = settings.QDRANT_URL):
        self.qdrant_url = qdrant_url
        self._documents: Dict[str, Dict] = {}

    async def ingest_document(self, request_payload: DocumentIngestRequest) -> StandardResponse[DocumentIngestData]:
        chunks = self._split_chunks(request_payload.content)
        for idx, chunk in enumerate(chunks):
            chunk_id = f"{request_payload.document_id}::chunk_{idx}"
            tokens = tokenize_vi(chunk)
            self._documents[chunk_id] = {
                "document_id": request_payload.document_id,
                "chunk_id": chunk_id,
                "content": chunk,
                "category": (request_payload.metadata or {}).get("category", "general"),
                "metadata": request_payload.metadata or {},
                "tokens": tokens,
                "tf": Counter(tokens),
                "length": max(len(tokens), 1),
            }

        data = DocumentIngestData(
            document_id=request_payload.document_id,
            indexed_chunks=len(chunks),
            vector_db="hybrid_bm25_tfidf_rrf",
        )
        return StandardResponse.success(data=data, message="Document ingested into Hybrid RAG index.")

    async def query_hybrid_rag(self, request_payload: HybridSearchQueryRequest) -> StandardResponse[HybridSearchQueryData]:
        candidates = [
            doc for doc in self._documents.values()
            if not request_payload.category or doc["category"] == request_payload.category
        ]
        if not candidates:
            data = HybridSearchQueryData(query=request_payload.query, top_k=request_payload.top_k, results=[])
            return StandardResponse.success(data=data, message="No indexed documents matched filter.")

        query_tokens = tokenize_vi(request_payload.query)
        if not query_tokens:
            data = HybridSearchQueryData(query=request_payload.query, top_k=request_payload.top_k, results=[])
            return StandardResponse.success(data=data, message="Empty query after tokenization.")

        bm25_ranked = self._score_bm25(query_tokens, candidates)
        cosine_ranked = self._score_tfidf_cosine(query_tokens, candidates)
        fused = self._reciprocal_rank_fusion(bm25_ranked, cosine_ranked)

        top_items: List[SearchResultItem] = []
        for chunk_id, rrf_score, bm25_s, cos_s in fused[: request_payload.top_k]:
            if bm25_s <= 0.0 and cos_s <= 0.0:
                continue
            doc = self._documents[chunk_id]
            top_items.append(
                SearchResultItem(
                    score=round(rrf_score, 6),
                    content=doc["content"],
                    metadata={
                        **doc["metadata"],
                        "document_id": doc["document_id"],
                        "bm25_score": round(bm25_s, 4),
                        "cosine_score": round(cos_s, 4),
                    },
                )
            )

        data = HybridSearchQueryData(
            query=request_payload.query,
            top_k=request_payload.top_k,
            results=top_items,
        )
        return StandardResponse.success(data=data, message="Hybrid BM25 + Cosine + RRF search completed.")

    def _split_chunks(self, text: str, max_chars: int = 600) -> List[str]:
        cleaned = text.strip()
        if not cleaned:
            return []
        paragraphs = [p.strip() for p in re.split(r"\n{2,}", cleaned) if p.strip()]
        chunks: List[str] = []
        buf = ""
        for para in paragraphs:
            if len(buf) + len(para) + 2 <= max_chars:
                buf = f"{buf}\n\n{para}".strip()
            else:
                if buf:
                    chunks.append(buf)
                buf = para[:max_chars]
        if buf:
            chunks.append(buf)
        return chunks or [cleaned[:max_chars]]

    def _score_bm25(self, query_tokens: List[str], docs: List[Dict]) -> List[Tuple[str, float]]:
        n_docs = len(docs)
        avg_dl = sum(d["length"] for d in docs) / max(n_docs, 1)
        df: Counter = Counter()
        for doc in docs:
            for term in doc["tf"].keys():
                df[term] += 1

        scored: List[Tuple[str, float]] = []
        for doc in docs:
            score = 0.0
            for term in query_tokens:
                freq = doc["tf"].get(term, 0)
                if freq == 0:
                    continue
                n_qi = df.get(term, 0)
                idf = math.log((n_docs - n_qi + 0.5) / (n_qi + 0.5) + 1.0)
                denom = freq + BM25_K1 * (1.0 - BM25_B + BM25_B * (doc["length"] / max(avg_dl, 1e-9)))
                score += idf * ((freq * (BM25_K1 + 1.0)) / max(denom, 1e-9))
            scored.append((doc["chunk_id"], score))

        scored.sort(key=lambda x: x[1], reverse=True)
        return scored

    def _score_tfidf_cosine(self, query_tokens: List[str], docs: List[Dict]) -> List[Tuple[str, float]]:
        n_docs = len(docs)
        df: Counter = Counter()
        for doc in docs:
            for term in doc["tf"].keys():
                df[term] += 1

        def idf(term: str) -> float:
            return math.log((n_docs + 1.0) / (df.get(term, 0) + 1.0)) + 1.0

        q_tf = Counter(query_tokens)
        q_vec = {t: (cnt / len(query_tokens)) * idf(t) for t, cnt in q_tf.items()}
        q_norm = math.sqrt(sum(v * v for v in q_vec.values())) or 1e-9

        scored: List[Tuple[str, float]] = []
        for doc in docs:
            dot = 0.0
            d_norm_sq = 0.0
            for t, cnt in doc["tf"].items():
                w = (cnt / doc["length"]) * idf(t)
                d_norm_sq += w * w
                if t in q_vec:
                    dot += w * q_vec[t]
            d_norm = math.sqrt(d_norm_sq) or 1e-9
            scored.append((doc["chunk_id"], dot / (q_norm * d_norm)))

        scored.sort(key=lambda x: x[1], reverse=True)
        return scored

    def _reciprocal_rank_fusion(
        self,
        bm25_ranked: List[Tuple[str, float]],
        cosine_ranked: List[Tuple[str, float]],
    ) -> List[Tuple[str, float, float, float]]:
        bm25_map = {cid: (rank + 1, score) for rank, (cid, score) in enumerate(bm25_ranked)}
        cos_map = {cid: (rank + 1, score) for rank, (cid, score) in enumerate(cosine_ranked)}

        fused: List[Tuple[str, float, float, float]] = []
        for cid in bm25_map:
            r_bm25, s_bm25 = bm25_map[cid]
            r_cos, s_cos = cos_map.get(cid, (len(cosine_ranked) + 1, 0.0))
            rrf = (1.0 / (RRF_K + r_bm25)) + (1.0 / (RRF_K + r_cos))
            fused.append((cid, rrf, s_bm25, s_cos))

        fused.sort(key=lambda x: x[1], reverse=True)
        return fused
