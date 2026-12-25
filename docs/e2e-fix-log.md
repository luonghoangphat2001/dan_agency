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
