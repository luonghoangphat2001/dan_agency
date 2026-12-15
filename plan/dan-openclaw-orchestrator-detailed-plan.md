# Plan Thực Thi: OpenClaw Orchestrator Điều Khiển 5 “Đần Agents”

## 1. Mục tiêu và nguyên tắc kiến trúc

Xây dựng OpenClaw Orchestrator để tiếp nhận sự kiện từ hệ thống ecommerce, giao việc cho 5 domain agents, xin CEO phê duyệt khi cần và ghi kết quả trở lại hệ thống business.

Các nguyên tắc bắt buộc:

- `My_Ecommerce/dashboard` là **SSOT duy nhất của công ty** cho order, inventory, product/menu, finance và CSKH business data.
- `Dan/openclaw` là execution engine/orchestrator: intake event, điều phối workflow, gọi agents, approval và sync kết quả về SSOT.
- `Dan/dan_ai` là Discord/control adapter và lớp chuyển đổi trong giai đoạn đầu.
- `Dan/dan_ai/dashboard` là **cockpit riêng của CEO** để chat/ra lệnh, phê duyệt, xem brief, điều chỉnh model và kiểm soát khẩn cấp; không phải dashboard nghiệp vụ chung của công ty.
- OpenClaw không được giữ bản sao cuối cùng của order, tồn kho, giá, ledger hoặc trạng thái business.
- Agent chỉ được gọi các action nằm trong allowlist và phải tạo audit trail.

```mermaid
flowchart TD
    CEO[CEO trên Discord] <--> DanAI[dan_ai / Discord Adapter]
    DanAI <--> OC[Dan/openclaw Orchestrator]
    SSOT[My_Ecommerce/dashboard<br/>Business SSOT] -->|Signed webhook| OC
    OC --> WF[Workflow + Idempotency + Audit]
    WF --> RND[đần R&D]
    WF --> LOG[đần Logistics]
    WF --> CFO[đần CFO]
    WF --> OPS[đần Ops]
    WF --> CSKH[đần CSKH]
    OC -->|Approved/allowed command| SSOT
    SSOT -->|Final business state| OC
```

## 2. Phân vai các thành phần

### `My_Ecommerce/dashboard` — SSOT business

Sở hữu dữ liệu và transaction cuối cùng:

- đơn hàng và trạng thái đơn;
- sản phẩm, menu, giá và công thức nếu đã được mô hình hóa;
- tồn kho, nguyên vật liệu và purchase order;
- doanh thu, hoàn tiền, chi phí và ledger;
- ticket, đánh giá và lịch sử chăm sóc khách hàng.

Dashboard phát webhook outbound cho các sự kiện cần xử lý và cung cấp REST API/service account để OpenClaw đọc hoặc thực thi action đã được cấp quyền.

`My_Ecommerce/dashboard` đồng thời cung cấp 5 bộ quản lý phòng ban:

- Workspace R&D quản lý task, menu/recipe proposal, experiment, KPI, SOP và report của `dan_rnd`.
- Workspace Logistics quản lý inventory alert, purchase proposal, task, KPI, SOP và report của `dan_logistics`.
- Workspace CFO quản lý reconciliation, refund/financial proposal, task, KPI, SOP và report của `dan_cfo`.
- Workspace Ops quản lý live order, incident, SLA, task, KPI, SOP và report của `dan_ops`.
- Workspace CSKH quản lý review/ticket, response/voucher proposal, task, KPI, SOP và report của `dan_cskh`.

Các workspace chỉ hiển thị và thao tác dữ liệu đúng phòng ban. OpenClaw cung cấp workflow/runtime data qua API; business data vẫn lấy từ SSOT Ecommerce.

### `Dan/openclaw` — Orchestrator

Chịu trách nhiệm:

- xác thực và chuẩn hóa webhook;
- lưu event và chống xử lý trùng;
- tạo và điều phối workflow;
- dispatch agent theo event/action;
- phân loại risk và tạo approval request;
- gọi API SSOT với retry, timeout và correlation ID;
- audit, retry, dead-letter và reconciliation.

OpenClaw hiện tại mới có các tool `/search`, `/fetch`, `/crawl`, `/automate`; phần orchestrator là năng lực cần bổ sung trên cùng codebase `Dan/openclaw`, không tạo nested project song song.

### 2.1 Mục tiêu mở rộng OpenClaw ở mức nền tảng điều khiển thông minh

OpenClaw không chỉ là webhook router hoặc HTTP proxy. Trong code update này, OpenClaw được mở rộng thành **Agent Control Platform** có khả năng:

- hiểu event và mục tiêu nghiệp vụ từ SSOT;
- lập kế hoạch nhiều bước, chia task và chạy task độc lập song song;
- chọn agent, model và tool phù hợp theo loại công việc;
- duy trì context, memory và lịch sử workflow có kiểm soát;
- tự kiểm tra proposal bằng policy, schema và business invariant;
- retry, compensate, resume và recover sau lỗi;
- xin CEO approval đúng thời điểm và tiếp tục workflow sau approval;
- tạo daily report, alert, KPI, anomaly và recommendation;
- tiếp nhận feedback để cải thiện routing/prompt/policy version, không tự sửa business rule;
- cung cấp health, metrics, trace, audit, replay và operator control;
- mở rộng thêm channel, agent, tool, model và domain mà không sửa core.

LLM chỉ đóng vai trò planner/reasoner trong vùng được kiểm soát. Quyết định cuối cùng về quyền hạn, dữ liệu và transaction phải đi qua policy engine và API của `My_Ecommerce/dashboard`.

```text
Event Intake
  → Context Builder / Memory
  → Planner / Task Decomposer
  → Agent & Model Router
  → Parallel Worker Graph
  → Policy / Risk / Approval Guard
  → Tool & SSOT Execution
  → Verification / Reconciliation
  → Audit / Feedback / Report
```

Các capability này phải là module/service riêng có interface và test độc lập; không gom toàn bộ logic vào một `OrchestratorService` khổng lồ.

### `Dan/dan_ai` — Discord/control adapter 

Chịu trách nhiệm:

- cung cấp dashboard/cockpit riêng cho CEO;
- nhận lệnh chiến lược và gửi thông báo Discord;
- hiển thị approval request;
- chuyển lệnh CEO thành command DTO;
- gửi daily/weekly/strategy report và workflow notification;
- hiển thị exception inbox, cost, risk, agent health và emergency stop;
- quản lý model/provider setting thuộc quyền CEO;
- điều phối, giao việc và quản lý trực tiếp cả 5 Đần từ một giao diện thống nhất;
- cung cấp mục **🦞 OpenClaw Monitor** để CEO theo dõi từng bước OpenClaw đang thực hiện.

`dan_ai Dashboard` là control cockpit cấp CEO cho cả 5 Đần nhưng không sở hữu business data. Nó đọc workflow/runtime/report từ OpenClaw API, đọc business summary qua API được phép và deep-link sang record tương ứng trong `My_Ecommerce/dashboard`.

### 2.3 Phân lớp ba bề mặt quản lý

| Bề mặt | Người dùng chính | Chức năng | Nguồn dữ liệu |
|---|---|---|---|
| `My_Ecommerce/dashboard` | CEO và người vận hành phòng ban | Business workspace cho 5 Đần, task/proposal/KPI/SOP/report theo phòng | Business data từ Ecommerce + runtime summary từ OpenClaw API |
| `Dan/dan_ai/dashboard` | Chỉ CEO | Chat/command, quản lý 5 Đần, approval, brief, strategy, exception, model/cost, emergency control và 🦞 OpenClaw Monitor | OpenClaw API + business summary/deep-link từ Ecommerce |
| OpenClaw Control Plane API | Hệ thống và operator kỹ thuật | Workflow, agent runtime, queue, policy, audit, memory, report, replay | Database `openclaw_orchestrator` |

Không xây một OpenClaw business dashboard thứ ba trùng chức năng. OpenClaw ưu tiên cung cấp API/control plane; UI nghiệp vụ nằm trong Ecommerce, còn toàn bộ UI điều phối AI cấp CEO nằm trong `dan_ai`.

### 2.4 🦞 OpenClaw Monitor trong `dan_ai Dashboard`

Monitor phải cho CEO nhìn thấy realtime hoặc near-realtime:

```text
EVENT_RECEIVED
  → VALIDATING
  → BUILDING_CONTEXT
  → PLANNING
  → DISPATCHING_AGENT
  → AGENT_RUNNING
  → VERIFYING_PROPOSAL
  → WAITING_APPROVAL (nếu có)
  → EXECUTING_SSOT_ACTION
  → RECONCILING
  → COMPLETED / RETRYING / FAILED / DEAD_LETTER
```

Các màn hình bắt buộc:

- Tổng quan trạng thái OpenClaw, database, queue, SSOT, Discord và model providers.
- Năm agent cards hiển thị `runtime_status`, task hiện tại, queue, KPI, cost, model và lần hoạt động cuối.
- Workflow list có filter theo agent, trạng thái, risk, ngày và correlation ID.
- Workflow detail có timeline, task graph, input/output đã redact, tool/model calls, approval và SSOT receipt.
- Live activity stream cho biết OpenClaw đang ở bước nào và bước tiếp theo dự kiến.
- Approval inbox, exception inbox, retry queue và dead-letter queue.
- Daily/weekly/strategy reports của đủ 5 agents.
- Cost/budget dashboard theo model, agent, workflow và ngày/tháng.
- SOP/policy/version đang áp dụng cho từng agent.
- Alert center cho outage, queue backlog, cost spike, KPI anomaly và security event.

Các thao tác CEO được phép:

- Giao task cho một agent hoặc nhiều agent.
- Đổi priority, deadline và autonomy level trong policy cho phép.
- Approve/reject action.
- Pause/resume/cancel/retry workflow.
- Replay hoặc dry-run event.
- Suspend/resume một agent.
- Bật manual/degraded mode.
- Emergency stop toàn bộ OpenClaw.
- Yêu cầu report hoặc giải thích quyết định.

Mọi thao tác từ Monitor phải gọi OpenClaw Control Plane API, yêu cầu CEO authentication, có confirmation cho hành động nguy hiểm và ghi audit; frontend không truy cập trực tiếp database OpenClaw hoặc Ecommerce.

### 2.5 Phân quyền CEO và agents

Quyền được thiết kế theo nguyên tắc `default deny`, least privilege, scope theo agent/action/resource và deny luôn có độ ưu tiên cao hơn allow.

| Chủ thể | Được phép | Không được phép |
|---|---|---|
| CEO | Giao việc, đổi priority, quản lý autonomy/budget, approve/reject, suspend/quarantine, sửa draft source/config, chạy test, canary, rollback và emergency stop | Xóa audit, xem raw secret, ghi trực tiếp database, sửa trực tiếp production source hoặc bỏ qua business validation |
| Agent | Đọc dữ liệu đúng domain, chạy tool/action trong allowlist, tạo proposal/report, nhận handoff và ghi log/history | Tự nâng quyền, tự enable sau suspend, sửa source/policy, xóa log/history, truy cập agent khác hoặc thực thi action ngoài scope |
| OpenClaw service | Điều phối workflow, enforce permission/policy, gọi SSOT theo scoped credential và ghi audit | Bypass CEO approval, tự thay policy, truy cập trực tiếp database Ecommerce |
| `dan_ai` service | Hiển thị/control theo quyền CEO và gửi signed command tới OpenClaw | Tự commit business transaction hoặc ghi trực tiếp database OpenClaw |

Mỗi agent có permission profile versioned:

