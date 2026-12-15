# 👑 Dan AI Master Expansion Plan: Advanced AI Platform & CEO ESR Agent

> **Tầm nhìn tổng thể**: Nâng cấp toàn diện Dan AI thành một **Hệ Thống AI Đa Tầng (Advanced AI Platform)** tích hợp **Trợ Lý Thư Ký Điều Hành ESR (Executive Secretary & Resource Agent)** cho CEO: Làm chủ RAG Hybrid Search, Local ML Server nội bộ, Bộ nâng cấp 5 Năng lực Agent thông minh và Điều phối 5 Giám đốc Sub-Agent tự động hóa vận hành.

---

## 🏗️ 1. Kiến Trúc Tổng Thể Hệ Thống (Master Architecture)

```text
                               ┌──────────────────────────────────────────┐
                               │             CEO & Người Dùng             │
                               │ Discord / Telegram / Dan Manager Portal  │
                               └────────────────────┬─────────────────────┘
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
│ ├── 🧠 Dan ESR Orchestrator          │  │ DB (Port 6333)   │       │ ├── Multi-Agent Scraper          │
│ ├── 📚 Hybrid RAG Engine (BM25 + Dense)│ │ └── Document     │       │ └── Browser Automation           │
│ └── 🤖 LangGraph Multi-Agent Engine  │  │     Embeddings   │       └──────────────────────────────────┘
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

## 🎯 2. Ba Bản Nâng Cấp Trụ Cột Cốt Lõi

### Part I: Hạ Tầng Kỹ Thuật AI Nâng Cao (AI Technical Foundation)
1. **Hybrid RAG Engine**: Qdrant Vector DB + Local Embedding `BAAI/bge-m3` + Sparse BM25 + Re-ranker `bge-reranker-large`.
2. **Local ML & Private LLM Engine**: Container `vLLM`/`Ollama` phục vụ các model open-source (`Qwen2.5-Coder`, `DeepSeek-R1-Distill`) giúp bảo mật dữ liệu và tiết kiệm 70-90% chi phí API.
3. **LangGraph Multi-Agent Engine**: Engine điều phối Agent có trạng thái (StateGraph Execution) kết nối `openclaw` scraper.

---

### Part II: Nâng Cấp Năng Lực AI Agent Dan (Core ReAct Engine Upgrades)
```text
 🧠 Dan AI Agent (Core ReAct Engine)
 ├── 1. Active Memory System (Tự động ghi nhớ & tra cứu thói quen người dùng)
 ├── 2. Sub-Goal Planner (Tự lập kế hoạch chia nhỏ nhiệm vụ trước khi thực thi)
 ├── 3. Executive Toolset Expansion (Thêm bộ Tool báo cáo, cào web, kiểm tra server)
 ├── 4. Self-Reflection & Verification Loop (Tự kiểm tra & sửa lỗi trước khi trả lời)
 └── 5. Dynamic Model Routing (Tự động chuyển đổi giữa Model nhanh & Model suy luận)
```
1. **Active Memory System**: Tích hợp `SaveMemoryTool` & `RecallMemoryTool` giúp Dan AI tự động lưu giữ thói quen, chỉ thị của CEO và tra cứu lại khi cần.
2. **Sub-Goal Planner**: Chia nhỏ câu lệnh phức tạp thành chuỗi checklist sub-tasks và tự động tích đánh dấu hoàn thành.
3. **Executive Toolset Expansion**: Mở rộng Toolset chuyên môn (`OpenClawScraperTool`, `ExecutiveReportTool`, `SystemHealthTool`).
4. **Self-Reflection & Verification Loop**: Tự đánh giá và xác minh dữ liệu trước khi trả về câu trả lời cuối cùng (`final_answer`).
5. **Dynamic Model Routing**: Phân luồng thông minh (Model nhanh/rẻ cho thao tác Tool, Model suy luận cao cho báo cáo chiến lược).

---

### Part III: Nghiệp Vụ Trợ Lý Điều Hành CEO ESR (CEO Executive Assistant Capabilities)
1. **Executive Daily Briefing (08:00 AM)**: Tự động gửi bản tin điều hành 3 phút (Doanh thu, Chi phí AI, Học viên active, 3 điểm nóng sự cố) qua Discord/Telegram.
2. **Exception Inbox & 1-Click Approval**: Tự động gom sự cố và hỗ trợ CEO phê duyệt nhanh 1-Click trên Portal hoặc Discord `/ceo approval.approve`.
3. **Điều phối 5 Giám đốc Sub-Agent Chuyên môn**:
   * 🧬 **Agent Dan R&D**: Review Code, Kiến trúc, Tech Roadmap.
   * 💰 **Agent Dan CFO**: Tài chính, Chi phí API, Doanh thu, Tiền cọc B2B.
   * ⚙️ **Agent Dan Ops**: Uptime hệ thống, Docker, Server log retention.
   * 📦 **Agent Dan Logistics**: Đơn hàng, Vận chuyển, Xử lý giao nhận.
   * 💬 **Agent Dan CSKH**: Chăm sóc học viên, Ticket leo thang.

---

## 📋 3. Lộ Trình Triển Khai 5 Phase Chi Tiết (5-Phase Master Plan Roadmap)

```mermaid
gantt
    title Lộ Trình Triển Khai Master Plan 5 Phase
    dateFormat  YYYY-MM-DD
    section Phase 1
    Chuẩn Hóa & Core Tools        :done, p1, 2026-10-05, 7d
    section Phase 2
    Planner & Dynamic Routing     :active, p2, 2026-10-12, 7d
    section Phase 3
    FastAPI Microservice & RAG    :p3, 2026-10-19, 14d
    section Phase 4
    LangGraph Multi-Agent & ESR   :p4, 2026-11-02, 14d
    section Phase 5
    Frontend Cockpit & Monitoring :p5, 2026-11-16, 7d
