# Kế Hoạch Triển Khai: Nâng Cấp Hệ Thống Dan AI & OpenClaw Thành Autonomous Agentic Ecosystem

> **Tài liệu đặc tả kiến trúc & Lộ trình triển khai kỹ thuật hợp nhất**  
> **Dự án**: `dan_ai/dan-api` & `dan_ai/openclaw`  
> **Ngôn ngữ & Nền tảng**: Node.js (v20+), Express.js, MySQL, Zod, Playwright, MCP, OOP & SOLID Architecture  
> **Mục tiêu**: Nâng cấp `dan-api` thành ReAct AI Agent tương tác đa kênh và biến `openclaw` thành một **Autonomous Execution Platform & MCP Server thực thụ**, sở hữu 5 Domain Agents thông minh với khả năng tự động hóa và chạy worker bất đồng bộ.

---

## 1. Bối cảnh & Đánh Giá Thực Trạng

### 1.1 Thực trạng `dan-api`
- Đã có cấu trúc OOP & SOLID cơ bản (`src/controllers/`, `src/services/`, `src/models/`, `src/bots/`).
- Đã tích hợp 3 SDK LLM lớn: Anthropic Claude (`@anthropic-ai/sdk`), Google Gemini (`@google/generative-ai`), OpenAI (`openai`).
- Đang có prototype sơ khai: `ToolRegistry.js` (schema tĩnh) và `AgentLoop.js` (hardcoded `MAX_ITERATIONS = 2`, bị phụ thuộc hoàn toàn vào OpenClaw như một HTTP proxy).
- **Điểm nghẽn**: Chưa có validation tham số chặt chẽ tại runtime (dễ lỗi khi LLM sinh sai kiểu dữ liệu), chưa có cơ chế đăng ký Tool động (Pluggable Tools), và chưa lưu vết suy luận (Scratchpad/Audit trail) vào Database.

### 1.2 Thực trạng `openclaw`
- **Điểm mạnh**:
  - Đã có năng lực tự động hoá web mạnh mẽ qua **Playwright** (`/crawl`, `/automate`), HTTP Proxy (`/fetch`), và tìm kiếm (`/search`).
  - Kiến trúc Clean Architecture bài bản: chia lớp `controllers`, `services`, `repositories`, `policy`, `validations` (AJV), Swagger UI / OpenAPI Spec.
  - Đã có thiết kế ban đầu cho 5 Domain Agents (`dan_cfo`, `dan_logistics`, `dan_ops`, `dan_cskh`, `dan_rnd`), cơ chế phân quyền (Signature Policy, HMAC Webhook), Approval Gate và CEO Commands.
- **Điểm nghẽn để trở thành "OpenClaw thực thụ"**:
  1. *Chưa có "Bộ não LLM Agentic" thực thụ*: Các Domain Agent hiện tại chủ yếu là deterministic proposal builders (`BaseProposalAgent`), tính toán dựa trên rule cứng, chưa có LLM độc lập để tự suy luận và tự chọn công cụ theo ngữ cảnh biến động.
  2. *Bị thu hẹp thành HTTP Tool Proxy*: `dan-api` chỉ gọi `openclaw` qua các endpoint đơn lẻ, chưa kích hoạt được sức mạnh điều phối (Orchestration) và 5 phòng ban của OpenClaw.
  3. *Thiếu Asynchronous Job Queue*: Các tác vụ Playwright nặng hoặc đối soát tài chính lớn chạy qua HTTP Request đồng bộ dễ bị timeout hoặc nghẽn server.
  4. *Chưa có chuẩn MCP (Model Context Protocol)*: Đang sử dụng REST API tùy biến, chưa tận dụng được chuẩn mở MCP của Anthropic.

---

## 2. Kiến trúc Hệ Sinh Thái Hợp Nhất (Dan AI $\leftrightarrow$ OpenClaw)

```mermaid
flowchart TD
    User([Người dùng: Telegram / Discord / Web Cockpit]) <--> DanAPI[dan-api: Conversational Cockpit & ReAct Agent]
    
    subgraph Dan_API_Core [dan-api Core]
        DanAPI --> ToolReg[Tool Registry: Zod Validation]
        DanAPI --> ReAct[ReAct Engine: Thought -> Action -> Observation]
        DanAPI --> MemService[Memory Service: Scratchpad & Long-term Profile]
        MemService <--> MySQL[(MySQL: conversations, ai_memories, agent_runs)]
    end

    ToolReg -->|MCP Client / REST| OpenClaw[openclaw: Autonomous Execution Platform]

    subgraph OpenClaw_Platform [openclaw Execution Platform]
        OpenClaw --> MCPServer[MCP Server Layer: Standardized Tools]
        OpenClaw --> Queue[Async Job Queue: BullMQ / Background Worker]
        OpenClaw --> WebEngine[Headless Browser: Playwright + Stealth Plugin]
        
        OpenClaw --> Orchestrator[Domain Orchestrator]
        Orchestrator --> CFO[đần CFO: ReAct Audit & Refund]
        Orchestrator --> LOG[đần Logistics: Inventory & Pricing]
        Orchestrator --> OPS[đần Ops: SLA & Incident]
        Orchestrator --> CSKH[đần CSKH: Sentiment & Tickets]
        Orchestrator --> RND[đần R&D: Menu & Competitor Intel]
    end

    OpenClaw <-->|Signed Webhook / REST| SSOT[(Business SSOT: Ecommerce, Kho, Đơn hàng)]
```