```json
{
  "agent_code": "dan_logistics",
  "status": "ACTIVE",
  "autonomy_level": "EXECUTE_LOW_RISK",
  "read_scopes": ["inventory.read", "supplier.read"],
  "action_scopes": ["purchase_order_draft.create"],
  "tool_allowlist": ["ssot.inventory", "calculator"],
  "data_scope": { "department": "logistics" },
  "budgets": { "daily_cost": 10, "max_workflow_steps": 20 },
  "requires_approval": ["purchase_order.submit"],
  "policy_version": "v1"
}
```

Agent lifecycle:

```text
DRAFT → TESTING → ACTIVE → PAUSED
                     ├→ SUSPENDED
                     ├→ QUARANTINED → FIXING → TESTING → CANARY → ACTIVE
                     └→ RETIRED
```

- `PAUSED`: tạm ngừng nhận task mới, task đang commit được hoàn tất an toàn.
- `SUSPENDED`: không chạy và không nhận task; CEO có thể mở lại.
- `QUARANTINED`: khóa token/tool/action, giữ nguyên log/history để điều tra.
- `FIXING`: chỉ chạy trong sandbox, không gọi write API production.
- `CANARY`: chỉ nhận tỷ lệ task nhỏ/LOW RISK trước khi trở lại `ACTIVE`.
- Chỉ CEO hoặc policy owner được phép chuyển từ `SUSPENDED/QUARANTINED` sang trạng thái hoạt động.
- Suspend một agent không được dừng bốn agent còn lại; workflow phụ thuộc agent đó chuyển `BLOCKED_AGENT_UNAVAILABLE` hoặc route fallback đã phê duyệt.

### 2.6 Quản lý source của agents trong `dan_ai Dashboard`

`dan_ai` cung cấp **Agent Source Manager** cho 5 agents và agent mở rộng trong tương lai. Source được quản lý theo hai lớp:

1. **Runtime configuration source:** manifest, prompt, SOP, policy, tool allowlist, model routing, report template và thresholds.
2. **Executable code source:** JavaScript modules, adapters và validators nằm trong repository `Dan/openclaw`.

Quy trình sửa:

```text
View current version
  → Create draft
  → Edit
  → Show diff
  → Validate schema/lint
  → Unit/contract/security tests
  → Sandbox simulation
  → CEO approve version
  → Canary one agent
  → Promote active hoặc rollback
```

Nguyên tắc:

- Dashboard không ghi trực tiếp file production.
- Mọi thay đổi tạo version/commit hoặc patch artifact có author, reason và checksum.
- Source secret và `.env` không xuất hiện trong editor.
- Chỉ sửa được source thuộc agent đã chọn; shared core cần workflow phê duyệt riêng.
- Agent bị lỗi phải suspend/quarantine trước khi sửa.
- Version cũ luôn có thể rollback.
- Agent không được tự sửa code, prompt, SOP, permission hoặc memory policy của chính nó.
- Mọi thay đổi phải qua test sandbox; HIGH RISK/shared-core change cần re-auth và confirmation.

### 2.7 Realtime logs, history và memory

Mỗi agent phải phát structured events theo thời gian thực:

```json
{
  "timestamp": "2026-07-25T10:00:00+07:00",
  "agent_code": "dan_ops",
  "workflow_id": "wf_...",
  "task_id": "task_...",
  "level": "INFO",
  "event_type": "TOOL_CALL_STARTED",
  "step": "VERIFYING_ORDER",
  "message": "Đang kiểm tra trạng thái đơn",
  "duration_ms": null,
  "cost": null,
  "error_code": null
}
```

Ba lớp dữ liệu phải tách biệt:

- **Realtime log:** dòng sự kiện phục vụ Monitor, có retention ngắn và redaction.
- **Immutable history/audit:** lịch sử workflow, quyết định, action, approval, result và version; không được sửa/xóa tùy tiện.
- **Curated memory:** bài học đã kiểm chứng, preference, pattern và summary có source, confidence, scope, TTL và version.

Learning loop:

```text
History
  → Evaluator
  → Memory candidate
  → Validate evidence/policy
  → CEO approve nếu nhạy cảm
  → Activate memory
  → Measure outcome
  → Keep/adjust/expire
```

Không dùng raw log làm memory trực tiếp. Agent không được “tự học” bằng cách tự sửa source hoặc policy; nó chỉ được đề xuất memory/prompt/SOP change để hệ thống hoặc CEO duyệt.

### 2.8 Adaptive Guardrail để giảm token và latency

Không chạy `Planner → Decomposer → Workers → Critic → Invariant → Verifier` cho mọi event. Mỗi workflow phải được phân vào một execution profile bằng rule deterministic ngay sau validation:

| Profile | Điều kiện | LLM budget mặc định | Guardrail |
|---|---|---:|---|
| `FAST` | LOW RISK, SOP quen thuộc, reversible, dữ liệu đủ | 0–1 call | Schema, permission, policy và invariant bằng code |
| `STANDARD` | MEDIUM RISK hoặc cần phân tích | 1 call, tối đa 2 khi fallback | Agent/planner gộp + deterministic verifier; critic có điều kiện |
| `STRICT` | HIGH RISK, tài chính, đổi giá, khó rollback, novelty cao | Theo budget được duyệt | Planner/task graph + conditional critic + invariant + CEO approval |

Decision Gate không được gọi LLM. Nó dựa trên:

- risk level và action type;
- complexity và số dependency;
- novelty/SOP coverage;
- reversibility;
- amount/quantity threshold;
- confidence/evidence/data freshness;
- agent reliability score;
- workflow cost và latency budget.

Luồng:

```text
Event → Deterministic Decision Gate
  ├─ FAST: SOP/Rule → Code Validators → Execute
  ├─ STANDARD: One structured LLM call → Code Validators → Execute/Propose
  └─ STRICT: Planner/Workers → Conditional Critic → Code Invariant
             → CEO Approval → Execute
```

Quy tắc tối ưu bắt buộc:

- Planner và Decomposer được gộp thành một structured-output call khi task graph đơn giản.
- Tác vụ lặp lại có SOP rõ dùng deterministic handler, không gọi LLM.
- Schema, permission, amount, state transition, inventory, voucher, currency và idempotency luôn kiểm tra bằng code.
- Second-pass Critic chỉ chạy khi HIGH RISK, confidence thấp, evidence thiếu, novelty cao, verifier bất đồng hoặc action khó rollback.
- LOW RISK có thể critic sampling theo tỷ lệ cấu hình để kiểm soát chất lượng mà không kiểm tra 100%.
- Model cascade: rule → model nhỏ → model trung bình → model mạnh; chỉ escalate khi output/schema/confidence không đạt.
- Context builder chỉ lấy dữ liệu cần thiết; dùng summary, targeted retrieval và cache theo `resource_version`.
- Workflow có hard budget cho số LLM calls, token, cost, steps, tool calls và deadline.
- Vượt budget/deadline phải dừng sớm, dùng fallback deterministic hoặc chuyển `MANUAL_REVIEW`; không lặp vô hạn.
- Chỉ chạy song song các task độc lập. Parallelism được dùng để giảm wall-clock latency, không dùng để gọi nhiều model dư thừa.
- Webhook luôn trả `202`; workflow dài chạy nền và cập nhật tiến trình qua 🦞 OpenClaw Monitor.

SLO ban đầu, cho phép cấu hình theo môi trường:

```text
FAST:     p95 proposal latency ≤ 3s,  LLM calls ≤ 1
STANDARD: p95 proposal latency ≤ 8s,  LLM calls ≤ 2
STRICT:   async progress bắt đầu ≤ 1s, có deadline/budget riêng
```

Mỗi workflow phải lưu `execution_profile`, `budget`, số call thực tế, token, cost, latency theo stage, cache hit, critic reason và escalation reason để tiếp tục tối ưu dựa trên số liệu thật.

### 2.9 Bulk Approval và Rule-based Auto-Approve

CEO có thể duyệt nhiều proposal cùng lúc, nhưng mỗi item vẫn phải được kiểm tra độc lập tại thời điểm consume.

Bulk Approval bắt buộc có:

- filter theo agent, action, risk, amount, age và policy version;
- preview tổng số item, tổng giá trị, currency và impact;
- chọn/bỏ chọn từng item;
- kiểm tra lại expiry, payload hash, resource version và permission trước khi approve;
- giới hạn số item và tổng giá trị mỗi batch;
- re-authentication và confirmation cho batch nhạy cảm;
- kết quả per-item `APPROVED`, `REJECTED`, `STALE`, `EXPIRED`, `FAILED`;
- không rollback item đã commit chỉ vì item khác trong batch lỗi;
- batch audit ID liên kết mọi approval/action/receipt.

Auto-Approve chỉ áp dụng cho action nằm trong allowlist và phải thỏa đồng thời:

```text
risk ≤ configured risk
amount ≤ per-item threshold
daily cumulative amount ≤ daily cap
agent reliability ≥ minimum
proposal confidence ≥ minimum
SOP/policy version trusted
evidence fresh and complete
no anomaly/security alert
action reversible or explicitly eligible
no recent failure/cooldown violation
```

Rule precedence:

```text
HARD_DENY
  > REQUIRE_MANUAL_APPROVAL
  > AUTO_APPROVE
  > DEFAULT_DENY
```

Quy tắc an toàn:

- HIGH/CRITICAL RISK, refund lớn, đổi giá, payroll, credential, source deploy và emergency control không auto-approve.
- Rule được version, effective date, expiry, owner và audit đầy đủ.
- Rule mới chạy `SHADOW` để ghi “would approve” nhưng chưa execute.
- Sau benchmark mới chuyển `CANARY`, rồi `ACTIVE`.
- CEO có kill switch và có thể disable rule/agent/action ngay lập tức.
- Auto-approved action vẫn ghi approval decision với actor `POLICY_ENGINE`, rule version và evidence.

### 2.10 Workflow SLA, budget warning và degraded fallback

Mỗi workflow type có `WorkflowSlaPolicy` riêng:

```json
{
  "workflow_type": "cskh.response_proposal",
  "proposal_sla_ms": 30000,
  "hard_timeout_ms": 45000,
  "max_llm_calls": 2,
  "max_tokens": 12000,
  "max_cost": 0.05,
  "warning_percent": 70,
  "fallback": "DEGRADED_TEMPLATE_RESPONSE",
  "on_hard_limit": "MANUAL_REVIEW"
}
```

Ví dụ cấu hình ban đầu:

- CSKH response proposal: SLA 30 giây.
- Logistics PO draft: SLA 60 giây.
- Ops incident alert: SLA 10 giây.
- CFO reconciliation/high-risk analysis: chạy async với SLA riêng.
- Daily report: deadline theo lịch report.

Khi đạt warning threshold:

- phát `SLA_WARNING`, `TOKEN_BUDGET_WARNING` hoặc `COST_BUDGET_WARNING`;
- hiển thị realtime trong 🦞 OpenClaw Monitor;
- dừng fan-out không cần thiết;
- hạ model hoặc dùng cache/fallback nếu policy cho phép;
- bỏ conditional critic không bắt buộc với LOW/MEDIUM RISK;
- giữ đầy đủ guardrail bắt buộc cho HIGH RISK.

Khi vượt hard limit:

```text
RUNNING
  → DEGRADED
  → FALLBACK_EXECUTED | MANUAL_REVIEW | TIMED_OUT
```

Không được dùng degraded mode để bỏ qua permission, invariant hoặc approval. Monitor phải hiển thị budget dự kiến/thực tế, phần trăm SLA, stage gây chậm, fallback đã chọn và tác động đến chất lượng.

## 3. Nguyên tắc code và kiến trúc module

Toàn bộ code mới phải được thiết kế để dễ đọc, dễ test, dễ thay thế và mở rộng thêm agent/action mà không sửa dây chuyền các module đang chạy.

### 3.1 SOLID bắt buộc

