# 🚀 Kế Hoạch Mở Rộng Dan AI Thành Hệ Thống AI Nâng Cao (RAG, Local ML & AI Agent Orchestration)

> **Mục tiêu chiến lược**: Nâng cấp hệ sinh thái Dan AI từ kiến trúc REST API / Multi-LLM Wrapper hiện tại thành một **Hệ thống AI Đa tầng (Tiered Advanced AI Platform)** sở hữu RAG Hybrid Search, Local ML Server độc lập và Engine Điều phối Multi-Agent (LangGraph Orchestration).

---

## 🏗️ 1. Kiến Trúc Tổng Thể (Hybrid Architecture Blueprint)

Giữ nguyên tính ổn định, tốc độ I/O cao của `dan-api` (Node.js Express), đồng thời bổ sung **`dan-ai-engine`** (Python FastAPI) chuyên trách xử lý AI/ML nặng.

```text
                               ┌─────────────────────────────────────────┐
                               │     Dan Manager & Learning Frontend     │
                               └────────────────────┬────────────────────┘
                                                    │ REST / WebSockets / SSE
                                                    ▼
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 🟢 dan-api (Node.js Express Gateway - Port 3000)                                                       │
│ ├── Auth / RBAC / Rate Limit                 ├── SSE Real-time Streaming                              │
│ ├── Repositories (BaseRepository / MySQL 8)  ├── Enums (@enums/env-mapping, @enums/ai-provider)        │
│ └── Gateway Services (@services/ai/AIEngineClient.js)                                                 │
└──────────────────┬────────────────────────────────┬────────────────────────────────┬───────────────────┘
                   │ gRPC / REST                    │ REST                           │ REST (Playwright)
                   ▼                                ▼                                ▼
┌──────────────────────────────────────┐  ┌──────────────────┐       ┌──────────────────────────────────┐
│ 🐍 dan-ai-engine (FastAPI - Port 8000)│  │ 🗄️ Qdrant Vector  │       │ 🦞 OpenClaw Worker (Port 4000)   │
│ ├── Hybrid RAG Engine (BM25 + Dense) │  │ DB (Port 6333)   │       │ ├── Multi-Agent Scraper          │
│ ├── LangGraph Multi-Agent Engine     │  │ └── Document     │       │ └── Browser Automation           │
│ └── Local Embedding (bge-m3)         │  │     Embeddings   │       └──────────────────────────────────┘
└──────────────────┬───────────────────┘  └──────────────────┘
                   │ OpenAI Protocol
                   ▼
┌──────────────────────────────────────┐
│ 🤖 dan-vllm / Ollama (Port 11434)    │
│ ├── Qwen-2.5-Coder-7B / Llama-3.1    │
│ └── DeepSeek-R1-Distill              │
└──────────────────────────────────────┘
```

---

## 🎯 2. Các Trụ Cột Kỹ Thuật Chính (Core Pillars)

### 📚 Pillar A: Hybrid RAG Engine (Retrieval-Augmented Generation)

1. **Vector Database**: Triển khai `Qdrant` làm container vector DB chính (hỗ trợ payload filtering theo `userId`, `topicId`, `stack`).
2. **Embedding Model**:
   * **Local Embedding**: Dùng `BAAI/bge-m3` (hỗ trợ đa ngôn ngữ Việt - Anh, Dense + Sparse vectors).
   * **Fallback Cloud**: OpenAI `text-embedding-3-small` / Gemini Embedding.
3. **Chiến lược Hybrid Search & Re-ranking**:
   * **Dense Search**: Qdrant Cosine Similarity.
   * **Sparse Search**: BM25 Keyword Search.
   * **Rank Fusion**: Reciprocal Rank Fusion (RRF).
   * **Re-ranker**: `BAAI/bge-reranker-large` để chọn Top-K ngữ cảnh chính xác nhất trước khi đưa vào LLM.
4. **Kiến trúc Ingestion Pipeline**:
   * Document Loaders (PDF, Markdown, Docx, Excel via `ExportService`/`ImportService`).
   * Semantic Chunking (Tách đoạn theo ngữ nghĩa thay vì cố định độ dài).

---

### 🏠 Pillar B: Local ML & Private LLM Engine

1. **Inference Server**: Triển khai `vLLM` (cho GPU) hoặc `Ollama` (cho CPU/Apple Silicon / Docker server).
2. **Danh mục Model Nội bộ (Private Models)**:
   * **Lập trình & Code Generation**: `Qwen2.5-Coder-7B-Instruct` / `DeepSeek-Coder-V2`.
   * **Suy luận & Phân tích (Reasoning)**: `DeepSeek-R1-Distill-Qwen-14B` / `Llama-3.1-8B-Instruct`.
   * **Xử lý nhanh & Phân loại**: `Phi-3.5-mini-instruct`.