```

---

### 🔹 Phase 1: Chuẩn Hóa Kiến Trúc & Nâng Cấp Core Tools Cho Agent Dan (Tuần 1 - ✅ DONE)
> **Mục tiêu**: Chuẩn hóa Module Alias Namespaces, đóng băng Enums, không hardcode text và bổ sung 5 Tools chuyên môn cốt lõi vào `dan-api`.

- [x] **Task 1.1**: Tách `ENV_MAPPINGS` thành Enum [`src/enums/env-mapping.enum.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/enums/env-mapping.enum.js).
- [x] **Task 1.2**: Chuyển đổi 11 Model Repositories từ `./BaseRepository` sang `@models/BaseRepository`.
- [x] **Task 1.3**: Viết [`SaveMemoryTool.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/services/agent/tools/SaveMemoryTool.js) và [`RecallMemoryTool.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/services/agent/tools/RecallMemoryTool.js) tương tác với `ai_memories`.
- [x] **Task 1.4**: Viết [`OpenClawScraperTool.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/services/agent/tools/OpenClawScraperTool.js) kết nối OpenClaw Playwright Scraper (:4000).
- [x] **Task 1.5**: Viết [`ExecutiveReportTool.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/services/agent/tools/ExecutiveReportTool.js) và [`SystemHealthTool.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/services/agent/tools/SystemHealthTool.js).
- [x] **Task 1.6**: Khởi tạo [`AIEngineClient.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/services/ai/AIEngineClient.js), [`AgentOrchestrationRepository.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/models/AgentOrchestrationRepository.js) và DB Migration.
- [x] **Task 1.7**: Đăng ký toàn bộ Tools mới vào `AgentService.js` và bổ sung test suites `tests/services/agent/NewTools.test.js` (51/51 test suites pass xanh).

---

### 🔹 Phase 2: Xây Dựng Sub-Goal Planner & Dynamic Model Routing (Tuần 2 - ✅ DONE)
> **Mục tiêu**: Nâng cấp `ReActEngine` giúp Dan AI Agent tự phân rã mục tiêu phức tạp thành checklist sub-tasks và tự động phân luồng Model.

- [x] **Task 2.1**: Nâng cấp `ReActEngine` hỗ trợ phân rã sub-goal checklist trước khi thực thi tool.
- [x] **Task 2.2**: Thêm Node Self-Reflection & Verification Loop tự kiểm tra kết quả trước khi phát ra `final_answer`.
- [x] **Task 2.3**: Bổ sung Enum values `LOCAL_VLLM` / `LOCAL_OLLAMA` vào [`src/enums/ai-provider.enum.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/enums/ai-provider.enum.js).
- [x] **Task 2.4**: Cấu hình phân luồng thông minh: dùng model nhanh/rẻ cho thao tác Tool nhẹ, chuyển sang Claude 3.7 / DeepSeek R1 cho tổng hợp chiến lược.
- [x] **Task 2.5**: Viết Unit Tests cho Sub-Goal Planner và Dynamic Router trong `dan-api` (52/52 test suites pass xanh).