- **Single Responsibility:** controller chỉ nhận/trả HTTP; service điều phối nghiệp vụ; repository truy cập dữ liệu; client gọi hệ thống ngoài; agent phân tích domain.
- **Open/Closed:** thêm agent, report hoặc action mới bằng registry/adapter mới, hạn chế sửa core orchestrator.
- **Liskov Substitution:** mọi implementation của agent/report/client phải dùng được qua interface chung.
- **Interface Segregation:** tách interface nhỏ như `EventStore`, `WorkflowStore`, `ApprovalStore`, `SsotClient`, `NotificationClient`, `ReportGenerator`.
- **Dependency Inversion:** service phụ thuộc interface/port, không phụ thuộc trực tiếp MySQL, Discord SDK, Axios hay model AI.

### 3.2 Layered MVC và Service/Repository pattern

Code phải giữ ranh giới rõ:

```text
Transport
  ├─ HTTP routes/controllers
  ├─ Discord adapter/controllers
  └─ Cron/worker handlers

Application
  ├─ OrchestratorService
  ├─ ApprovalService
  ├─ DailyReportService
  └─ Command handlers/use cases

Domain
  ├─ Agent
  ├─ Workflow state machine
  ├─ Risk policy
  ├─ Report models
  └─ Action contracts

Infrastructure
  ├─ MySQL repositories
  ├─ SSOT REST client
  ├─ Discord notification client
  ├─ Queue/outbox worker
  └─ AI/model providers
```

Quy tắc dependency chỉ đi từ ngoài vào trong: `Transport → Application → Domain`; `Infrastructure` implement interface được định nghĩa ở Application/Domain. Domain không import Express, Discord.js, Axios, database driver hoặc biến môi trường.

### 3.3 OOP và interface contract

Mỗi thành phần mở rộng phải có contract rõ ràng. Ví dụ:

```js
class BaseAgent {
  getName() { throw new Error('Not implemented'); }
  canHandle(event) { throw new Error('Not implemented'); }
  async propose(context) { throw new Error('Not implemented'); }
  async buildDailyReport(context) { throw new Error('Not implemented'); }
}

class BaseDailyReport {
  constructor(agentName) { this.agentName = agentName; }
  async generate(context) { throw new Error('Not implemented'); }
  normalize(result) { return result; }
}
```

Các agent cụ thể kế thừa contract chung hoặc implement cùng interface:

- `RndAgent extends BaseAgent`
- `LogisticsAgent extends BaseAgent`
- `CfoAgent extends BaseAgent`
- `OpsAgent extends BaseAgent`
- `CskhAgent extends BaseAgent`

Tuy nhiên không dùng inheritance để nhồi logic chung quá mức. Logic dùng chung như validation, retry, metrics, report formatting và policy evaluation phải là service/composition riêng.

### 3.4 Dependency Injection

Không khởi tạo database, HTTP client, Discord client hoặc AI provider bên trong domain service. Dependency phải được truyền từ composition root:

```js
const logisticsAgent = new LogisticsAgent({
  inventoryReader,
  proposalPolicy,
  reportBuilder,
  logger,
});

const orchestrator = new OrchestratorService({
  eventStore,
  workflowStore,
  agentRegistry,
  policyEvaluator,
  ssotClient,
  approvalService,
});
```

Lợi ích bắt buộc: unit test có thể dùng fake repository/client mà không cần Discord, MySQL hoặc `My_Ecommerce/dashboard` đang chạy.

### 3.5 Registry và plugin-style extension

Không dùng `if/else` dài theo tên agent. Dùng registry:

```js
const agentRegistry = new AgentRegistry([
  rndAgent,
  logisticsAgent,
  cfoAgent,
  opsAgent,
  cskhAgent,
]);
```

Agent mới phải chỉ cần:

1. implement `BaseAgent`;
2. khai báo event/action capability;
3. đăng ký vào registry;
4. thêm policy, DTO và test.

Core orchestrator không được biết chi tiết nội bộ của từng agent.

### 3.6 Quy tắc liên kết chặt nhưng coupling thấp

“Liên kết chặt chẽ” được hiểu là các module liên kết qua contract, state machine và correlation ID thống nhất; không được hiểu là import trực tiếp lẫn nhau.

- Event đi qua canonical DTO, không truyền object database raw giữa module.
- Agent trả proposal, không gọi trực tiếp database của SSOT.
- Application service là nơi điều phối workflow.
- SSOT client là cổng duy nhất gọi `My_Ecommerce/dashboard`.
- Discord client là cổng duy nhất gửi/nhận Discord.
- Mọi external call phải có timeout, correlation ID, idempotency key và audit event.
- Không chia sẻ mutable singleton state giữa agents.
- Không để report agent tự gửi Discord; report chỉ trả DTO cho `DailyReportService`.

### 3.7 Quy tắc report có kế thừa và mở rộng

Mỗi report agent phải cùng tuân theo `BaseDailyReport`, nhưng nội dung domain được mở rộng riêng:

```text
BaseDailyReport
  ├─ RndDailyReport
  ├─ LogisticsDailyReport
  ├─ CfoDailyReport
  ├─ OpsDailyReport
  └─ CskhDailyReport
```

`DailyReportService` chỉ làm nhiệm vụ:

- dispatch 5 report generator;
- timeout/retry từng report;
- normalize `OK/PARTIAL/FAILED/NO_DATA`;
- sắp xếp section;
- render Discord message;
- lưu report và gửi notification qua outbox.

Không đưa logic doanh thu vào report Logistics hoặc logic inventory vào report CFO.

### 3.8 Error handling, logging và configuration

- Dùng error class chuẩn: `ValidationError`, `AuthenticationError`, `PolicyError`, `RetryableError`, `ExternalServiceError`, `ConflictError`.
- Controller/worker không nuốt lỗi; lỗi phải được map thành error code, audit event và workflow state.
- Logger dạng structured JSON, luôn có `event_id`, `workflow_id`, `action_id`, `agent`, `error_code`.
- Không log token, raw customer PII, full financial payload hoặc prompt nhạy cảm.
- Config được load/validate một lần ở composition root; domain service không đọc trực tiếp `process.env`.

### 3.9 Testing và quality gate

Mỗi module phải có:

- unit test cho domain rule và state transition;
- contract test cho DTO và SSOT client;
- integration test cho repository/queue/outbox;
- adapter test cho Discord và external API;
- end-to-end test cho event → agent → approval → SSOT receipt;
- test cho retry, idempotency, timeout, race condition và worker restart.

Không merge task nếu thiếu test cho public interface của module đó. Không cho phép import ngược như `Repository → Controller`, `Domain → Discord`, hoặc `Agent → Express request`.

## 4. Domain agents và quyền hạn

| Agent | Được đọc | Được tạo | Không được tự làm |
|---|---|---|---|
| `dan_rnd` | product, menu, sales analytics | đề xuất chỉnh recipe/menu/giá | publish thay đổi business |
| `dan_logistics` | inventory, consumption, supplier | purchase order draft, reorder proposal | đặt hàng hoặc ghi nhận nhập kho thật |
| `dan_cfo` | order revenue, refund, expense, ledger | reconciliation report, refund proposal | refund/ghi ledger nếu chưa được phép |
| `dan_ops` | order và SLA preparation/delivery | cảnh báo, đề xuất chuyển trạng thái | chuyển trạng thái ngoài allowlist |
| `dan_cskh` | review, complaint, customer/order context | response draft, voucher proposal | gửi voucher hoặc phản hồi ngoài policy |

Mỗi agent phải trả về cấu trúc chuẩn:

```json
{
  "agent": "dan_logistics",
  "workflow_id": "wf_01...",
  "decision": "PROPOSE_ACTION",
  "risk_level": "LOW|MEDIUM|HIGH",
  "reasoning_summary": "...",
  "proposed_actions": [
    {
      "action": "inventory.purchase_order_draft.create",
      "resource_id": "ingredient-123",
      "payload": {},
      "requires_approval": false
    }
  ],
  "source_refs": ["inventory:123"],
  "policy_version": "2026-07-24"
}
```

LLM chỉ được đề xuất; business API của SSOT mới là nơi validate và commit action.

## 5. Event, workflow và approval contract

### Webhook từ SSOT

Request tối thiểu:

```http
POST /api/v1/webhooks/ssot
X-Event-ID: evt_01...
X-Event-Type: order.created
X-Event-Timestamp: 2026-07-24T15:00:00+07:00
X-Signature: v1=...
Content-Type: application/json
```

Signature phải ký trên `timestamp + event_id + raw_body`, kiểm tra replay window và constant-time compare. `X-Event-ID` phải có unique constraint trong persistence layer.

Event DTO:

```json
{
  "event_id": "evt_01...",
  "event_type": "inventory.low_stock",
  "occurred_at": "2026-07-24T15:00:00+07:00",
  "source": "my_ecommerce_dashboard",
  "tenant_id": "company",
  "resource": { "type": "ingredient", "id": "123" },
  "data": {},
  "schema_version": 1
}
```

Webhook phải trả `202 Accepted` sau khi lưu event và enqueue workflow; không chạy LLM hoặc transaction dài trong request intake.

### Workflow state machine

Trạng thái tối thiểu:

`RECEIVED → VALIDATED → DISPATCHED → PROPOSED → WAITING_APPROVAL → APPROVED/REJECTED → EXECUTING → COMPLETED`

Nhánh lỗi:

`RECEIVED/VALIDATED/DISPATCHED/EXECUTING → RETRYING → FAILED|DEAD_LETTER`

Mọi chuyển trạng thái phải có actor, timestamp, reason, version và atomic update. Không cho phép execute lại một approval đã dùng.

### Approval policy

Approval request phải chứa:

- `approval_id`, `workflow_id`, action và resource;
- số tiền, currency, payload summary và payload hash;
- agent, policy version, lý do và thời hạn;
- người được phép duyệt;
- trạng thái `PENDING|APPROVED|REJECTED|EXPIRED|CONSUMED`.

High-risk mặc định gồm refund/chi tiền vượt hạn mức, đổi giá, publish recipe/menu, tạo voucher vượt policy và thay đổi trạng thái đơn nhạy cảm. Ngưỡng `500.000` chỉ là giá trị cấu hình, không hard-code trong agent.

Discord phải kiểm tra đồng thời `CEO user ID`, guild/channel được phép, approval còn hạn, payload hash chưa đổi và trạng thái chưa được consume. Nên dùng slash command/button interaction thay vì parse text tự do; nếu vẫn hỗ trợ `!approve`, phải áp dụng cùng các kiểm tra trên.

## 6. Persistence tối thiểu

Không dùng `openclaw_logs` hoặc `agent_tasks` hiện tại để thay thế workflow store. Cần migration/schema riêng cho:

- `orchestrator_events`: event ID, signature result, payload, status;
- `workflows`: workflow ID, event ID, agent, risk, status, version, timestamps;
- `workflow_actions`: proposed payload, payload hash, execution status, SSOT response;
- `approval_requests`: approval state, approver, expiry, decision;
- `audit_events`: append-only event trail;
- `outbox_jobs`: notification/sync/retry jobs với unique key;
- `dead_letters`: lỗi cần xử lý thủ công.

`dan_ai` có thể hiển thị log/task qua dashboard riêng, nhưng không sở hữu các business state này.

### 6.1 Vị trí và quyền sở hữu database

Chốt sử dụng **database riêng do `Dan/openclaw` sở hữu và quản lý**:

```text
My_Ecommerce database
  └─ Business SSOT: order, product, inventory, finance, CSKH

OpenClaw database
  └─ Event, workflow, action, approval, audit, outbox, report,
     memory, KPI, SOP, goal, model usage và operator state

dan_ai database
  └─ Chat, model config, lịch và log legacy của Đần
```

Quy tắc bắt buộc:

- OpenClaw không truy cập trực tiếp database của `My_Ecommerce/dashboard`.
- Ecommerce không ghi trực tiếp vào database OpenClaw.
- Hai hệ thống chỉ giao tiếp bằng REST API, signed webhook và idempotency key.
- Database OpenClaw có schema, service account, migration runner, backup và retention riêng.
- Không tạo foreign key từ database OpenClaw sang bảng business của Ecommerce.
- Tham chiếu business chỉ lưu `resource_type`, `resource_id`, `resource_version` và snapshot tối thiểu cần audit.
- `dan_ai` gọi OpenClaw API để đọc workflow/report/approval; không kết nối trực tiếp database OpenClaw.
- Repository interface phải cho phép đổi host/database mà không sửa domain/application service.
- Audit, event và model-usage tables phải có archive/partition policy để không tăng vô hạn.

Tên database đề xuất: `openclaw_orchestrator`.

```mermaid
sequenceDiagram
    participant SSOT as My_Ecommerce/dashboard
    participant OC as OpenClaw
    participant Agent as Domain Agent
    participant DA as dan_ai/Discord
    actor CEO

    SSOT->>OC: Signed event + event_id
    OC->>OC: Verify signature, persist, idempotency check
    OC-->>SSOT: 202 Accepted
    OC->>Agent: Dispatch normalized task
    Agent-->>OC: Proposal + risk + action payload
    alt Low risk và policy cho phép
        OC->>SSOT: Execute allowed action with idempotency key
        SSOT-->>OC: Final state/receipt
    else High risk
        OC->>DA: Approval request
        DA->>CEO: Summary + approve/reject
        CEO->>DA: Decision
        DA->>OC: Signed command DTO
        OC->>OC: Validate expiry, actor, payload hash, atomic consume
        OC->>SSOT: Execute approved action
        SSOT-->>OC: Final state/receipt
    end
    OC->>DA: Completion/failure notification
```

## 7. Phạm vi code hoàn chỉnh cho toàn bộ hệ thống

Thực hiện viết code production hoàn chỉnh trực tiếp cho toàn bộ các module trong hệ thống OpenClaw Orchestrator & 5 Đần Agents, bao gồm đầy đủ:

1. **Core Orchestrator & Webhook Intake:**
   - Middleware xác thực HMAC Signature, Replay protection window & Idempotency Store (`X-Event-ID`).
   - Workflow State Machine full lifecycle (`RECEIVED → VALIDATED → DISPATCHED → PROPOSED → WAITING_APPROVAL → APPROVED/REJECTED → EXECUTING → COMPLETED / RETRYING / FAILED`).
   - Data Persistence Store cho Event, Workflow, Approval, Audit Log & Outbox Queue.

2. **Hoàn thiện đủ 5 Đần Agents (`dan_rnd`, `dan_logistics`, `dan_cfo`, `dan_ops`, `dan_cskh`):**
   - Triển khai toàn bộ logic xử lý, rule policy, DTO response và action proposal cho 5 phòng ban.
   - Cơ chế kiểm soát Risk Level (LOW / MEDIUM / HIGH) tự động.

3. **Discord Human-in-the-Loop & Approval System:**
   - Bộ quản lý Approval Lock & Expiry.
   - Discord Adapter nhận lệnh Slash/Text (`!approve AP-xxxx YES/NO`), kiểm tra strict CEO User ID, Guild/Channel ID và Atomic Consume.

4. **SSOT Sync Client & Client REST API:**
   - Module `ssot.client.js` đầy đủ Retry, Exponential Backoff, Circuit Breaker & Idempotency Key gọi sang API `My_Ecommerce/dashboard`.

5. **Daily Report Engine 22:00:**
   - Engine tổng hợp báo cáo 22:00 độc lập của 5 Đần Agents, mã hóa fallback (`MISSING`, `FAILED`, `PARTIAL`), tự động đóng gói bản tin duy nhất gửi CEO qua Discord.

## 8. Task breakdown và progressive release milestones

Nguyên tắc thực hiện:

- Tất cả task thuộc một master plan nhưng được phát hành qua 8 release milestones có giá trị sử dụng độc lập.
- Mỗi release phải deploy được, backward-compatible, có feature flag, migration gate, canary, observability và rollback riêng.
- Không cần chờ hoàn tất toàn bộ task mới deploy các capability nền tảng/read-only/propose-only đã an toàn.
- Không bật write/auto-approve chỉ vì UI đã hoàn thành; quyền thực thi tăng dần theo release.
- T1–T08 phải khóa trước; T09–T36 có thể chia cho nhiều người làm song song theo dependency.
- T37–T40 là nhóm Discord, báo cáo và integration harness nền tảng.
- T41–T48 là nhóm mở rộng intelligence/control platform của OpenClaw; có thể code song song sau khi T03, T16 và T20 được khóa.
- T49–T114 là nhóm vận hành doanh nghiệp AI: CEO OS, SOP, KPI, chất lượng, chi phí, continuity, growth và operator platform.
- T115–T120 là backend quality gate, rehearsal và đóng băng Control Plane API contract.
- T121–T139 là `dan_ai` CEO Dashboard, quản lý 5 Đần và 🦞 OpenClaw Monitor.
- T140 là baseline readiness gate cho CEO Dashboard/Monitor.
- T141–T150 là phân quyền, agent isolation và lifecycle control.
- T151–T160 là Agent Source Manager, sandbox, canary và rollback.
- T161–T169 là realtime log, immutable history và curated memory.
- T170 là full-system release-candidate gate trước tối ưu hiệu năng.
- T171–T189 là Adaptive Guardrail, token/cost/latency optimization và benchmark.
- T190 là optimization release gate.
- T191–T199 là Bulk Approval, Auto-Approve Rules và Workflow SLA/Budget Warning.
- T200 là progressive GA completion sau khi toàn bộ release gates đạt.
- Dùng feature flag `OPENCLAW_ORCHESTRATOR_ENABLED=false` trong lúc migration và integration test.
- Feature flag phải tách theo capability/release, không dùng một cờ global duy nhất để bật tất cả.

### A. Contract và security foundation

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T01 | Chốt event catalog từ `My_Ecommerce/dashboard` | — | Có danh sách event, payload, producer và schema version |
| T02 | Chốt action catalog gọi ngược về SSOT | — | Có endpoint, method, permission và response receipt cho từng action |
| T03 | Chốt DTO chung cho event/workflow/agent/approval/report | T01, T02 | DTO JSON và validation schema được review |
| T04 | Chốt risk matrix và approval policy | T02 | Có LOW/MEDIUM/HIGH, hạn mức và action bắt buộc duyệt |
| T05 | Chốt identity và boundary giữa 3 hệ thống | — | Có service account, CEO Discord ID, guild/channel và secret ownership |
| T06 | Chốt error code, retry policy và timeout | T02, T03 | Có bảng lỗi retryable/non-retryable và SLA từng call |
| T07 | Thiết kế HMAC signature và replay protection | T03, T05 | Có canonical signing string, clock window và key rotation rule |
| T08 | Chốt correlation/idempotency convention | T03 | Có `event_id`, `workflow_id`, `action_id`, `idempotency_key` và format log |

### B. Persistence và migration

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T09 | Migration `orchestrator_events` | T03, T08 | Unique `event_id`, raw payload, signature result và status |
| T10 | Migration `workflows` | T03, T08 | State, version, agent, risk, timestamps và failure reason |
| T11 | Migration `workflow_actions` | T02, T03, T08 | Payload hash, action status, retry count và SSOT receipt |
| T12 | Migration `approval_requests` | T04, T08 | Expiry, approver, decision, consume state và payload hash |
| T13 | Migration `audit_events` | T03, T08 | Append-only trail cho mọi state transition và external call |
| T14 | Migration `outbox_jobs` | T06, T08 | Unique job key, attempts, next retry và delivery status |
| T15 | Migration `dead_letters` | T06, T08 | Lưu lỗi không thể retry và metadata xử lý thủ công |
| T16 | Repository/query layer và transaction helper | T09–T15 | CRUD, atomic state transition, optimistic locking và transaction test |

### C. OpenClaw core orchestrator

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T17 | Webhook intake route/controller | T03, T07, T08, T16 | Nhận signed event, validate và trả `202` sau khi persist |
| T18 | HMAC/replay/idempotency middleware | T07, T08, T16 | Sai signature/replay bị reject; duplicate không tạo workflow mới |
| T19 | Event normalizer và schema validator | T01, T03, T16 | Event hợp lệ thành canonical DTO; event sai có error code rõ |
| T20 | Workflow state machine | T03, T04, T10, T16 | Chỉ cho phép transition hợp lệ, atomic và audit được |
| T21 | Agent registry và routing rules | T01, T03 | Event/action route đúng agent; unknown route vào dead-letter |
| T22 | Queue/worker dispatcher | T10, T14, T16 | Có lease, timeout, retry, backoff và recovery khi worker restart |
| T23 | Policy/risk evaluator | T04, T20, T21 | Risk không bị agent tự hạ; policy version được lưu |
| T24 | Action validator/allowlist | T02, T04, T23 | Chặn action ngoài allowlist hoặc payload sai schema |
| T25 | Audit/correlation logger | T08, T13, T20 | Trace đủ event → workflow → agent → action → receipt |
| T26 | Reconciliation và recovery worker | T14, T15, T16 | Xử lý pending/unknown external result mà không execute trùng |

### D. SSOT adapter

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T27 | Implement `ssot.client.js` authentication | T02, T05, T06 | Gọi đúng service account, không hard-code secret |
| T28 | Implement read adapters | T02, T03, T27 | Đọc order/inventory/product/finance/CSKH theo DTO chung |
| T29 | Implement write/action adapters | T02, T03, T24, T27 | Chỉ gọi action được phép, có idempotency key |
| T30 | Retry/backoff/circuit breaker | T06, T27–T29 | Timeout và outage xử lý đúng policy, không retry lỗi nghiệp vụ |
| T31 | SSOT receipt và version conflict handling | T02, T08, T29 | Lưu receipt, detect conflict và chuyển manual review khi cần |

### E. Năm domain agents

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T32 | Implement `dan_rnd` | T03, T21, T23, T24, T28 | Phân tích menu và tạo proposal, không publish trực tiếp |
| T33 | Implement `dan_logistics` | T03, T21, T23, T24, T28, T29 | Tạo purchase order draft đúng policy |
| T34 | Implement `dan_cfo` | T03, T04, T21, T23, T24, T28, T29 | Tạo reconciliation/refund proposal; transaction thật cần approval |
| T35 | Implement `dan_ops` | T03, T21, T23, T24, T28, T29 | Cảnh báo SLA và chỉ đổi trạng thái trong allowlist |
| T36 | Implement `dan_cskh` | T03, T04, T21, T23, T24, T28, T29 | Tạo response/voucher proposal đúng policy |

### F. Discord, daily report và vận hành

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T37 | Discord notification API giữa OpenClaw và `dan_ai` | T05, T08 | OpenClaw không giữ Discord token; `dan_ai` là adapter duy nhất |
| T38 | Approval UI/command và atomic consume | T04, T12, T20, T37 | CEO approve/reject an toàn, có expiry, replay/race test |
| T39 | Daily report scheduler/aggregator cho 5 agents | T32–T36, T14, T37 | 5 report chạy song song, timeout, fallback và gửi một message/ngày |
| T40 | Integration harness, migration runner và baseline observability | T09–T39 | Có test harness, migration runner, metrics nền và chưa bật production |

