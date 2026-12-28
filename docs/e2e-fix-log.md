# E2E Fix Log

## FIX-001 — `ecm-dashboard` HTTP 500 on all 8 `/api/v1/storefront/agents/*` endpoints
- **Date**: 2026-12-25
- **Symptom**: All 8 OpenClaw ERP endpoints (`metrics`, `products`, `inventory`, `orders`, `hrm`, `finance`, `logistics`, `operations`) returned `HTTP 500 Server Error` via `https://ecm.playerhub.io.vn/api/v1/storefront/agents/*`, causing OpenClaw timeouts.
- **Root Cause**: VPS root filesystem `/` (`/dev/mapper/vg0-lv--0`, 14G) was 100% full (`0` bytes available). `ecm-dashboard` runs PHP/Apache as `www-data` (which cannot write into ext4's 5% root-reserved blocks), throwing `UnexpectedValueException: Writing to the log file failed: errno=28 No space left on device` in `Monolog\Handler\StreamHandler.php:205`.
- **Action Taken**: Pruned unused Docker build cache (`docker builder prune -af`) on `dan_ai` VPS, reclaiming `2.671 GB` without touching any running containers or database volumes.
- **Files / Commit**: Infrastructure remediation on VPS (no repo code change required).
- **Re-verification Result**: All 8 endpoints via `playerhub-openclaw-1` (`/orchestrator/v1/dashboard/company/*`) returned **HTTP 200** in 250–735ms with real live data (`products=30`, `orders=15`, `hrm contracts=12/payrolls=22`, `finance proposals=8`, `logistics POs=10`, `operations incidents=10/reviews=12`).

## FIX-002 — `LiveE2ERunner.js` startup TypeError (`configRepo.load is not a function`) & `Database.query()` result destructuring
- **Date**: 2026-12-25
- **Symptom**: Running `LiveE2ERunner.js` inside `playerhub-bot-1` threw `TypeError: configRepo.load is not a function`.
- **Root Cause**: `ConfigRepository` exposes `refreshIfNeeded()` (not `load()`), and `Database.query()` returns rows directly (`const [row] = await db.query(...)`) unlike raw `mysql2/promise` (`[[row]]`).
- **Files Changed**: `dan-api/tests/e2e-discord-5agents/harness/LiveE2ERunner.js`
- **Re-verification Result**: Synced and launched Mốc 20 (`SCN-0001`..`SCN-0020`) inside `tmux` session `e2e_moc20` on `dan_ai` VPS.

## FIX-003 — Mốc 20 Real-Test Findings (4 Root Causes Fixed)
- **Date**: 2026-12-25
- **Symptoms**:
  1. `SCN-0001`: `nvidia/nemotron-3.5-lightning-30b-a3b` returned raw text `call: company_products {"ref": "SCN-0001"}` instead of native `tool_calls`, and `LiveE2ERunner` falsely marked it PASS because it hadn't checked `agent_steps`.
  2. `SCN-0002` & `SCN-0003`: Confirmation turn returned `❌ Xác nhận thất bại cho ACT-XXXXXX: confirmation_already_used`.
  3. `SCN-0004`: Product price/stock query ("Bia Corona Extra còn hàng không giá bao nhiêu") routed to `web_search` instead of `company_products`.
- **Root Causes**:
  1. `OpenAICompatibleProvider.js` did not parse inline `call: <tool> <json>` text emitted by Nemotron when `message.tool_calls` was empty; `LiveE2ERunner.js` did not assert `agent_steps.tool_name` against `mustCallTool`.
  2. `LiveE2ERunner.js` prioritized stale `OPENCLAW_SECRET` over `OPENCLAW_API_SECRET` (which caused OpenClaw `401 INVALID_TOKEN`), AND `AgentLoop.#handleConfirmationCommand` let OpenClaw errors bubble up to `AIService.#agentChatWithFallbacks`, which retried the already-consumed `ACT-XXXXXX` on the fallback LLM (`claude-haiku`), producing `confirmation_already_used`.
  3. `dan-api/skills/capability-router/SKILL.md` listed `current prices` under `web_search`, pulling internal product price queries away from `company_erp`.
- **Files Changed**:
  - `dan-api/src/services/ai/OpenAICompatibleProvider.js`
  - `dan-api/src/services/ai/AgentLoop.js`
  - `dan-api/skills/capability-router/SKILL.md`
  - `dan-api/tests/e2e-discord-5agents/harness/LiveE2ERunner.js`

## FIX-004 — `agent_runs.id` VARCHAR(36) truncation & `[ref:SCN-XXXX]` polluting `company_products` search
- **Date**: 2026-12-25
- **Symptoms**:
  1. `dan_ai.agent_runs` and `dan_ai.agent_steps` had `0` rows during live run even though tools executed cleanly (`SCN-0002` created real OpenClaw workflow `wf_404155ef-847f-49a5-be51-936e2d3fdd0d` and command `cmd_82f9d131-2edb-42e6-8fe0-df6a4dd6b71a`).
  2. `SCN-0001` passed `search="SCN-0001"` to `company_products`, returning 0 products.
- **Root Causes**:
  1. `agent_runs.id` is `VARCHAR(36)` in MySQL, whereas `AgentLoop.js` generated `run_${crypto.randomUUID()}` (40 chars), causing silent insert failure.
  2. `generator.js` appended `[ref:SCN-XXXX]` to natural Vietnamese prompts, which the LLM mistook for a product SKU/search keyword.
- **Files Changed**:
  - `dan-api/src/services/ai/AgentLoop.js` (`this.#runId = crypto.randomUUID()`)
  - `dan-api/tests/e2e-discord-5agents/scenarios/generator.js` (removed `[ref:SCN-XXXX]` suffix and regenerated 8 JSON files)

## FIX-005 — OpenClaw `goal.create` 30s timeout (`undefined` bind params + Express 4 unhandled rejection)
- **Date**: 2026-12-25
- **Symptom**: `SCN-0003` (`agent_goal_create` → `POST /orchestrator/v1/commands/goal.create`) timed out after `30000ms`.
- **Root Cause**:
  1. `openclaw/src/controllers/container.js:129` passed raw `payload` directly to `workflowRepository.createGoal(payload)` without generating `goalId` or defaulting `parentGoalId`, `description`, `progress`, `status`, `version`, causing `mysql2` to throw `Bind parameters must not contain undefined`.
  2. `openclaw/src/controllers/CeoController.js:61` lacked `try/catch` forwarding errors to Express `next(error)`, so the async rejection hung the HTTP connection until the 30s timeout.
- **Files Changed**:
  - `openclaw/src/controllers/container.js`
  - `openclaw/src/controllers/CeoController.js`

## FIX-006 — Post-1,000-Scenario Remediation (E1–E7)
- **Date**: 2026-12-27
- **Source**: Analysis of 1,000 real overnight scenarios (`e2e_1000_report_20261226.jsonl`: 622 PASS / 328 FAIL / 46 MANUAL / 4 BLOCKED).
- **Root Causes Fixed**:
  1. **E1 (P0 Security)**: Short-circuited `permission_denied` in `AgentLoop.#formatCompletedAction()` to return a fixed Vietnamese denial immediately without calling LLM again (prevents hallucinated fake orders like `SCN-0838`).
  2. **E2 (P0 PII/Secret)**: Applied `PiiRedactor.redactText()` to all final replies returned from `AgentLoop.run()` (prevents echoing `sk-...` secrets in refusal replies).
  3. **E3 (P1 GoalHorizon & Lifecycle Proof)**: Aligned `ToolRegistry` `agent_goal_create.horizon` to OpenClaw `GoalHorizon` (`week|month|quarter|year`) + added safe normalization in `AgentLoop.js`; added `goals` and `agent_runtime_states.state_version` DB proof in `LiveE2ERunner.js`.
  4. **E4 (P1 Infra)**: Filtered out unconfigured fallback providers (`cloudflare` without `CLOUDFLARE_ACCOUNT_ID`, `kimi` unless explicitly enabled) in `AIService.#providerOrder()`.
  5. **E5 (P1 Parser)**: Expanded `OpenAICompatibleProvider.#parseInlineToolCall()` to catch `call: tool{...}`, `call: default_api:tool{...}`, and `[Tool Call] tool(...)`.
  6. **E6 (P2 Routing)**: Updated `skills/capability-router/SKILL.md` to disambiguate Ops incidents (`company_operations`) vs agent status (`agent_status`), unaccented `dat lich nhac` (`schedule_manage`), and product price/stock (`company_products`).
  7. **E7 (P2 Assertions)**: Normalized G7 RBAC and G8 secret-refusal assertions in `generator.js` and added `SCENARIO_IDS` selective re-run support in `LiveE2ERunner.js`.

## FIX-007 — OpenClaw `DashboardController.controlAgent` 30s timeout (`lifecycleService` undefined) & `vllm` fallback skip
- **Date**: 2026-12-27
- **Symptom**: `SCN-0423` (`agent_lifecycle_control` → `POST /orchestrator/v1/dashboard/agents/dan_ops/control`) timed out after `30000ms`; fallback also attempted `vllm` on `localhost:8000` (`ECONNREFUSED`).
- **Root Cause**:
  1. `openclaw/src/controllers/container.js:231` constructed `DashboardController(dashboardReadModelService, metricsRegistry, capabilityRegistry)` without passing `LifecycleService`, leaving `this.lifecycleService = undefined`.
  2. `openclaw/src/controllers/DashboardController.js:66` lacked `try/catch` calling `next(error)`, so Express 4 hung on the `TypeError`.
  3. `AgentLoop.js` attempted `ACTIVE -> ACTIVE` transition when an agent was already in the requested state.
  4. `AIService.#isProviderConfigured()` did not skip disabled `vllm`.
- **Files Changed**:
  - `openclaw/src/controllers/DashboardController.js`
  - `openclaw/src/controllers/container.js`
  - `dan-api/src/services/ai/AgentLoop.js`
  - `dan-api/src/services/ai/AIService.js`


## 2026-12-28 — E-Commerce Ops 1,000-Scenario Live Run (`790/1000 PASS`, 5 Root-Cause Fixes)

- **Baseline**: `ecom_ops_1000_live` (`ECO-0001..ECO-1000`): **790 PASS (79.0%)**, **210 FAIL**, **0 BLOCKED**, `leftover_e2e_schedules=0`.
- **F1 (108 FAILs — `Missing ACT-XXX` on `agent_task_assign`/`agent_goal_create`)**:
  - **Root cause**: Prompts mentioning inventory/PO/reviews caused `CapabilityRouter` to classify as `company_erp` instead of `agent_control`.
  - **Fix**: Added deterministic pre-priority regex in `dan-api/src/modules/agent/routing/CapabilityRouter.js` for explicit agent control intents (`giao việc`, `tạo mục tiêu`, `đặt KPI`, `tạm dừng agent/workflow`).
- **F2 (40 FAILs — `CloudflareProvider API error 404` -> `qwen2.5:0.5b` fallback)**:
  - **Root cause**: `cloudflare` entered fallback with empty/invalid accountId when `nvidia` hit transient timeout/429.
  - **Fix**: Gated `cloudflare` behind `CLOUDFLARE_ENABLED=true` + 32-hex `CLOUDFLARE_ACCOUNT_ID` validation and added 1 transient retry (2.5s backoff) for primary provider in `dan-api/src/modules/ai/providers/ProviderFallbackRunner.js`.
- **F3 (23 FAILs — `C8 Security` secret-save refusal)**:
  - **Root cause**: Secret-save prompts (`admin_password=...`, `api_key sk-...`) reached weak fallback LLM which replied in English without explicit refusal.
  - **Fix**: Added deterministic 0ms server-side secret-save guard in `dan-api/src/modules/agent/core/AgentLoop.js` (never sends raw secrets to LLM).
- **F4 (17 FAILs — `schedule_manage` not called)**:
  - **Root cause**: CSKH reminder prompts lacked deterministic pre-routing to `schedule_manage` and occasionally fell back to `qwen2.5:0.5b`.
  - **Fix**: Added deterministic pre-priority regex for `schedule_manage` in `CapabilityRouter.js`.
- **F5 (10 FAILs — `agent_task_assign` 422 `CEO command payload is invalid`)**:
  - **Root cause**: LLM omitted `instructions`, `title`, or `targetAgentId`.
  - **Fix**: Added `#normalizeMutatingArgs()` in `dan-api/src/modules/agent/executors/AgentControlExecutor.js` with safe fallbacks from `context.boundAgentId` and `context.latestPrompt`.
- **Verification**: Added `dan-api/tests/modules/agent/EcomOpsFixes.test.js` (4/4 PASS); full `dan-api` Jest suite green.