3. **Tích hợp vào `dan-api` Provider Catalog**:
   * Bổ sung provider vào [`src/enums/ai-provider.enum.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/enums/ai-provider.enum.js): `LOCAL_VLLM`, `LOCAL_OLLAMA`.
   * Giữ nguyên giao diện tiêu chuẩn `AIFactory.create(AiProvider.LOCAL_VLLM)` mà không làm thay đổi các controllers hiện tại.

---

### 🤖 Pillar C: AI Agent Orchestration (LangGraph Multi-Agent Engine)

Xây dựng Engine Điều phối Đa Agent có trạng thái (Stateful Graph Execution):

```mermaid
graph TD
    UserRequest[User Request via dan-api] --> PlannerAgent[Planner Agent]
    PlannerAgent --> RAGAgent[RAG Retriever Agent]
    PlannerAgent --> ScraperAgent[OpenClaw Scraper Agent]
    RAGAgent --> EvaluatorAgent[Evaluator / Critic Agent]
    ScraperAgent --> EvaluatorAgent
    EvaluatorAgent -- "Needs Correction" --> PlannerAgent
    EvaluatorAgent -- "Approved Result" --> Response[Response Stream to dan-api]
```

1. **Các Sub-Agent Chuyên Biệt**:
   * **Planner Agent**: Phân tích câu hỏi phức tạp, chia nhỏ thành Execution Plan.
   * **RAG Agent**: Truy vấn tri thức từ Qdrant Vector DB (Tech Stack, Vocab, IELTS).
   * **Scraper Agent**: Gọi trực tiếp REST API `openclaw` (Port 4000) để cào dữ liệu web real-time.
   * **Evaluator Agent**: Tự động chấm điểm, phát hiện hallucination và kiểm tra chất lượng câu trả lời trước khi gửi lại cho người dùng.
2. **State Persistence & Human-in-the-loop**:
   * Sử dụng Redis / SQLite Checkpointer trong LangGraph để lưu vết lịch sử suy luận.
   * Hỗ trợ tạm dừng agent (Interrupt) để chờ Quản trị viên duyệt (Approval Flow) qua `dan-manager`.

---

## 📋 3. Danh Sách Nhiệm Vụ Chi Tiết (Actionable Task Checklist)

### 🛠️ Group 1: Hạ Tầng Docker & Khởi Tạo Microservice
- [x] **Task 1.1**: Tạo thư mục `dan-ai-engine/` với cấu trúc `app/api`, `app/core`, `app/services`, `app/schemas`.
- [x] **Task 1.2**: Khai báo `Dockerfile` cho `dan-ai-engine` (Python 3.11-slim, FastAPI, Uvicorn).
- [x] **Task 1.3**: Thêm container `dan-qdrant` (`qdrant/qdrant:latest`) vào `docker-compose.yml` (Port `6333:6333`).
- [x] **Task 1.4**: Thêm container `dan-ollama` / `dan-vllm` vào `docker-compose.yml` (Port `11434:11434`).
- [x] **Task 1.5**: Cấu hình healthcheck và mạng nội bộ Docker cho 5 container (`dan-api`, `dan-ai-engine`, `openclaw`, `dan-qdrant`, `dan-ollama`).

### 📚 Group 2: RAG Pipeline & Vector DB (`dan-ai-engine`)
- [x] **Task 2.1**: Cài đặt `qdrant-client`, `sentence-transformers`, `fastembed`, `pypdf`, `langchain-text-splitters`.
- [x] **Task 2.2**: Xây dựng service nạp Local Embedding `BAAI/bge-m3` trong `dan-ai-engine`.
- [x] **Task 2.3**: Viết REST API `/api/v1/rag/ingest` tiếp nhận tài liệu và lưu vector vào Qdrant với metadata filtering (`user_id`, `category`).
- [x] **Task 2.4**: Viết REST API `/api/v1/rag/query` thực hiện Hybrid Search (Dense + Sparse BM25) & Reciprocal Rank Fusion (RRF).
- [x] **Task 2.5**: Viết Re-ranker Service dùng `BAAI/bge-reranker-large` để chọn Top-K kết quả.

### 🏠 Group 3: Private LLM Server & Provider Catalog Integration
- [x] **Task 3.1**: Tải model `Qwen2.5-Coder-7B-Instruct` và `DeepSeek-R1-Distill-Qwen-14B` vào Local Inference Server.
- [x] **Task 3.2**: Bổ sung enum values `LOCAL_VLLM: 'local-vllm'` và `LOCAL_OLLAMA: 'local-ollama'` vào [`src/enums/ai-provider.enum.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/enums/ai-provider.enum.js).
- [x] **Task 3.3**: Cập nhật `AIFactory.js` trong `dan-api` hỗ trợ khởi tạo `LocalLLMProvider` giao tiếp qua chuẩn OpenAI API.
- [x] **Task 3.4**: Thêm cấu hình `LOCAL_LLM_URL` vào `.env` và `ConfigRepository`.