### G. OpenClaw intelligence và control platform

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T41 | Capability registry cho agent/tool/model | T03, T21, T24 | Query được capability, permission và version; không hard-code routing |
| T42 | Planner và task decomposer nhiều bước | T03, T20, T21, T23 | Tách workflow thành task graph có dependency, budget và timeout |
| T43 | Context builder và memory policy | T03, T08, T13, T28 | Gom context từ SSOT/workflow; redact PII; memory có TTL và scope |
| T44 | Model router và fallback strategy | T03, T06, T23 | Chọn model theo task/cost/risk; fallback vẫn giữ schema output |
| T45 | Parallel execution và result aggregator | T20, T22, T42 | Chạy task độc lập song song, gom kết quả deterministic và xử lý partial failure |
| T46 | Guardrail, invariant checker và proposal verifier | T04, T23, T24, T31 | Chặn proposal sai policy/schema/business invariant trước khi execute |
| T47 | Feedback, replay, simulation và operator control | T13, T20, T26, T37 | Replay event an toàn, dry-run workflow, pause/resume/cancel từ control API |
| T48 | Intelligence observability và improvement hooks | T25, T39, T41–T47 | Có trace planner/agent/tool, KPI, cost/latency, feedback queue và alert |

### H. CEO Operating System

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T49 | Goal/OKR domain model | T03, T16 | Lưu mục tiêu năm/quý/tháng/tuần, owner, target, deadline và trạng thái |
| T50 | CEO command catalog | T03, T05, T37 | Có command tạo mục tiêu, đổi ưu tiên, pause, resume, approve và yêu cầu phân tích |
| T51 | Goal-to-workflow translator | T42, T49 | Mục tiêu CEO được chuyển thành task graph có milestone và dependency |
| T52 | Priority and portfolio manager | T20, T42, T49 | Xếp hạng workflow theo urgency, impact, risk, cost và capacity |
| T53 | CEO exception inbox | T12, T15, T37 | Gom approval, dead-letter, conflict và KPI lệch chuẩn vào một hàng đợi |
| T54 | CEO daily brief | T39, T48, T49 | Có brief mục tiêu, KPI, tiền, rủi ro, quyết định chờ và việc hoàn tất |
| T55 | CEO weekly business review | T39, T49, T69–T78 | Tổng hợp xu hướng tuần, mục tiêu lệch và hành động đề xuất |
| T56 | Decision journal | T13, T38, T49 | Lưu quyết định, lý do, dữ liệu đầu vào, policy và kết quả sau quyết định |
| T57 | Delegation and autonomy levels | T04, T23, T49 | Có cấp `OBSERVE`, `PROPOSE`, `EXECUTE_LOW_RISK`, `FULL_WITH_LIMITS` |
| T58 | Strategic scenario simulator | T42, T43, T47, T49 | CEO chạy what-if/dry-run mà không ghi business state |

### I. Digital workforce, SOP và handoff liên phòng ban

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T59 | Agent profile/job-description schema | T03, T41 | Mỗi agent có mission, scope, KPI, quyền, cấm và escalation owner |
| T60 | Versioned SOP/playbook store | T13, T16, T59 | SOP có version, effective date, approval và rollback |
| T61 | SOP execution engine | T20, T42, T60 | Workflow map được vào SOP steps, precondition và expected output |
| T62 | Cross-agent handoff DTO | T03, T08, T59 | Handoff có source, target, context refs, expected result và deadline |
| T63 | R&D → Logistics handoff | T32, T33, T62 | Recipe/menu proposal tạo demand/material impact hợp lệ |
| T64 | Logistics → CFO handoff | T33, T34, T62 | Purchase proposal chuyển budget/cash-impact để CFO kiểm tra |
| T65 | Ops → CSKH handoff | T35, T36, T62 | Đơn trễ/lỗi tạo customer recovery proposal đúng context |
| T66 | CSKH → R&D/Ops feedback handoff | T32, T35, T36, T62 | Complaint lặp lại tạo root-cause task và improvement proposal |
| T67 | CFO → CEO escalation handoff | T34, T53, T62 | Cash/risk exception xuất hiện trong CEO inbox với dữ liệu đủ |
| T68 | Agent workload/capacity manager | T22, T41, T52, T59 | Có concurrency, queue depth, saturation và rebalancing |

### J. KPI, OKR, analytics và business intelligence

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T69 | KPI dictionary và ownership | T01, T02, T49, T59 | KPI có công thức, nguồn dữ liệu, owner, frequency và target |
| T70 | KPI collector từ SSOT | T28, T69 | Thu thập KPI idempotent theo ngày/tuần/tháng |
| T71 | R&D KPI engine | T32, T69, T70 | Có menu performance, margin, proposal acceptance và experiment result |
| T72 | Logistics KPI engine | T33, T69, T70 | Có stockout, dead stock, inventory turn và reorder accuracy |
| T73 | CFO KPI engine | T34, T69, T70 | Có revenue, margin, refund, reconciliation variance và cash forecast |
| T74 | Ops KPI engine | T35, T69, T70 | Có SLA, delay, cancellation, throughput và incident count |
| T75 | CSKH KPI engine | T36, T69, T70 | Có response time, resolution, complaint trend và recovery rate |
| T76 | Trend/anomaly detector | T43, T69–T75 | Phát hiện bất thường có baseline, threshold, confidence và source |
| T77 | Forecasting service | T43, T69–T76 | Dự báo demand/cash/stock có horizon, error metric và confidence |
| T78 | KPI-to-action recommendation | T42, T46, T69–T77 | KPI lệch tạo proposal có impact, risk, cost và expected outcome |

### K. Chất lượng AI, an toàn dữ liệu và compliance

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T79 | Output confidence contract | T03, T46 | Mọi kết luận AI có confidence, evidence và uncertainty |
| T80 | Fact/inference/recommendation classifier | T43, T46, T79 | Output phân biệt rõ dữ kiện, suy luận và đề xuất |
| T81 | Source/evidence validator | T28, T43, T46 | Proposal thiếu hoặc dùng source stale bị chặn/escalate |
| T82 | Second-pass critic/reviewer | T44, T46, T79 | High-risk proposal được model/logic độc lập kiểm tra lần hai |
| T83 | Deterministic business invariant suite | T02, T24, T31, T46 | Có invariant cho tiền, trạng thái đơn, tồn kho, voucher và giá |
| T84 | PII classification và redaction | T03, T25, T43 | PII được phân loại, mask trong log/prompt/report |
| T85 | Data retention và deletion policy | T09–T16, T84 | Có TTL, archive, legal hold và purge audit được |
| T86 | Secret rotation và credential revocation | T05, T07, T27, T37 | Rotate/revoke secret không downtime và có runbook |
| T87 | AI/model/prompt disclosure metadata | T13, T44 | Workflow lưu model, prompt, policy, tool và version để audit |
| T88 | Compliance evidence export | T13, T25, T56, T85, T87 | Export được decision/audit package đã redact |

### L. Chi phí, model governance và business continuity

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T89 | Token/tool cost metering | T44, T48 | Ghi cost theo model, agent, workflow, tool và ngày |
| T90 | Budget policy theo agent/workflow | T04, T49, T89 | Có daily/monthly cap, warning và hard stop |
| T91 | Cost-aware model routing | T44, T89, T90 | Router tối ưu quality/cost/risk theo policy |
| T92 | Prompt/context budget optimizer | T43, T44, T89 | Có truncation, summarization, cache và token ceiling |
| T93 | Multi-provider abstraction | T44 | Ít nhất hai provider dùng chung interface và DTO |
| T94 | Provider failover và degraded mode | T06, T22, T93 | Provider lỗi chuyển fallback/queue/manual mà không mất workflow |
| T95 | Local/offline fallback cho task đơn giản | T41, T44, T93 | Rule/report cơ bản chạy được khi cloud model unavailable |
| T96 | Global/agent emergency stop | T20, T37, T47 | CEO/operator dừng toàn bộ hoặc từng agent atomically |
| T97 | Manual mode và pending-action console API | T15, T26, T47, T53 | Xem, xử lý, retry/reject pending action khi automation lỗi |
| T98 | Backup, restore và disaster-recovery rehearsal | T09–T16, T40 | Restore workflow/audit/outbox đạt RPO/RTO đã định |

### M. Customer learning, growth và strategy capability

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T99 | Customer insight aggregator | T28, T36, T43 | Gom review/ticket/order thành insight đã redact và có evidence |
| T100 | Segmentation and cohort analysis | T69, T70, T99 | Có cohort theo hành vi, giá trị và retention |
| T101 | Product/menu opportunity detector | T32, T76, T99, T100 | Tạo cơ hội có demand signal, margin và confidence |
| T102 | Experiment/A-B proposal framework | T04, T32, T46, T101 | Experiment có hypothesis, metric, guardrail và stop condition |
| T103 | Competitor/market research workflow | T41–T46 | Research có source, freshness, cost budget và legal boundary |
| T104 | Growth recommendation service | T42, T78, T99–T103 | Đề xuất tăng trưởng có impact/cost/risk; không tự chi tiền |
| T105 | Customer feedback closed loop | T66, T76, T78, T99 | Feedback → root cause → action → KPI verification được trace |
| T106 | Strategy report cho CEO | T54, T55, T77, T101–T105 | Báo cáo cơ hội, rủi ro và kịch bản chiến lược hàng tuần/tháng |

### N. Operator platform, observability và developer experience

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T107 | Health/readiness/liveness endpoints | T17, T22, T27, T37 | Health tách dependency và phản ánh degraded state |
| T108 | Metrics/SLO dashboard API | T25, T48, T89 | Có throughput, error, latency, queue, cost và approval wait |
| T109 | Distributed tracing | T08, T25, T48 | Trace xuyên SSOT → OpenClaw → agent/model/tool → Discord |
| T110 | Alert rules và escalation routing | T53, T76, T94, T107–T109 | Alert severity, dedupe, owner và escalation timer rõ |
| T111 | Feature flag/config control service | T05, T16, T47 | Flag versioned, audit, scoped theo agent/action và có kill switch |
| T112 | Developer fixtures/mocks/sandbox | T03, T27, T37, T41 | Có fake SSOT, fake Discord, fake model và deterministic data |
| T113 | Architecture/lint dependency guard | T03, T40 | CI chặn import ngược layer, circular dependency và contract drift |
| T114 | API/schema documentation generator | T01–T08, T112 | Sinh docs/event/action examples và compatibility matrix |

### O. Backend quality gate và Control Plane contract freeze

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T115 | Full unit/contract/integration test gate | T09–T114 | Toàn bộ public contract và critical path đạt test threshold |
| T116 | Security, abuse và failure-injection test | T18, T46, T79–T98, T115 | Pass replay, SSRF, prompt injection, race, outage và data-leak test |
| T117 | Performance/load/soak test | T22, T39, T45, T68, T107–T109 | Đạt SLO dưới tải webhook/report/approval dự kiến |
| T118 | Migration/rollback/DR rehearsal | T09–T16, T98, T111, T115–T117 | Chạy migration, rollback, restore và replay trên staging thành công |
| T119 | Backend production readiness review | T49–T118 | Contract, policy, runbook, API, on-call và backend sign-off hoàn tất |
| T120 | Control Plane API/UI contract freeze | T37, T47, T53, T107–T114, T119 | Read/control endpoints, realtime events, errors và permission scopes được khóa |