---

## 3. Cấu Trúc Thư Mục Hệ Thống

### 3.1 Trong `dan-api` (`src/services/agent/`)
```
dan-api/src/
├── services/
│   ├── agent/
│   │   ├── core/
│   │   │   ├── BaseTool.js            # Abstract Class cho mọi Tool
│   │   │   ├── ToolAdapter.js         # Convert Zod Schema -> OpenAI / Gemini / Claude format
│   │   │   ├── ToolRegistry.js        # Dynamic registry, lookup & execution validation
│   │   │   └── ReActEngine.js         # Core Execution Loop (Thought-Action-Observation)
│   │   ├── tools/                     # Các Tools độc lập
│   │   │   ├── MySQLQueryTool.js      # Truy vấn dữ liệu MySQL an toàn (Read-only Guardrails)
│   │   │   ├── ExcelReaderTool.js     # Đọc, tóm tắt và trích xuất bảng tính Excel
│   │   │   ├── TelegramNotifyTool.js  # Cho phép Agent chủ động gửi tin nhắn Telegram
│   │   │   ├── DiscordNotifyTool.js   # Gửi thông báo đến Discord Channel
│   │   │   └── OpenClawMCPTool.js     # Kết nối gọi toàn bộ công cụ của OpenClaw qua MCP
│   │   └── memory/
│   │       ├── AgentStateRepository.js# Quản lý bảng agent_runs và agent_steps
│   │       └── AgentMemoryService.js  # Điều phối Short-term & Long-term Context
│   └── ai/                            # AI Providers (Gemini, Claude, OpenAI)
├── controllers/
│   └── AgentController.js             # API /api/agent/chat (hỗ trợ SSE stream)
└── routes/
    └── agentRoutes.js                 # Định tuyến REST & SSE
```

### 3.2 Trong `openclaw` (`src/`)
```
openclaw/src/
├── mcp/                               # TẦNG MỚI: MCP Server
│   ├── MCPServer.js                   # Server chuẩn @modelcontextprotocol/sdk
│   └── tools/                         # MCP Tool Definitions (Search, Crawl, Automate, Audit)
├── queue/                             # TẦNG MỚI: Asynchronous Task Queue
│   ├── JobQueue.js                    # Quản lý queue cho Playwright & Long tasks
│   └── workers/                       # Worker chạy ngầm ngoài main HTTP thread
├── services/
│   ├── ai/
│   │   └── agents/                    # 5 Domain Agents nâng cấp lên ReAct Brain
│   │       ├── base-react.agent.js    # Base Agent có LLM Runner
│   │       ├── cfo.agent.js           # CFO Agent với LLM Audit & Fraud Detection
│   │       ├── logistics.agent.js     # Logistics với Competitor Price Monitoring
│   │       ├── ops.agent.js
│   │       ├── cskh.agent.js
│   │       └── rnd.agent.js
│   └── web/                           # Nâng cấp Playwright với Stealth Plugin
│       ├── crawl.service.js
│       └── automate.service.js
```

---

## 4. Đặc Tả Kỹ Thuật Chi Tiết

### 4.1 Module 1: Tool Registry & Schema Validation với Zod (`dan-api`)
- **Cài đặt thư viện**: `npm install zod zod-to-json-schema`
- **Lớp cơ sở `BaseTool`**: Định nghĩa chuẩn OOP với `name`, `description`, `schema` (Zod object) và hàm `execute(args, context)`.
- **Runtime Validation**: Mọi lời gọi từ LLM đều đi qua `tool.schema.parse(rawArgs)` trước khi thực thi. Nếu LLM truyền sai tham số, Zod sẽ trả về chi tiết lỗi để Engine tự phục hồi thay vì làm sập ứng dụng.
- **ToolAdapter**: Tự động chuyển đổi Zod schema thành định dạng của OpenAI, Gemini (`functionDeclarations`), và Claude (`input_schema`).
- **Core Tools nội bộ**:
  - `MySQLQueryTool`: Chỉ cho phép `SELECT`, regex chặn tuyệt đối các lệnh DDL/DML thay đổi cấu trúc/dữ liệu.
  - `ExcelReaderTool`: Đọc và trích xuất bảng tính Excel với thư viện `xlsx`.
  - `TelegramNotifyTool` / `DiscordNotifyTool`: Gửi thông báo chủ động đến các kênh chat.