### 🤖 Group 4: LangGraph Multi-Agent Engine (`dan-ai-engine`)
- [x] **Task 4.1**: Cài đặt `langgraph`, `langchain-core` trong `dan-ai-engine`.
- [x] **Task 4.2**: Xây dựng `PlannerAgent` phân tích câu hỏi và tạo Execution Graph.
- [x] **Task 4.3**: Xây dựng `RAGAgent` gọi service Hybrid Search trong `dan-ai-engine`.
- [x] **Task 4.4**: Xây dựng `ScraperAgent` gửi HTTP POST sang `openclaw` (Port 4000) thực hiện cào dữ liệu web.
- [x] **Task 4.5**: Xây dựng `EvaluatorAgent` kiểm tra mức độ khớp đáp án & hallucination.
- [x] **Task 4.6**: Cấu hình `RedisSaver` / `MemorySaver` checkpointer cho LangGraph để hỗ trợ interrupt & resume.

### 🔌 Group 5: Gateways & API Integration (`dan-api`)
- [x] **Task 5.1**: Tạo `AIEngineClient.js` trong `dan-api/src/services/ai/` giao tiếp với `dan-ai-engine` (Port 8000).
- [x] **Task 5.2**: Tạo migration MySQL tạo bảng `agent_orchestration_runs` (lưu log luồng chạy của Multi-Agent).
- [x] **Task 5.3**: Viết `AgentOrchestrationRepository` kế thừa `BaseRepository` để lưu vết các bước suy luận.
- [x] **Task 5.4**: Mở rộng `AgentController` trong `dan-api` hỗ trợ các route `/api/agent/orchestrate` và SSE stream response.

### 🖥️ Group 6: Frontend UI Trace & Testing (`dan-manager` & `dan-api`)
- [x] **Task 6.1**: Cập nhật giao diện Chat trong `dan-manager` hiển thị Thought Process / Step Trace của Multi-Agent.
- [x] **Task 6.2**: Viết Unit Tests (Pytest) cho các API Ingest & Query trong `dan-ai-engine`.
- [x] **Task 6.3**: Viết Integration Tests (Jest) trong `dan-api` cho `AIEngineClient` và Provider mới.
- [x] **Task 6.4**: Chạy kiểm thử toàn bộ hệ thống (`npm test` pass xanh 100%).

---

## 🗓️ 4. Lộ Trình Triển Khai Chi Tiết (4-Phase Implementation Plan)

### 🔹 Giai đoạn 1: Khởi tạo Microservice `dan-ai-engine` & Vector DB (Tuần 1 - 2)
* [ ] Thực hiện các task thuộc **Group 1** và **Group 2**.
* [ ] Kiểm thử khả năng nạp và truy vấn Vector tri thức Tech Stack / Vocab.

### 🔹 Giai đoạn 2: Tích hợp Local ML Server (vLLM / Ollama) (Tuần 3)
* [ ] Thực hiện các task thuộc **Group 3**.
* [ ] Đảm bảo `dan-api` có thể gọi mượt mà `LOCAL_VLLM` / `LOCAL_OLLAMA`.

### 🔹 Giai đoạn 3: Multi-Agent Orchestration Engine (Tuần 4 - 5)
* [ ] Thực hiện các task thuộc **Group 4** và **Group 5**.
* [ ] Kết nối hoàn chỉnh Planner $\rightarrow$ RAG $\rightarrow$ OpenClaw Scraper $\rightarrow$ Evaluator.

### 🔹 Giai đoạn 4: Integration, Testing & Monitoring (Tuần 6)
* [ ] Thực hiện các task thuộc **Group 6**.
* [ ] Đảm bảo toàn bộ 50 Test Suites / 420+ Unit tests trong `dan-api` tiếp tục pass xanh.

---

## 🛡️ 5. Quy Chuẩn Đóng Góp Code (Governance & Standards)

1. **Đồng bộ Namespace & Alias**:
   * Trong `dan-api`: Sử dụng `@services/ai/AIEngineClient`, `@enums/ai-provider.enum`.
   * Trong `dan-ai-engine`: Sử dụng `app.core`, `app.services`, `app.models` với Pydantic schemas chuẩn.
2. **Zero Hardcoded Prompts**:
   * Toàn bộ Prompts cho Agent Orchestration phải được lưu dạng JSON trong `src/config/schemas/` hoặc nạp qua DB `ConfigRepository`.
3. **Bảo mật Guardrails**:
   * Sử dụng NeMo Guardrails hoặc Regex Sanitizer để ngăn ngừa Prompt Injection nguy hiểm trước khi chuyển đến Local LLM / Agent Executer.