### P. `dan_ai` CEO Dashboard, quản lý 5 Đần và 🦞 OpenClaw Monitor

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T121 | CEO Dashboard information architecture | T50, T53–T58, T120 | Chốt navigation, page hierarchy, permission và deep-link map |
| T122 | OpenClaw Monitor read-model API adapter trong `dan_ai` | T108–T109, T120 | `dan_ai` đọc overview, agents, workflows, queue, cost, report qua DTO versioned |
| T123 | Realtime activity transport | T22, T25, T109, T120 | SSE/WebSocket có reconnect, cursor, backpressure và event authorization |
| T124 | 🦞 OpenClaw Monitor overview page | T107–T110, T122–T123 | Hiển thị health, queue, SSOT, Discord, providers, alerts và current activity |
| T125 | Five-agent management cards | T41, T57, T59, T68, T122 | Mỗi Đần có status, task, queue, KPI, cost, model và quick controls |
| T126 | CEO task composer và multi-agent assignment | T42, T50–T52, T62, T120 | CEO giao task một/nhiều agent, priority, deadline, budget và expected output |
| T127 | Workflow list/search/filter page | T20, T25, T122 | Filter agent/status/risk/date/correlation; pagination và saved views |
| T128 | Workflow detail timeline | T20, T25, T38, T122–T123 | Hiển thị từng state, actor, time, input/output redact, approval và receipt |
| T129 | Planner/task graph visualization | T42, T45, T122 | Hiển thị dependency, parallel branch, progress, retry và blocked node |
| T130 | Live “OpenClaw đang làm gì” activity panel | T23, T42–T45, T123 | Hiển thị bước hiện tại, lý do tóm tắt, tool/model/agent và bước tiếp theo |
| T131 | Approval và CEO exception inbox UI | T38, T53, T120, T122 | Approve/reject có payload hash, expiry, reason, confirmation và audit |
| T132 | Retry/dead-letter/reconciliation UI | T15, T26, T47, T122 | CEO xem lỗi, retry/replay/dry-run hoặc chuyển manual review an toàn |
| T133 | Five-agent report center | T39, T54–T55, T69–T78, T122 | Daily/weekly/strategy reports, status đủ 5 agents và Ecommerce deep-link |
| T134 | Cost, budget và provider dashboard | T89–T95, T108, T122 | Cost theo agent/model/workflow, budget variance, fallback và spike alert |
| T135 | SOP/policy/autonomy viewer và editor | T57, T59–T61, T87, T111, T120 | Version compare, propose change, approval, rollback và scoped edit |
| T136 | Alert and incident center | T76, T94, T97, T110, T122–T123 | Alert dedupe, severity, owner, acknowledge, resolve và incident timeline |
| T137 | Safe control actions UI | T47, T96–T97, T111, T120 | Pause/resume/cancel/retry/replay/suspend/manual/emergency stop có guard |
| T138 | CEO-only security, confirmation và audit UI | T05, T13, T56, T86, T120 | Session hardening, re-auth, dangerous-action confirmation và audit history |
| T139 | Dashboard E2E, accessibility, realtime và failure tests | T121–T138 | Pass CEO flows, reconnect, stale data, authorization, latency và responsive tests |

### Q. CEO Dashboard baseline readiness

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T140 | CEO Dashboard/OpenClaw Monitor baseline readiness | T118–T120, T139 | Dashboard core, realtime, approval và safe controls đạt readiness gate |

### R. Phân quyền, agent isolation và lifecycle control

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T141 | RBAC/ABAC permission schema | T03–T05, T57, T120 | Có subject, role, scope, resource, condition, deny, expiry và version |
| T142 | Central permission evaluator | T23–T24, T141 | Default deny, deny-overrides, decision reason và policy cache invalidation |
| T143 | Agent lifecycle state machine | T20, T59, T141–T142 | Enforce DRAFT/TESTING/ACTIVE/PAUSED/SUSPENDED/QUARANTINED/FIXING/CANARY/RETIRED |
| T144 | Single-agent pause/suspend/resume control | T47, T96, T137, T143 | Dừng riêng một agent, không ảnh hưởng agents khác và có graceful drain |
| T145 | Agent quarantine and investigation mode | T15, T25, T143–T144 | Revoke tool/action, preserve evidence, block production write và mở investigation |
| T146 | Dependency blocking và approved fallback routing | T21–T22, T45, T68, T143 | Workflow phụ thuộc agent lỗi được block/fallback rõ, không route tùy tiện |
| T147 | Per-agent credential revoke/rotate | T05, T27, T86, T143 | Revoke/rotate một agent không downtime toàn hệ thống |
| T148 | Scoped CEO/agent control APIs | T120, T141–T147 | Endpoint tách quyền view/control/source/deploy/secret và trả decision audit |
| T149 | CEO re-auth, confirmation và dual-control hooks | T38, T138, T148 | Dangerous action yêu cầu re-auth, reason và optional second approval |
| T150 | Permission/isolation/race/security tests | T141–T149 | Pass privilege escalation, stale token, suspend race và cross-agent access tests |

### S. Agent Source Manager trong `dan_ai`

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T151 | Agent source-package manifest | T03, T41, T59, T120 | Package map code/prompt/SOP/policy/tools/model/report và active version |
| T152 | Git/version-control adapter | T151 | Read commit, branch/draft, diff, checksum, author và rollback ref |
| T153 | Source browser và diff API/UI | T121, T138, T148, T152 | CEO xem source đúng agent, history và diff; secrets bị loại bỏ |
| T154 | Draft editor cho prompt/SOP/policy/config | T60, T135, T151–T153 | Schema-aware editor, validation, autosave draft và change reason |
| T155 | Executable-code patch editor | T113, T151–T153 | Chỉ tạo patch/branch, không ghi trực tiếp production file |
| T156 | Validation/lint/contract/security pipeline | T112–T116, T154–T155 | Mọi draft pass schema, lint, unit, contract và security checks |
| T157 | Per-agent sandbox simulation | T47, T58, T112, T145, T156 | Chạy fixture/synthetic event, không dùng production write credential |
| T158 | Per-agent canary deployment | T111, T143, T157 | Canary theo tỷ lệ/task/risk, metrics so sánh và auto-stop |
| T159 | Version promotion và instant rollback | T13, T56, T152, T158 | Promote atomic, audit đầy đủ và rollback về known-good version |
| T160 | Shared-core change governance | T113, T149, T156–T159 | Shared core cần impact analysis, full regression và approval riêng |

### T. Realtime logs, history và memory

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T161 | Unified agent event/log schema | T03, T08, T25 | Có agent/workflow/task/step/level/type/time/cost/error và schema version |
| T162 | Realtime log collector và durable buffer | T14, T22, T25, T161 | Non-blocking ingest, batching, backpressure, retry và no silent loss |
| T163 | Authorized realtime stream API | T109, T123, T142, T162 | CEO-only stream theo agent/workflow với cursor/reconnect/redaction |
| T164 | Per-agent realtime log viewer | T124–T130, T153, T163 | Filter/search/live-tail/pause/export và deep-link workflow |
| T165 | Immutable agent history store/query | T13, T16, T25, T161 | Query task/decision/action/outcome/version theo agent và thời gian |
| T166 | Curated memory schema/store | T43, T84–T85, T165 | Memory có type, source, confidence, scope, TTL, status và version |
| T167 | History evaluator và memory-candidate extractor | T46, T79–T83, T165–T166 | Chỉ tạo candidate có evidence; raw log không tự thành memory |
| T168 | Memory review/activation/outcome loop | T47, T56, T138, T166–T167 | CEO duyệt memory nhạy cảm, activate/expire/rollback và đo hiệu quả |
| T169 | Log/history/memory retention, privacy và load tests | T84–T85, T116–T117, T161–T168 | Pass PII redaction, retention, replay, scale và cross-agent isolation |

### U. Full-system release-candidate gate

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T170 | Full-system release-candidate gate | T140, T150, T160, T169 | Toàn bộ feature hoạt động trên staging, chưa bật production |

### V. Adaptive Guardrail và token/cost/latency optimization

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T171 | ExecutionProfile domain model | T03, T20, T89–T92 | Lưu FAST/STANDARD/STRICT, reason, budgets, actual usage và outcome |
| T172 | Deterministic risk/complexity decision gate | T04, T23–T24, T46, T171 | Chọn profile không gọi LLM, có decision trace và test matrix |
| T173 | SOP/direct deterministic executor | T60–T61, T83, T171–T172 | Tác vụ quen thuộc chạy rule/SOP với 0 LLM calls |
| T174 | Planner/decomposer fusion | T42, T44, T171–T172 | Task graph đơn giản dùng một structured call; complex graph mới tách bước |
| T175 | Deterministic guardrail library | T24, T46, T79–T83 | Schema/permission/state/amount/inventory/voucher/idempotency kiểm tra bằng code |
| T176 | Conditional critic policy | T04, T46, T79–T83, T171–T175 | Critic chỉ chạy theo risk/confidence/evidence/novelty/reversibility |
| T177 | Critic sampling cho LOW/MEDIUM RISK | T48, T76, T176 | Sampling rate cấu hình, có quality feedback và auto-increase khi lỗi tăng |
| T178 | Cost/quality-aware model cascade | T44, T89–T95, T171 | Rule/small/medium/strong escalation theo schema, confidence, risk và budget |
| T179 | Context minimizer và targeted retrieval | T43, T84, T92, T166 | Chỉ lấy field/source cần thiết, summary có version và token ceiling |
| T180 | Version-aware context/result cache | T08, T28, T43, T179 | Cache key theo tenant/resource/version/policy/model; invalidation và PII-safe |
| T181 | Workflow budget enforcer | T22, T42, T89–T92, T171 | Hard cap LLM calls/tokens/cost/steps/tools/deadline; không loop vô hạn |
| T182 | Preflight token/cost/latency estimator | T44, T89, T171, T181 | Ước tính trước execution, downgrade/escalate/manual theo policy |
| T183 | Deadline, early-exit và manual-review fallback | T20, T47, T94, T181–T182 | Dừng sớm an toàn, giữ partial result và chuyển manual khi vượt budget |
| T184 | Critical-path/parallel scheduling optimizer | T22, T42, T45, T68 | Chỉ song song task độc lập, giới hạn fan-out và ưu tiên critical path |
| T185 | Async progress/latency UX trong Monitor | T123, T130, T171, T183–T184 | ACK ≤ budget, stage ETA/progress, budget usage và fallback reason realtime |
| T186 | Per-profile cost/latency/quality metrics | T48, T89, T108–T109, T171 | Dashboard p50/p95, calls, tokens, cost, cache hit, critic rate và error rate |
| T187 | Offline adaptive tuning recommendations | T76, T167–T168, T177–T186 | Đề xuất threshold/model/cache/sampling; không tự đổi policy production |
| T188 | Representative benchmark corpus | T112, T115–T117, T171–T187 | Fixture LOW/MEDIUM/HIGH cho đủ 5 agents và known/novel/failure cases |
| T189 | Optimization acceptance gate | T170–T188 | Đạt SLO/cost/quality, không giảm safety HIGH RISK và có CEO sign-off |

### W. Adaptive optimization release gate

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T190 | Adaptive optimization release gate | T189 | FAST/STANDARD/STRICT sẵn sàng deploy theo canary, có rollback profile/policy |

### X. Bulk Approval, Auto-Approve và Workflow SLA

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T191 | BulkApproval aggregate/schema/API | T12, T16, T38, T148 | Batch ID, item decisions, totals, currency, actor, expiry và audit links |
| T192 | Bulk eligibility, stale và atomic consume checks | T31, T38, T142, T191 | Recheck payload hash/resource version/permission từng item; partial result an toàn |
| T193 | CEO Bulk Approval UI | T131, T138, T191–T192 | Filter/preview/select/re-auth/confirm và per-item result đầy đủ |
| T194 | Versioned AutoApproveRule model/editor | T04, T56–T57, T135, T141 | Threshold, cumulative cap, confidence, reliability, action scope, expiry và owner |
| T195 | Auto-Approve evaluator và precedence engine | T23–T24, T46, T142, T171–T176, T194 | HARD_DENY > MANUAL > AUTO > DEFAULT_DENY, decision trace deterministic |
| T196 | Auto-Approve shadow/canary/kill-switch | T111, T158, T186–T190, T195 | Shadow “would approve”, canary scoped, metrics, alert và instant disable |
| T197 | WorkflowSlaPolicy registry | T06, T16, T69, T171, T181 | SLA/timeout/token/cost/call/fallback versioned theo workflow type |
| T198 | Realtime SLA/budget warning và Monitor UI | T123, T130, T161–T164, T185–T186, T197 | Warning %, stage bottleneck, ETA, budget usage và escalation hiển thị realtime |
| T199 | Per-workflow degraded fallback và acceptance tests | T94–T97, T175, T183, T197–T198 | Timeout/budget vượt ngưỡng chuyển fallback/manual, không bỏ safety guardrail |