---

### 4.2 Module 2: ReAct Execution Engine & Self-Healing (`dan-api`)
- **Chu trình ReAct**:
  1. `User Request` $\rightarrow$ LLM suy nghĩ (`Thought`).
  2. LLM chọn gọi Tool (`Action` + `Action Input`).
  3. `ToolRegistry` validate bằng Zod và thực thi Tool.
  4. Thu thập kết quả thực thi (`Observation`).
  5. **Self-Healing**: Nếu Tool ném Exception hoặc Zod báo lỗi, đóng gói thông điệp lỗi thành `Observation: Error [chi tiết lỗi]`. Đẩy lại vào context để LLM tự phân tích và sửa lại tham số ở bước tiếp theo.
  6. Lặp lại cho đến khi LLM đưa ra `Final Answer` (hoặc chạm ngưỡng `maxSteps = 8`).
- **Event Streaming**: Bắn các event `tool_start`, `tool_end`, `thought` qua SSE để Telegram Bot và Web Dashboard hiển thị trạng thái real-time (`[⏳ Đang tra cứu MySQL...]`, `[🔎 Đang cào dữ liệu qua OpenClaw...]`).

---

### 4.3 Module 3: Memory & State Management với MySQL (`dan-api`)
Tạo 2 bảng mới phục vụ Scratchpad Audit và phục hồi trạng thái:

```sql
CREATE TABLE IF NOT EXISTS agent_runs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(100) NOT NULL,
    platform VARCHAR(50) NOT NULL DEFAULT 'web',
    channel_id VARCHAR(100) NULL,
    prompt TEXT NOT NULL,
    status ENUM('running', 'success', 'failed', 'timeout') DEFAULT 'running',
    final_answer LONGTEXT NULL,
    total_steps INT DEFAULT 0,
    total_tokens_in INT DEFAULT 0,
    total_tokens_out INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_platform (user_id, platform),
    INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agent_steps (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    run_id VARCHAR(36) NOT NULL,
    step_index INT NOT NULL,
    thought TEXT NULL,
    tool_name VARCHAR(100) NULL,
    tool_input JSON NULL,
    tool_output LONGTEXT NULL,
    duration_ms INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (run_id) REFERENCES agent_runs(id) ON DELETE CASCADE,
    INDEX idx_run_step (run_id, step_index)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

### 4.4 Module 4: Nâng Cấp OpenClaw Thành Autonomous Execution Platform

#### A. Chuẩn hóa thành MCP Server (Model Context Protocol)
- Tích hợp `@modelcontextprotocol/sdk` vào `openclaw`.
- Mở rộng các Tool hiện tại thành chuẩn MCP:
  - `openclaw_search`: Tìm kiếm web thời gian thực.
  - `openclaw_crawl`: Đọc toàn bộ nội dung web dạng Markdown/Text bằng Playwright.
  - `openclaw_automate`: Thực thi chuỗi thao tác form, click, screenshot.
  - `openclaw_cfo_audit`: Chạy đối soát tài chính và phát hiện bất thường doanh thu.
  - `openclaw_inventory_check`: Kiểm tra tồn kho và cảnh báo nhập hàng.
- **Hiệu quả**: `dan-api` chỉ cần kết nối qua 1 MCP Client duy nhất là có thể sử dụng toàn bộ công cụ của OpenClaw một cách tự động và linh hoạt.

#### B. Trao "Bộ Não LLM" cho 5 Domain Agents
- Nâng cấp `BaseProposalAgent` thành `BaseReActAgent` (tích hợp AIProvider LLM):
  - **`dan_cfo`**: Khi đối soát có chênh lệch (`variance > 0`), LLM tự phân tích lịch sử các đơn hoàn tiền, kiểm tra IP/thông tin khách hàng để đánh giá rủi ro gian lận và viết bản phân tích giải trình cho CEO thay vì chỉ trả về con số khô khan.
  - **`dan_logistics`**: Dùng Playwright tự động cào giá bán của đối thủ trên Shopee/Lazada/Tiki $\rightarrow$ Tự dùng LLM so sánh với biên lợi nhuận hiện tại của công ty $\rightarrow$ Đề xuất chiến lược giá cạnh tranh.
  - **`dan_cskh`**: Phân tích thái độ khách hàng (Sentiment), tự soạn phản hồi mềm mỏng và đề xuất voucher phù hợp dựa trên giá trị vòng đời khách hàng.

#### C. Asynchronous Job Queue cho tác vụ nặng
- Tích hợp hàng đợi Job (BullMQ / Redis hoặc MySQL Queue Service):
  - Các tác vụ cào dữ liệu nhiều trang hoặc chạy kịch bản tự động hóa dài hơi sẽ được đưa vào Queue.
  - OpenClaw trả ngay `202 Accepted` kèm `job_id`.
  - Worker xử lý ngầm trong container riêng, không làm nghẽn Event Loop của Express.
  - Khi hoàn thành, OpenClaw kích hoạt Webhook trả kết quả về `dan-api` để thông báo cho CEO qua Telegram/Discord.

#### D. Nâng cấp Stealth Browser cho Playwright
- Bổ sung `playwright-extra` và `puppeteer-extra-plugin-stealth` vào [package.json](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/openclaw/package.json).
- Hỗ trợ vượt qua Cloudflare Bot Check và hạn chế bị chặn IP khi thực hiện nghiên cứu thị trường.
- Tự động chụp Snapshot/Screenshot và lưu vào thư mục `public/snapshots/` để làm bằng chứng (Evidence) đính kèm trong các Proposal gửi CEO.

---

## 5. Lộ Trình Triển Khai Hợp Nhất (6 Giai Đoạn)

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ GIAI ĐOẠN 1     │     │ GIAI ĐOẠN 2     │     │ GIAI ĐOẠN 3     │
│ Nền tảng Zod,   │ ──> │ ReAct Engine &  │ ──> │ OpenClaw MCP    │
│ Migration DB &  │     │ Core Tools      │     │ Server & Web    │
│ Tool Registry   │     │ (MySQL, Excel)  │     │ Stealth Layer   │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │
         ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ GIAI ĐOẠN 4     │     │ GIAI ĐOẠN 5     │     │ GIAI ĐOẠN 6     │
│ 5 Domain Agents │ ──> │ Async Job Queue │ ──> │ REST SSE API,   │
│ sở hữu LLM ReAct│     │ & Webhook Sync  │     │ Telegram & Bot  │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

| Giai đoạn | Hạng mục công việc chi tiết | Target Service | Output chính |
| :--- | :--- | :--- | :--- |
| **P1** | Cài đặt `zod`, `zod-to-json-schema`, tạo migration bảng `agent_runs`, `agent_steps` | `dan-api` | Schema MySQL & `BaseTool`, `ToolRegistry` |
| **P2** | Xây dựng `ReActEngine` (Self-Healing) + `MySQLQueryTool`, `ExcelReaderTool` | `dan-api` | Vòng lặp ReAct chạy mượt mà, query DB an toàn |
| **P3** | Chuẩn hóa OpenClaw thành **MCP Server**, tích hợp `stealth-plugin` cho Playwright | `openclaw` | MCP Server expose các web tools chuẩn quốc tế |
| **P4** | Nâng cấp 5 Domain Agents (`dan_cfo`, `dan_logistics`...) sở hữu LLM ReAct Brain | `openclaw` | Domain Agents tự suy luận và giải quyết tình huống |
| **P5** | Xây dựng Asynchronous Job Queue cho tác vụ nặng & Webhook callback | `openclaw` | Xử lý cào web/audit nền không nghẽn server |
| **P6** | Tích hợp Route `/api/agent/chat` (SSE stream) & cập nhật Telegram/Discord Bot | `dan-api` | Trải nghiệm người dùng hoàn chỉnh đa kênh |

---

## 6. Tiêu Chuẩn Bảo Mật & Giám Sát (Guardrails)

1. **SQL Injection & Data Corruption Defense**:
   - `MySQLQueryTool` chỉ sử dụng quyền Read-only (`SELECT`), từ chối mọi câu lệnh chứa cấu trúc chỉnh sửa dữ liệu.
2. **Loop & Token Quota Protection**:
   - Giới hạn cứng `maxSteps = 8` và timeout tối đa 90 giây cho mỗi lượt ReAct để chống rò rỉ token và vòng lặp vô tận.
3. **HMAC Webhook Verification**:
   - Mọi giao tiếp giữa OpenClaw và Business SSOT / `dan-api` bắt buộc phải có chữ ký HMAC SHA-256 (`x-signature-sha256`) và Timestamp chống tấn công Replay Attack.
4. **Approval Gate (Human-In-The-Loop)**:
   - Các hành động nhạy cảm (như thực hiện hoàn tiền đơn hàng của CFO hoặc đổi giá sản phẩm trên sàn) bắt buộc phải tạo bản ghi Approval và chỉ được kích hoạt sau khi CEO bấm phê duyệt trên Cockpit/Telegram.