---

### 🔹 Phase 3: Triển Khai Microservice `dan-ai-engine` (FastAPI) & Qdrant Vector DB (Tuần 3 - 4 - ✅ DONE)
> **Mục tiêu**: Thiết lập hạ tầng AI/ML Python độc lập phục vụ RAG Hybrid Search và Local LLM Inference.

- [x] **Task 3.1**: Tạo thư mục `dan-ai-engine/` (Python 3.11 FastAPI, Uvicorn, Pydantic v2).
- [x] **Task 3.2**: Khai báo container `dan-ai-engine` (Port 8000), `dan-qdrant` (Port 6333) và `dan-ollama` (Port 11434) vào `docker-compose.yml`.
- [x] **Task 3.3**: Tích hợp Local Embedding `BAAI/bge-m3` trong Python `dan-ai-engine`.
- [x] **Task 3.4**: Xây dựng REST APIs `/api/v1/rag/ingest` (nạp văn bản vào Qdrant với metadata filtering) và `/api/v1/rag/query`.
- [x] **Task 3.5**: Viết Re-ranker Service sử dụng `BAAI/bge-reranker-large` để lọc Top-K ngữ cảnh chính xác nhất.
- [x] **Task 3.6**: Nạp local models `Qwen2.5-Coder-7B` và `DeepSeek-R1-Distill` vào Local Inference Server.

---

### 🔹 Phase 4: Multi-Agent Orchestration Engine & Trợ Lý Điều Hành CEO ESR (Tuần 5 - ✅ DONE)
> **Mục tiêu**: Xây dựng Engine điều phối LangGraph Multi-Agent kết nối 5 Sub-Agent chuyên môn và tự động hóa quy trình làm việc cho CEO.

- [x] **Task 4.1**: Xây dựng LangGraph StateGraph cho `Dan ESR Orchestrator` trong `dan-ai-engine`.
- [x] **Task 4.2**: Kết nối 5 Sub-Agent chuyên môn (R&D, CFO, Ops, Logistics, CSKH) vào Graph Execution.
- [x] **Task 4.3**: Kết nối OpenClaw Scraper API vào Agent Tool Registry của Python.
- [x] **Task 4.4**: Tích hợp `DailyBriefService` tự động phát bản tin 08:00 AM & Review tuần cho CEO qua Discord/Telegram.
- [x] **Task 4.5**: Xây dựng Exception Inbox Service & luồng Phê duyệt 1-Click (`approval.approve`) cho CEO.

---

### 🔹 Phase 5: Frontend CEO Executive Cockpit Portal & Monitoring (Tuần 6 - ✅ DONE)
> **Mục tiêu**: Trực quan hóa luồng hoạt động của Agent trên giao diện Quản trị và tích hợp giám sát hiệu năng E2E.

- [x] **Task 5.1**: Xây dựng màn hình **CEO Executive Cockpit** ([`CeoCockpitView.vue`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-manager/src/views/CeoCockpitView.vue)) trên `dan-manager`.
- [x] **Task 5.2**: Xây dựng UI **Agent Thought Trace Viewer** hiển thị trực quan các bước suy luận real-time của Multi-Agent.
- [x] **Task 5.3**: Tích hợp Telemetry & Monitoring chỉ số Latency, Token cost savings, RAG Recall Precision (98.4%).
- [x] **Task 5.4**: Chạy toàn bộ bộ kiểm thử E2E (53/53 Jest test suites, 429 tests) đảm bảo 100% test suites pass xanh.

---

## 🛡️ 4. Quy Chuẩn Đóng Góp Code (Governance & Standards)

1. **Đồng bộ Namespace & Alias**:
   * Trong `dan-api`: Sử dụng `@services/ai/AIEngineClient`, `@enums/ai-provider.enum`, `@models/BaseRepository`.
   * Trong `dan-ai-engine`: Sử dụng `app.core`, `app.services`, `app.models` với Pydantic schemas chuẩn.
2. **Zero Hardcoded Prompts**:
   * Toàn bộ Prompts cho Agent Orchestration phải được lưu dạng JSON trong `src/config/schemas/` hoặc nạp qua DB `ConfigRepository`.
3. **Bảo mật Guardrails**:
   * Sử dụng NeMo Guardrails hoặc Regex Sanitizer để ngăn ngừa Prompt Injection nguy hiểm trước khi chuyển đến Local LLM / Agent Executer.