### Y. Progressive GA completion

| ID | Task | Phụ thuộc | Deliverable/Done when |
|---|---|---|---|
| T200 | Progressive GA completion | T190, T193, T196, T199 | Tất cả milestones deploy/pass, flags/policies ổn định và CEO sign-off GA |

### 8.1 Release Milestones và kế hoạch deploy

| Release | Phạm vi phát hành | Chế độ production | Gate bắt buộc |
|---|---|---|---|
| R1 — Foundation | Database OpenClaw, event intake, idempotency, audit, queue, SSOT read client, health | `OBSERVE_ONLY`, không business write | Migration/rollback, auth, duplicate/replay và health tests |
| R2 — Five Agents Monitor | 5 agent runtime, capability registry, realtime logs, 🦞 OpenClaw Monitor overview/workflow timeline | Read-only, agents quan sát/phân tích | Realtime reconnect, PII redaction, agent isolation |
| R3 — CEO Cockpit & Proposals | CEO goals, task assignment, reports, history, KPI, proposals và individual approval | `PROPOSE_ONLY`, không tự execute | CEO auth, approval race, reports đủ 5 agents |
| R4 — Controlled Execution | Scoped permission, LOW RISK execution, suspend/quarantine, manual mode, SSOT receipts | Canary 5–10%, HIGH RISK vẫn manual | Permission matrix, idempotency, rollback, reconciliation |
| R5 — Source & Memory Management | Agent Source Manager, sandbox, canary version, rollback, curated memory | CEO-only; source promotion canary | Git/diff/test/security, secret redaction, memory isolation |
| R6 — Adaptive Guardrail | FAST/STANDARD/STRICT, deterministic validation, model cascade, cache và budgets | Canary theo workflow type | Benchmark cost/latency/quality, HIGH RISK safety unchanged |
| R7 — Bulk/Auto/SLA | Bulk Approval, Auto-Approve rules, SLA/budget warning và degraded fallback | Auto-approve `SHADOW` → scoped `CANARY` | Threshold/cumulative caps, stale checks, SLA fallback tests |
| R8 — General Availability | Mở rộng phạm vi đã chứng minh ổn định, tối ưu SLO và hoàn tất runbook | Progressive GA, không big-bang | T200 sign-off, SLO/error/cost ổn định và rollback rehearsal |

Mỗi release thực hiện:

```text
Plan/contract freeze
→ backward-compatible migration
→ staging verification
→ production deploy với feature flag OFF
→ smoke test
→ shadow/read-only
→ canary
→ expand hoặc rollback
→ release review
```

Không deploy R(n+1) nếu critical gate của R(n) chưa đạt. Tuy nhiên lỗi của capability chưa bật không ngăn phát hành capability độc lập đã pass nếu dependency graph cho phép.

### Dependency execution graph

```mermaid
flowchart LR
    A[T01-T08 Contract/Security] --> B[T09-T31 Data/Core/SSOT]
    B --> C[T32-T48 Agents/Discord/Intelligence]
    C --> D[T49-T78 CEO OS/SOP/KPI]
    C --> E[T79-T98 Quality/Cost/Continuity]
    D --> F[T99-T114 Growth/Operator Platform]
    E --> F
    F --> G[T115-T120 Backend Gates/API Freeze]
    G --> H[T121-T139 CEO Dashboard/OpenClaw Monitor]
    H --> I[T140 Dashboard Readiness]
    I --> J[T141-T150 Permissions/Agent Isolation]
    I --> K[T151-T160 Agent Source Manager]
    I --> L[T161-T169 Realtime Logs/History/Memory]
    J --> M[T170 Release Candidate]
    K --> M
    L --> M
    M --> N[T171-T189 Adaptive Guardrail Optimization]
    N --> O[T190 Optimization Release Gate]
    O --> P[T191-T199 Bulk/Auto/SLA]
    P --> Q[T200 Progressive GA Completion]
```

### Quy tắc merge và triển khai

- T01–T08 là source of truth; thay đổi sau khi các task khác bắt đầu phải được review lại toàn bộ dependency.
- Các task được merge/deploy theo release branch hoặc release train; không giữ toàn bộ thay đổi chưa phát hành trong một batch khổng lồ.
- Migration của mọi release phải backward-compatible và có rollback/roll-forward plan.
- Feature flags tách riêng: intake, monitor, agents, proposals, writes, source manager, memory, adaptive guardrail, bulk approval và auto-approve.
- R1–R3 không được thực thi business write tự động.
- R4 chỉ mở LOW RISK write theo canary; HIGH/CRITICAL vẫn yêu cầu CEO approval.
- R5–R7 phát hành độc lập theo capability flag và không mở rộng quyền agent ngoài permission profile.
- Auto-Approve phải chạy shadow trước canary; không bật global ngay khi deploy.
- Sau mỗi release phải chạy smoke, monitor SLO/error/cost, lập release report và quyết định expand/hold/rollback.
- T200 đánh dấu GA completion, không phải lần đầu hệ thống được deploy.
- Transaction HIGH RISK tiếp tục yêu cầu CEO approval kể cả sau khi rollout thành công.

## 9. Chi tiết Daily Report của 5 Đần Agents và vận hành production

Mỗi ngày, cả 5 agents đều phải tạo một báo cáo độc lập. OpenClaw chịu trách nhiệm điều phối việc lấy báo cáo, kiểm tra đủ dữ liệu và tổng hợp thành một bản tin duy nhất cho CEO.

#### Lịch chạy

- Chạy theo `REPORT_TIMEZONE`, mặc định `Asia/Ho_Chi_Minh`.
- Mỗi agent bắt đầu tổng hợp dữ liệu trong khoảng 21:45–21:55.
- Deadline nhận báo cáo là 21:58.
- OpenClaw tổng hợp và gửi Discord lúc 22:00.
- Có distributed job lock và idempotency key theo ngày, ví dụ `daily-report:2026-07-24`.
- Nếu một agent chậm hoặc lỗi, không chặn toàn bộ report; bản tổng hợp phải ghi rõ `MISSING`, `FAILED` hoặc `PARTIAL`.

#### Nội dung báo cáo của từng agent

Mỗi agent phải trả về cùng một DTO:

```json
{
  "report_date": "2026-07-24",
  "agent": "dan_logistics",
  "status": "OK|PARTIAL|FAILED|NO_DATA",
  "generated_at": "2026-07-24T21:55:00+07:00",
  "summary": "...",
  "metrics": {},
  "alerts": [],
  "proposals": [],
  "source_refs": [],
  "error": null
}
```

Nội dung tối thiểu theo agent:

- `dan_rnd`: món bán chạy/chậm, thay đổi hiệu suất, đề xuất menu/recipe.
- `dan_logistics`: tồn kho thấp, nguyên liệu có nguy cơ thiếu, draft purchase order, biến động bất thường.
- `dan_cfo`: doanh thu, refund, chi phí, chênh lệch đối soát, giao dịch cần CEO xem.
- `dan_ops`: số đơn hoàn tất/trễ/hủy, SLA bếp/giao hàng, cảnh báo vận hành.
- `dan_cskh`: số ticket/review, khiếu nại nổi bật, response draft, voucher proposal.

#### Bản tin tổng hợp gửi CEO

Bản tin phải có:

1. Tổng quan ngày và timestamp theo timezone đã cấu hình.
2. Một section riêng cho đủ 5 agents, kể cả agent không có dữ liệu.
3. Các cảnh báo `HIGH RISK` và proposal cần phê duyệt.
4. Các workflow thất bại, retry hoặc dead-letter.
5. Link/reference về workflow và dữ liệu trong `My_Ecommerce/dashboard`.
6. Footer thể hiện trạng thái tổng thể: `COMPLETE`, `PARTIAL` hoặc `FAILED`.

OpenClaw gửi một bản tin Discord duy nhất; nếu Discord lỗi thì retry qua outbox, không tạo thêm bản tin trùng. Báo cáo gốc của từng agent phải được lưu để audit và xem lại, nhưng business truth vẫn nằm ở `My_Ecommerce/dashboard`.

Bổ sung metrics, health/readiness, alerting, log redaction và runbook.

## 10. Environment boundary

### `My_Ecommerce/dashboard`

```env
OPENCLAW_BASE_URL=
OPENCLAW_WEBHOOK_SIGNING_SECRET=
OPENCLAW_SERVICE_TOKEN=
OPENCLAW_TIMEOUT_MS=30000
OPENCLAW_ENABLED=true
```

### `Dan/openclaw`

```env
PORT=4000
OPENCLAW_ORCHESTRATOR_ENABLED=false
OPENCLAW_MANUAL_MODE=true
FEATURE_INTAKE_ENABLED=false
FEATURE_MONITOR_ENABLED=false
FEATURE_AGENTS_ENABLED=false
FEATURE_PROPOSALS_ENABLED=false
FEATURE_LOW_RISK_WRITE_ENABLED=false
FEATURE_SOURCE_MANAGER_ENABLED=false
FEATURE_MEMORY_ENABLED=false
FEATURE_ADAPTIVE_GUARDRAIL_ENABLED=false
FEATURE_BULK_APPROVAL_ENABLED=false
FEATURE_AUTO_APPROVE_ENABLED=false
ORCHESTRATOR_DB_HOST=
ORCHESTRATOR_DB_PORT=3306
ORCHESTRATOR_DB_NAME=openclaw_orchestrator
ORCHESTRATOR_DB_USER=openclaw_service
ORCHESTRATOR_DB_PASSWORD=
ORCHESTRATOR_DB_POOL_MIN=2
ORCHESTRATOR_DB_POOL_MAX=10
SSOT_BASE_URL=
SSOT_API_TOKEN=
SSOT_WEBHOOK_VERIFY_SECRET=
DISCORD_CONTROL_URL=
REPORT_TIMEZONE=Asia/Ho_Chi_Minh
REPORT_SCHEDULE=22:00
AI_PROVIDER_PRIMARY=
AI_PROVIDER_FALLBACK=
AI_DAILY_BUDGET=
AI_MONTHLY_BUDGET=
WORKFLOW_MAX_STEPS=
WORKFLOW_MAX_DURATION_MS=
WORKER_MAX_CONCURRENCY=
FAST_MAX_LLM_CALLS=1
FAST_LATENCY_BUDGET_MS=3000
STANDARD_MAX_LLM_CALLS=2
STANDARD_LATENCY_BUDGET_MS=8000
STRICT_MAX_LLM_CALLS=
STRICT_LATENCY_BUDGET_MS=
CRITIC_LOW_RISK_SAMPLE_RATE=
CONTEXT_MAX_TOKENS=
WORKFLOW_MAX_COST=
CACHE_TTL_SECONDS=
SLA_WARNING_PERCENT=70
BULK_APPROVAL_MAX_ITEMS=
BULK_APPROVAL_MAX_TOTAL=
AUTO_APPROVE_MODE=SHADOW
AUTO_APPROVE_MAX_AMOUNT=
AUTO_APPROVE_DAILY_CAP=
AUTO_APPROVE_MIN_CONFIDENCE=
AUTO_APPROVE_MIN_AGENT_RELIABILITY=
MEMORY_TTL_DAYS=
APPROVAL_TTL_MINUTES=
AGENT_LOG_RETENTION_DAYS=
AGENT_HISTORY_RETENTION_DAYS=
MEMORY_REVIEW_REQUIRED=true
AGENT_CANARY_PERCENT=5
AGENT_SOURCE_REPO_PATH=
AGENT_SOURCE_DEFAULT_BRANCH=
REALTIME_TRANSPORT=sse
```

### `Dan/dan_ai`

```env
OPENCLAW_URL=
OPENCLAW_SECRET=
DISCORD_TOKEN=
CEO_DISCORD_USER_ID=
CEO_DISCORD_GUILD_ID=
CEO_DISCORD_CHANNEL_ID=
CEO_REAUTH_TTL_MINUTES=
CEO_SOURCE_EDIT_ENABLED=true
CEO_EXECUTABLE_PATCH_ENABLED=false
```

Không dùng một token duy nhất cho mọi hướng giao tiếp; token inbound/outbound phải tách và có rotation procedure.

## 11. Verification và acceptance checklist

- [ ] SSOT xác nhận event catalog và API/action catalog.
- [ ] Database `openclaw_orchestrator` được tạo riêng, có service account và migration ownership rõ.
- [ ] OpenClaw không truy cập trực tiếp database Ecommerce; Ecommerce và `dan_ai` không truy cập trực tiếp database OpenClaw.
- [ ] Signature sai, timestamp cũ và replay event đều bị từ chối.
- [ ] Hai request cùng `event_id` chỉ tạo một workflow.
- [ ] Worker restart không làm mất task và không execute trùng.
- [ ] SSOT outage được retry, sau đó chuyển dead-letter.
- [ ] Agent chỉ gọi được action trong allowlist.
- [ ] Low-risk action ghi đúng vào `My_Ecommerce/dashboard`.
- [ ] High-risk action không execute trước approval.
- [ ] User/guild/channel không hợp lệ không thể approve.
- [ ] Approval hết hạn, dùng lại hoặc payload đã đổi đều bị từ chối.
- [ ] Hai approval đồng thời chỉ có một lần execute.
- [ ] Purchase Order Draft xuất hiện đúng trên business dashboard.
- [ ] Không có business data nào được ghi vào `Dan/dan_ai/dashboard`.
- [ ] Cả 5 agent đều tạo daily report độc lập theo đúng DTO.
- [ ] Daily report có đủ 5 section: R&D, Logistics, CFO, Ops, CSKH.
- [ ] Agent lỗi/chậm được đánh dấu `FAILED`, `PARTIAL` hoặc `NO_DATA`, không làm mất toàn bộ report.
- [ ] Daily report chỉ được gửi một lần theo mỗi ngày/timezone.
- [ ] Audit trace đầy đủ: `event → workflow → agent → approval → SSOT receipt`.
- [ ] PII/financial data được redacted khỏi log và Discord summary.
- [ ] `/fetch` và browser tools được giới hạn để tránh SSRF hoặc truy cập ngoài allowlist.
- [ ] Domain/Application không import trực tiếp Express, Discord.js, Axios hoặc database driver.
- [ ] Mọi external dependency được inject từ composition root và có fake implementation trong unit test.
- [ ] Thêm agent mới chỉ cần implement contract, đăng ký registry, thêm policy và test; không sửa workflow core.
- [ ] Cả 5 agent report đều kế thừa/implement `BaseDailyReport` và không tự gửi Discord.
- [ ] Không có controller chứa business rule hoặc repository gọi ngược controller/service transport.
- [ ] Mọi public service method có input/output schema và test contract tương ứng.
- [ ] Error class, error code, structured logging và correlation ID được dùng thống nhất.
- [ ] Agent/tool/model được resolve qua capability registry, không route bằng chuỗi `if/else` rải rác.
- [ ] Planner tạo task graph có budget, timeout, dependency và giới hạn số bước.
- [ ] Context/memory có scope, TTL, redaction và không làm rò rỉ dữ liệu giữa tenant/workflow.
- [ ] Model fallback vẫn trả đúng DTO và không tự vượt risk policy.
- [ ] Task độc lập được chạy song song nhưng kết quả tổng hợp deterministic.
- [ ] Proposal verifier kiểm tra schema, policy và business invariant trước SSOT execution.
- [ ] Workflow có dry-run, replay, pause, resume, cancel và recovery operator controls.
- [ ] Có trace riêng cho planner, model, agent, tool, SSOT call và cost/latency.
- [ ] CEO tạo được goal/OKR, đổi priority và nhận exception inbox/brief.
- [ ] Mỗi agent có job profile, SOP versioned, KPI và autonomy level.
- [ ] Các handoff R&D–Logistics–CFO–Ops–CSKH dùng DTO chuẩn và trace được.
- [ ] KPI có công thức, nguồn dữ liệu, target, variance, trend và owner.
- [ ] AI output phân biệt fact/inference/recommendation và có evidence/confidence.
- [ ] Chi phí được giới hạn theo agent/workflow/ngày/tháng và có hard stop.
- [ ] Primary provider lỗi thì fallback/degraded/manual mode hoạt động đúng.
- [ ] Emergency stop dừng được toàn bộ hoặc một agent mà không làm hỏng transaction đang commit.
- [ ] Backup/restore, migration/rollback và disaster recovery rehearsal đạt RPO/RTO.
- [ ] Feature flag, alert, SLO dashboard và operator runbook hoàn chỉnh.
- [ ] `dan_ai Dashboard` quản lý được đủ 5 Đần với status, task, queue, KPI, cost, model và report.
- [ ] 🦞 OpenClaw Monitor hiển thị đúng bước hiện tại và bước kế tiếp của workflow.
- [ ] Workflow detail có timeline, task graph, approval, tool/model calls và SSOT receipt đã redact.
- [ ] Realtime Monitor reconnect không làm mất/trùng event và không lộ dữ liệu ngoài quyền CEO.
- [ ] Các nút pause/resume/cancel/retry/replay/suspend/manual/emergency stop có confirmation và audit.
- [ ] `dan_ai Dashboard` không truy cập trực tiếp database OpenClaw hoặc Ecommerce.
- [ ] CEO suspend/quarantine được riêng một agent; bốn agent còn lại tiếp tục hoạt động.
- [ ] Agent bị suspend không thể tự enable, dùng token cũ hoặc gọi tool/action production.
- [ ] Workflow phụ thuộc agent bị khóa chuyển đúng `BLOCKED_AGENT_UNAVAILABLE` hoặc fallback đã duyệt.
- [ ] CEO xem và sửa source/config đúng agent qua draft/diff/test/sandbox/canary/rollback.
- [ ] Dashboard không ghi trực tiếp source production và không hiển thị secret/`.env`.
- [ ] Shared-core change không thể deploy bằng permission sửa riêng một agent.
- [ ] Realtime log của từng agent có workflow/task/step/cost/error và reconnect không mất/trùng.
- [ ] History/audit là immutable; agent không thể sửa hoặc xóa lịch sử của mình.
- [ ] Raw log không tự trở thành memory; memory candidate có evidence/confidence/TTL và review.
- [ ] Memory không rò rỉ giữa agents hoặc workflow scope và rollback được theo version.
- [ ] Decision Gate chọn FAST/STANDARD/STRICT không sử dụng thêm LLM call.
- [ ] FAST path dùng tối đa một LLM call và tác vụ SOP deterministic đạt 0 call.
- [ ] STANDARD path không chạy critic mặc định; critic chỉ chạy khi policy condition đúng.
- [ ] STRICT path giữ đầy đủ invariant, critic cần thiết và CEO approval.
- [ ] Schema, permission, state, amount, inventory, voucher và idempotency được kiểm tra bằng code.
- [ ] Planner/Decomposer được gộp cho task graph đơn giản và output vẫn đúng contract.
- [ ] Model cascade chỉ escalate khi schema/confidence/risk/budget yêu cầu.
- [ ] Context minimizer và cache không trả dữ liệu stale hoặc làm rò rỉ PII.
- [ ] Vượt token/cost/call/step/deadline budget chuyển early-exit/fallback/manual review, không loop vô hạn.
- [ ] Monitor hiển thị execution profile, budget usage, latency từng stage và escalation/critic reason.
- [ ] Benchmark đủ 5 agents chứng minh đạt SLO/cost target mà không giảm safety HIGH RISK.
- [ ] Bulk Approval recheck từng item và trả partial result khi item stale/expired/failed.
- [ ] Bulk Approval không vượt max items/max total và yêu cầu CEO re-auth/confirmation.
- [ ] Auto-Approve obey `HARD_DENY > MANUAL > AUTO > DEFAULT_DENY`.
- [ ] Auto-Approve rule có item threshold, cumulative daily cap, confidence, reliability, expiry và kill switch.
- [ ] Auto-Approve chạy SHADOW trước CANARY; HIGH/CRITICAL không bao giờ được tự duyệt.
- [ ] Auto-approved action lưu actor `POLICY_ENGINE`, rule version, evidence và audit đầy đủ.
- [ ] Mỗi workflow type có SLA/token/cost/call budget versioned.
- [ ] Warning được phát realtime khi đạt ngưỡng và hiển thị stage gây chậm trong Monitor.
- [ ] Vượt hard timeout/budget chuyển degraded fallback hoặc manual review mà không bỏ permission/invariant/approval.
- [ ] Mỗi R1–R8 đều deploy với feature flag, smoke, canary, release report và rollback test.
- [ ] Không phát hành release kế tiếp khi critical gate của release trước chưa đạt.
- [ ] T200 chỉ đánh dấu progressive GA sau khi toàn bộ milestones được deploy và ổn định.

## 12. Điều kiện bắt đầu code và phát hành

### Trước khi bắt đầu các task implementation phụ thuộc contract

Phải hoàn tất T01–T08:

1. URL/repo và API contract thật của `My_Ecommerce/dashboard`.
2. Danh sách event outbound và action inbound được SSOT owner xác nhận.
3. Approval policy và danh tính CEO đã chốt.
4. DTO, error code, retry, HMAC và idempotency convention đã khóa version.

### Gate chung trước mỗi production release

Phải có:

1. Contract/schema của release đã khóa version và backward-compatible.
2. Migration/rollback hoặc roll-forward đã rehearsal trên staging.
3. Unit/contract/integration/security tests của phạm vi release đã pass.
4. Feature flags của capability mới mặc định `OFF`.
5. Health, metrics, logs, alert và rollback command đã sẵn sàng.
6. Deploy production với flag OFF, chạy smoke rồi mới chuyển shadow/read-only/canary.
7. Release report ghi SLO, error, cost, incidents và quyết định expand/hold/rollback.

### Gate theo milestone

- R1: intake/idempotency/audit/queue/SSOT-read pass; không có business write.
- R2: 5 agents và Monitor pass realtime, redaction và read-only isolation.
- R3: CEO cockpit, proposal, individual approval và report đủ 5 agents pass; vẫn propose-only.
- R4: LOW RISK write canary, permission, suspend, idempotency và reconciliation pass.
- R5: Source Manager, sandbox/canary/rollback và curated memory isolation pass.
- R6: FAST/STANDARD/STRICT benchmark đạt cost/latency/quality target.
- R7: Bulk Approval pass stale/partial checks; Auto-Approve pass shadow/canary/caps; SLA fallback pass.
- R8/T200: tất cả release reports ổn định, DR rehearsal và CEO/operator GA sign-off hoàn tất.

Kết quả mong muốn là: `My_Ecommerce/dashboard` giữ toàn bộ business truth; OpenClaw điều phối và thực thi có kiểm soát; `dan_ai Dashboard` là cockpit riêng của CEO để quản lý quyền, source/version, lifecycle, log realtime, history/memory, approval, report và toàn bộ hoạt động của 5 Đần qua 🦞 OpenClaw Monitor.
