'use strict';

const crypto       = require('crypto');
const fs           = require('fs');
const path         = require('path');
const localization = require('@lang');
const AiResponseFormat = require('@enums/ai-response-format.enum');
const WebFallback = require('@enums/agent-web-fallback.enum');
const PiiRedactor = require('@utils/PiiRedactor');
const PendingConfirmationService = require('@services/ai/PendingConfirmationService');
const AgentStateRepository = require('@models/AgentStateRepository');

/** Maximum number of tool-call iterations before forcing a final text response. */
// Keep multi-topic Telegram requests within Gemini's quota window while still
// allowing one search round and one refinement round before final synthesis.
const MAX_ITERATIONS = 2;

const CONFIRM_COMMAND_REGEX = /^(?:xác\s*nhận|xac\s*nhan|confirm)\s+(ACT-[A-Z0-9]{4,12})\b/i;
const CANCEL_COMMAND_REGEX = /^(?:hủy|huy|cancel)\s+(ACT-[A-Z0-9]{4,12})\b/i;

/** Default capability routing prompt used when the capability-router skill is not loaded. */
const DEFAULT_ROUTING_PROMPT =
  'Classify this request as JSON only. Choose exactly one capability: '
  + 'schedule_manage for reminders/calendar/meetings/events/tasks; '
  + 'company_erp for internal company Dashboard/business data/orders/revenue/products/SKU/inventory/stock/HRM/payroll/contracts/finance/proposals/logistics/purchase orders/CSKH/incidents/reviews; '
  + 'agent_control for checking status/pausing/resuming/assigning tasks/creating goals/controlling workflows of the 5 Dan agents (dan_rnd, dan_logistics, dan_cfo, dan_ops, dan_cskh); '
  + 'web_search for current public web research, search, weather, real-time facts, news, price, public information; '
  + 'memory for explicit save/recall requests; none for ordinary conversation. '
  + 'Schema: {"capability":"schedule_manage|company_erp|agent_control|web_search|memory|none"}.';

/** Default capability→tool map used when capabilities.json is not loaded. */
const DEFAULT_CAPABILITIES = {
  schedule_manage:            { tools: ['schedule_manage'],                                        mutating: true  },
  company_erp: {
    tools: [
      'company_dashboard_metrics',
      'company_products',
      'company_inventory',
      'company_orders',
      'company_hrm',
      'company_finance',
      'company_logistics',
      'company_operations',
    ],
    mutating: true,
  },
  agent_control: {
    tools: [
      'agent_status',
      'agent_lifecycle_control',
      'agent_task_assign',
      'agent_goal_create',
      'agent_workflow_control',
      'agent_analysis_request',
    ],
    mutating: true,
  },
  web_search:                 { tools: ['web_search', 'web_crawl', 'http_fetch', 'browser_automate'], mutating: false },
  memory:                     { tools: ['save_memory', 'recall_memory'],                           mutating: false },
  none:                       { tools: [],                                                         mutating: false },
};

/**
 * Drives a multi-turn AI agent loop.
 *
 * Each iteration:
 *   1. Calls provider.chatWithTools(messages, systemPrompt)
 *   2. If the response is text → done, return it.
 *   3. If the response is tool_calls → execute each tool via OpenClawService,
 *      append both the assistant's tool-call turn and the tool results turn to
 *      the message history, then loop.
 *
 * After MAX_ITERATIONS, falls back to provider.chat() with a summary instruction.
 */
class AgentLoop {
  /** @type {import('./ai/AIProvider')} */
  #provider;
  /** @type {import('./OpenClawService')} */
  #openClaw;
  /** @type {import('../models/InsightRepository')|null} */
  #insightRepo;
  /** @type {import('./SchedulerService')|null} */
  #scheduler;
  /** @type {{userId: string, platform: string, channelId: string}|null} */
  #context = null;
  /** @type {string} */
  #routingPrompt;
  /** @type {Record<string, {tools: string[]|null, mutating: boolean}>} */
  #capabilityMap;
  /** @type {PendingConfirmationService} */
  #confirmationService;
  /** @type {AgentStateRepository|null} */
  #stateRepo = null;
  /** @type {string|null} */
  #runId = null;
  /** @type {number} */
  #stepCounter = 0;

  /**
   * @param {import('./ai/AIProvider')} provider
   * @param {import('./OpenClawService')} openClawService
   * @param {import('../models/InsightRepository')|null} insightRepo
   * @param {import('./SchedulerService')|null} schedulerService
   * @param {import('@services/agent/skills/SkillService')|null} skillService
   * @param {{ confirmationService?: PendingConfirmationService, stateRepo?: AgentStateRepository|null }} [options]
   */
  constructor(
    provider,
    openClawService,
    insightRepo = null,
    schedulerService = null,
    skillService = null,
    { confirmationService = PendingConfirmationService.defaultInstance, stateRepo = null } = {}
  ) {
    this.#provider    = provider;
    this.#openClaw    = openClawService;
    this.#insightRepo = insightRepo;
    this.#scheduler   = schedulerService;
    this.#routingPrompt = AgentLoop.#loadRoutingPrompt(skillService);
    this.#capabilityMap = AgentLoop.#loadCapabilityMap(skillService);
    this.#confirmationService = confirmationService;
    this.#stateRepo = stateRepo || (insightRepo?._db ? new AgentStateRepository(insightRepo._db) : null);
  }

  /**
   * Run the agent loop until a final text response or MAX_ITERATIONS.
   *
   * @param {Array<{role: string, content?: string}>} messages  Initial message history.
   * @param {string} systemPrompt
   * @param {{userId: string, platform: string, channelId: string}|null} context
   * @returns {Promise<{ text: string, tokensIn: number, tokensOut: number }>}
   */
  async run(messages, systemPrompt, context = null) {
    this.#context = context;
    this.#runId = crypto.randomUUID();
    this.#stepCounter = 0;

    const latestPrompt = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    await this.#safeCreateRun(latestPrompt);

    // Server-side 2-step confirmation / cancellation intercept (deterministic, zero LLM reliance)
    const confirmReply = await this.#handleConfirmationCommand(latestPrompt);
    if (confirmReply !== null) {
      await this.#safeCompleteRun('success', confirmReply, 0, 0);
      return { text: confirmReply, tokensIn: 0, tokensOut: 0, runId: this.#runId };
    }

    let current  = [...messages];
    let totalIn  = 0;
    let totalOut = 0;
    const searchResults = [];
    let searchOnly = true;
    const routedTools = await this.#routeCapability(messages);
    const forcedTools = Array.isArray(this.#context?.forcedAllowedToolNames)
      ? this.#context.forcedAllowedToolNames
      : null;
    const allowedToolNames = forcedTools
      ? (Array.isArray(routedTools) && routedTools.length > 0
        ? (routedTools.filter((t) => forcedTools.includes(t)).length > 0
          ? routedTools.filter((t) => forcedTools.includes(t))
          : forcedTools)
        : forcedTools)
      : routedTools;

    for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
      // Side-effecting/internal capabilities must be single-shot. The next
      // round is only for summarising the tool result; exposing the same
      // mutation tool again can create duplicate reminders or actions.
      const isRestricted = Array.isArray(allowedToolNames);
      const mutatingTools = this.#getMutatingTools();
      const roundTools = iter > 0 && isRestricted && allowedToolNames.some((name) =>
        mutatingTools.includes(name)
      ) ? [] : allowedToolNames;
      let round;
      try {
        round = await this.#provider.chatWithTools(current, systemPrompt, {
          allowedToolNames: roundTools,
          requireToolCall: iter === 0 && isRestricted && roundTools.length > 0,
        });
      } catch (error) {
        if (searchOnly && searchResults.length) {
          return this.#answerFromSearch(messages, systemPrompt, searchResults, false, totalIn, totalOut);
        }
        throw error;
      }
      totalIn  += round.tokensIn  || 0;
      totalOut += round.tokensOut || 0;

      if (round.type === 'text') {
        if (typeof round.text !== 'string' || !round.text.trim()) {
          if (searchOnly && searchResults.length) {
            return this.#answerFromSearch(messages, systemPrompt, searchResults, false, totalIn, totalOut);
          }
          throw new Error(localization.t('agent.errors.empty_model_response'));
        }
        return { text: PiiRedactor.redactText(round.text), tokensIn: totalIn, tokensOut: totalOut };
      }

      if (round.type === 'tool_calls') {
        searchOnly = searchOnly && round.toolCalls.every((call) => call.name === 'web_search');
        const names = round.toolCalls.map((c) => c.name).join(', ');
        console.log(`[AgentLoop] iter=${iter + 1} tools=[${names}]`);

        // Execute all requested tools
        const toolResults = await Promise.all(
          round.toolCalls.map(async (call) => {
            const tStep = Date.now();
            const content = await this.#executeTool(call.name, call.args);
            const durationMs = Date.now() - tStep;
            await this.#safeRecordStep({
              toolName: call.name,
              toolInput: call.args,
              toolOutput: PiiRedactor.redactObject(content),
              durationMs,
            });
            return { id: call.id, name: call.name, content };
          })
        );

        searchResults.push(...toolResults.filter((result) => result.name === 'web_search'));
        if (searchOnly && searchResults.length && searchResults.every(({ content }) =>
          !Array.isArray(content?.results) || content.results.length === 0
        )) {
          const searchFallback = await this.#answerFromSearch(messages, systemPrompt, searchResults, true, totalIn, totalOut);
          await this.#safeCompleteRun('success', searchFallback.text, searchFallback.tokensIn, searchFallback.tokensOut);
          return searchFallback;
        }

        const actionText = this.#formatCompletedAction(toolResults);
        if (actionText) {
          const safeActionText = PiiRedactor.redactText(actionText);
          await this.#safeCompleteRun('success', safeActionText, totalIn, totalOut);
          return { text: safeActionText, tokensIn: totalIn, tokensOut: totalOut, runId: this.#runId };
        }

        // Redact PII before sending tool results back to external LLM providers
        const safeToolResults = toolResults.map((item) => ({
          ...item,
          content: PiiRedactor.redactObject(item.content),
        }));

        // Append assistant tool-call turn + redacted tool results turn
        current = [
          ...current,
          { role: 'assistant_tool_call', toolCalls: round.toolCalls },
          { role: 'tool_result',         results: safeToolResults },
        ];
      }
    }

    // Max iterations reached — force final answer
    console.warn(`[AgentLoop] max iterations (${MAX_ITERATIONS}) reached, forcing final answer`);
    // Keep the tool-result message format when finalising. Calling plain
    // chat() here loses the provider-specific function-call history shape
    // (and breaks Gemini's ChatSession input contract).
    let fallback;
    try {
      fallback = await this.#provider.chatWithTools(
        current,
        systemPrompt + '\n\n' + localization.t('tools.agent_loop.final_synthesis_instruction'),
        { allowedToolNames: [], requireToolCall: false },
      );
    } catch (error) {
      if (searchOnly && searchResults.length) {
        return this.#answerFromSearch(messages, systemPrompt, searchResults, false, totalIn, totalOut);
      }
      throw error;
    }
    const text = fallback.text;
    if (typeof text !== 'string' || !text.trim()) {
      if (searchOnly && searchResults.length) {
        return this.#answerFromSearch(messages, systemPrompt, searchResults, false, totalIn, totalOut);
      }
      throw new Error(localization.t('agent.errors.empty_model_response'));
    }
    const tokensIn  = totalIn  + (fallback.tokensIn  || 0);
    const tokensOut = totalOut + (fallback.tokensOut || 0);
    return { text: PiiRedactor.redactText(text), tokensIn, tokensOut };
  }

  async #answerFromSearch(messages, systemPrompt, results, unavailable, tokensIn, tokensOut) {
    const instruction = unavailable
      ? localization.t('tools.agent_loop.web_unavailable_instruction')
      : localization.t('tools.agent_loop.web_results_instruction', {
        results: JSON.stringify(results).slice(0, WebFallback.MAX_CONTEXT_CHARS),
      });
    const answer = await this.#provider.chat(messages, `${systemPrompt}\n\n${instruction}`);
    if (typeof answer.text !== 'string' || !answer.text.trim()) {
      throw new Error(localization.t('agent.errors.empty_model_response'));
    }
    return {
      text: unavailable
        ? `${localization.t('tools.web_search.knowledge_notice')}\n\n${answer.text.trim()}`
        : answer.text.trim(),
      tokensIn: tokensIn + (answer.tokensIn || 0),
      tokensOut: tokensOut + (answer.tokensOut || 0),
    };
  }

  #formatCompletedAction(toolResults) {
    // Hard-block permission_denied immediately so LLM can NEVER hallucinate fake ERP data
    for (const item of toolResults) {
      const parsed = typeof item.content === 'string'
        ? (() => { try { return JSON.parse(item.content); } catch (_) { return null; } })()
        : item.content;
      if (parsed && parsed.ok === false && parsed.code === 'permission_denied') {
        return '🔒 Bạn không có quyền thực hiện thao tác này. Dữ liệu vận hành nội bộ và lệnh điều khiển 5 agent chỉ dành cho CEO được ủy quyền.';
      }
    }

    const mutatingTools = this.#getMutatingTools();
    const action = toolResults.find(({ name }) => mutatingTools.includes(name));
    if (!action) return null;

    const data = typeof action.content === 'string'
      ? (() => { try { return JSON.parse(action.content); } catch (_) { return null; } })()
      : action.content;
    if (!data || data.ok === false) return null;

    if (action.name === 'company_dashboard_metrics') {
      const metrics = data.data || data;
      const period = metrics.period || 'today';
      const orderCount = metrics.orders ?? metrics.order_count ?? 0;
      const revenue = metrics.revenue ?? metrics.total_revenue ?? 0;
      const products = metrics.products ?? metrics.product_count ?? 0;
      const currency = metrics.currency || 'VND';
      return localization.t('tools.company_dashboard_metrics.summary', {
        period,
        orderCount,
        revenue: Number(revenue).toLocaleString('vi-VN'),
        currency,
        products
      });
    }

    if (action.name === 'company_products') {
      const items = data.data?.data || data.data?.items || [];
      if (!items.length) {
        return localization.t('tools.company_products.empty');
      }
      const lines = items.slice(0, 10).map((p) => {
        const price = Number(p.effective_price ?? p.price ?? 0).toLocaleString('vi-VN');
        const stock = p.available_stock ?? 0;
        const status = p.is_available && stock > 0 ? '✅ Còn hàng' : '❌ Hết hàng';
        return `• **${p.name}** (\`${p.sku}\`) — ${price} VND | Tồn kho: **${stock}** (${status})`;
      });
      return `${localization.t('tools.company_products.list_header', { count: items.length })}\n\n${lines.join('\n')}`;
    }

    if (action.name === 'company_inventory') {
      const payload = data.data || data;
      const s = payload.summary || {};
      const items = payload.items || [];
      const header = `📦 **Báo cáo Tồn kho** (Tổng SP: ${s.total_products ?? 0} | Còn hàng: ${s.in_stock ?? 0} | Sắp hết: ${s.low_stock ?? 0} | Hết hàng: ${s.out_of_stock ?? 0} | Tổng tồn: ${Number(s.total_units ?? 0).toLocaleString('vi-VN')})`;
      if (!items.length) return `${header}\n\nKhông có sản phẩm nào khớp bộ lọc.`;
      const lines = items.slice(0, 10).map((p) => {
        const cat = Array.isArray(p.categories) && p.categories.length ? ` [${p.categories.join(', ')}]` : '';
        const badge = p.stock <= 0 ? '❌ Hết hàng' : (p.stock_status === 'low_stock' ? '⚠️ Sắp hết' : '✅ Còn');
        return `• **${p.name}** (\`${p.sku}\`)${cat} — Tồn: **${p.stock}** (${badge})`;
      });
      return `${header}\n\n${lines.join('\n')}`;
    }

    if (action.name === 'company_orders') {
      const payload = data.data || data;
      const s = payload.summary || {};
      const items = payload.items || [];
      const header = `🧾 **Đơn hàng** (Tổng: ${s.total_orders ?? 0} | Doanh thu: ${Number(s.total_revenue ?? 0).toLocaleString('vi-VN')} ${s.currency || 'VND'})`;
      if (!items.length) return `${header}\n\nKhông có đơn hàng phù hợp.`;
      const lines = items.slice(0, 10).map((o) =>
        `• \`${o.number}\` — **${o.status}** | ${Number(o.total ?? 0).toLocaleString('vi-VN')} ${o.currency || 'VND'} | KH: ${o.customer}`
      );
      return `${header}\n\n${lines.join('\n')}`;
    }

    if (action.name === 'company_hrm') {
      const payload = data.data || data;
      const s = payload.summary || {};
      const contracts = payload.contracts || [];
      const payrolls = payload.payrolls || [];
      const parts = [
        `👥 **Nhân sự (HRM)** — Hợp đồng: **${s.total_contracts ?? 0}** | Điểm hiệu suất TB: **${s.avg_performance_score ?? 0}** | Bảng lương: **${s.total_payrolls ?? 0}** (Tổng thực nhận: ${Number(s.total_net_salary ?? 0).toLocaleString('vi-VN')} VND)`,
      ];
      if (contracts.length) {
        parts.push('**Hợp đồng gần nhất:**\n' + contracts.slice(0, 6).map((c) =>
          `• \`${c.contract_code}\` ${c.employee} (${c.position} — ${c.department || 'N/A'}) | KPI: ${c.performance_score ?? 'N/A'}`
        ).join('\n'));
      }
      if (payrolls.length) {
        parts.push('**Bảng lương gần nhất:**\n' + payrolls.slice(0, 6).map((p) =>
          `• ${p.month} — ${p.employee}: Thực nhận **${Number(p.net_salary ?? 0).toLocaleString('vi-VN')} VND**`
        ).join('\n'));
      }
      return parts.join('\n\n');
    }

    if (action.name === 'company_finance') {
      const payload = data.data || data;
      const s = payload.summary || {};
      const items = payload.items || [];
      const header = `💰 **Tài chính (CFO)** — Đề xuất: **${s.total_proposals ?? 0}** (Chờ duyệt: ${s.pending_count ?? 0} | Khẩn: ${s.urgent_count ?? 0}) | Tổng: **${Number(s.total_amount ?? 0).toLocaleString('vi-VN')} VND**`;
      if (!items.length) return `${header}\n\nKhông có đề xuất tài chính nào.`;
      const lines = items.slice(0, 8).map((p) =>
        `• ${p.is_urgent ? '🚨 ' : ''}**${p.title}** (${p.department || 'N/A'}) — ${Number(p.amount ?? 0).toLocaleString('vi-VN')} VND [${p.status}]`
      );
      return `${header}\n\n${lines.join('\n')}`;
    }

    if (action.name === 'company_logistics') {
      const payload = data.data || data;
      const s = payload.summary || {};
      const items = payload.items || [];
      const header = `🚚 **Logistics & Nhập hàng** — PO: **${s.total_purchase_orders ?? 0}** | Tổng giá trị: **${Number(s.total_amount ?? 0).toLocaleString('vi-VN')} VND** | Vùng giao hàng: ${s.shipping_zones_count ?? 0}`;
      if (!items.length) return `${header}\n\nKhông có đơn nhập hàng (PO) nào.`;
      const lines = items.slice(0, 8).map((po) =>
        `• \`${po.po_number}\` NCC: **${po.supplier_name}** — ${Number(po.total_amount ?? 0).toLocaleString('vi-VN')} VND [${po.status}] (Dự kiến: ${po.expected_delivery_date || 'N/A'})`
      );
      return `${header}\n\n${lines.join('\n')}`;
    }

    if (action.name === 'company_operations') {
      const payload = data.data || data;
      const s = payload.summary || {};
      const incidents = payload.incidents || [];
      const reviews = payload.reviews || [];
      const parts = [
        `🛠️ **Vận hành & CSKH** — Sự cố: **${s.total_incidents ?? 0}** (Đang mở: ${s.open_incidents ?? 0}) | Đánh giá KH: **${s.total_reviews ?? 0}** (TB: ⭐ ${s.avg_rating ?? 0}/5 | Tiêu cực: ${s.negative_reviews ?? 0})`,
      ];
      if (incidents.length) {
        parts.push('**Sự cố gần nhất:**\n' + incidents.slice(0, 5).map((i) =>
          `• #${i.id} [${i.status}] (${i.type}) — ${String(i.description || '').slice(0, 90)}`
        ).join('\n'));
      }
      if (reviews.length) {
        parts.push('**Đánh giá khách hàng:**\n' + reviews.slice(0, 5).map((r) =>
          `• ⭐${r.rating}/5 (${r.sentiment}) **${r.customer_name}**: ${String(r.content || '').slice(0, 90)}`
        ).join('\n'));
      }
      return parts.join('\n\n');
    }

    if (action.name === 'agent_status') {
      const agents = data.agents || [];
      if (!agents.length) return '🤖 Không tìm thấy agent nào trong OpenClaw.';
      const lines = agents.map((a) =>
        `• \`${a.agentId}\` (${a.department}) — Trạng thái: **${a.lifecycleStatus}** (v${a.stateVersion}) | Hoạt động: ${a.activityStatus} | Workflows: ${a.workflowCount ?? 0}`
      );
      return `🤖 **Trạng thái 5 Agent OpenClaw (${agents.length})**\n\n${lines.join('\n')}`;
    }

    if (action.name === 'agent_analysis_request') {
      return '📊 **Đã gửi yêu cầu phân tích chiến lược cho hệ thống.**';
    }

    if (data.pendingConfirmation && data.actionId) {
      return `⚠️ **Yêu cầu xác nhận lệnh ghi từ CEO**\n• Hành động: ${data.summary}\n• Mã xác nhận: \`${data.actionId}\` (hiệu lực 120 giây, dùng 1 lần)\n\nNhắn **tin nhắn mới**: \`đần xác nhận ${data.actionId}\` để thực thi, hoặc \`đần hủy ${data.actionId}\` để hủy.`;
    }

    const schedule = data.schedule;
    switch (data.operation) {
      case 'create':
        return localization.t('tools.schedule_manage.created', {
          id: schedule?.id,
          title: schedule?.title,
          remindAt: schedule?.remindAt
        });
      case 'update':
        return data.status === 'not_found'
          ? localization.t('tools.schedule_manage.not_found')
          : localization.t('tools.schedule_manage.updated', { id: schedule?.id || data.scheduleId });
      case 'delete':
        return data.deleted
          ? localization.t('tools.schedule_manage.deleted', { id: data.scheduleId })
          : localization.t('tools.schedule_manage.not_found_with_id', { id: data.scheduleId });
      case 'list': {
        const schedules = data.schedules || [];
        if (!schedules.length) {
          return localization.t('tools.schedule_manage.empty');
        }
        return localization.t('tools.schedule_manage.list_header', { count: schedules.length }) + '\n' + schedules
          .map((item) => `#${item.id} — ${item.title} — ${item.remind_at}`)
          .join('\n');
      }
      default:
        return null;
    }
  }

  /**
   * Ask the provider for a capability, not a natural-language command.
   * This keeps routing semantic while allowing the provider adapter to
   * restrict the first tool call to the correct domain.
   */
  async #routeCapability(messages) {
    const prompt = [...messages].reverse().find((message) => message.role === 'user')?.content;
    if (!prompt) return null;

    try {
      const route = await this.#provider.chat(
        [{ role: 'user', content: prompt }],
        this.#routingPrompt,
        { responseFormat: AiResponseFormat.JSON_OBJECT },
      );
      const raw = String(route?.text ?? route ?? '').replace(/```json?|```/gi, '').trim();
      const capability = JSON.parse(raw).capability;
      const cfg = this.#capabilityMap[capability];
      return cfg !== undefined ? cfg.tools : null;
    } catch (error) {
      console.warn('[AgentLoop] capability routing unavailable; using provider auto-routing:', error.message);
      return null;
    }
  }

  /**
   * Load capability routing prompt from SkillService or fall back to default.
   * @param {import('@services/agent/skills/SkillService')|null} skillService
   * @returns {string}
   */
  static #loadRoutingPrompt(skillService) {
    try {
      const skill = skillService?.getSkill('capability-router');
      if (skill?.content) {
        console.log('[AgentLoop] capability-router prompt loaded from skill');
        return skill.content;
      }
    } catch (_) { /* non-blocking */ }
    return DEFAULT_ROUTING_PROMPT;
  }

  /**
   * Load capability→tool map from skill directory or fall back to default.
   * @param {import('@services/agent/skills/SkillService')|null} skillService
   * @returns {Record<string, {tools: string[]|null, mutating: boolean}>}
   */
  static #loadCapabilityMap(skillService) {
    try {
      const skill = skillService?.getSkill('capability-router');
      if (skill?.filePath) {
        const capFile = path.join(path.dirname(skill.filePath), 'capabilities.json');
        if (fs.existsSync(capFile)) {
          const map = JSON.parse(fs.readFileSync(capFile, 'utf8'));
          console.log('[AgentLoop] capabilities.json loaded from skill');
          return map;
        }
      }
    } catch (_) { /* non-blocking */ }
    return DEFAULT_CAPABILITIES;
  }

  /**
   * Returns the list of tool names considered side-effecting/mutating.
   * Derived dynamically from the capability map — no hardcoded list.
   * @returns {string[]}
   */
  #getMutatingTools() {
    return Object.values(this.#capabilityMap)
      .filter((cfg) => cfg.mutating && Array.isArray(cfg.tools))
      .flatMap((cfg) => cfg.tools);
  }

  /**
   * Dispatch a tool call to the correct OpenClawService method.
   * @param {string} name
   * @param {object} args
   * @returns {Promise<any>}
   */
  async #executeTool(name, args) {
    switch (name) {
      case 'web_search':
        try {
          return await this.#openClaw.search(args.query, args.num);
        } catch (clawErr) {
          console.warn(`[AgentLoop] OpenClaw web_search failed (${clawErr.message}), using web fallback...`);
          return await this.#fallbackWebSearch(args.query);
        }
      case 'web_crawl':
        try {
          return await this.#openClaw.crawl(args.url, args.selector);
        } catch (clawErr) {
          return JSON.stringify({ ok: false, error: clawErr.message });
        }
      case 'http_fetch':
        return this.#openClaw.fetch(args.url, args.method, args.headers, args.body);
      case 'browser_automate':
        return this.#openClaw.automate(args.url, args.steps);
      case 'save_memory': {
        if (!this.#insightRepo || !this.#context)
          return JSON.stringify({ ok: false, reason: 'memory unavailable' });
        await this.#insightRepo.upsert(
          this.#context.userId, this.#context.platform, this.#context.channelId,
          args.key, args.value, args.source || undefined
        );
        return JSON.stringify({ ok: true, message: localization.t('tools.save_memory.saved', { key: args.key }) });
      }
      case 'recall_memory': {
        if (!this.#insightRepo || !this.#context) return JSON.stringify([]);
        const mems = await this.#insightRepo.findByUser(this.#context.userId, this.#context.platform);
        return JSON.stringify(mems);
      }
      case 'delete_memory': {
        if (!this.#insightRepo || !this.#context) {
          return JSON.stringify({ ok: false, reason: 'memory unavailable' });
        }
        await this.#insightRepo.remove(this.#context.userId, this.#context.platform, args.key);
        return JSON.stringify({ ok: true, deletedKey: args.key });
      }
      case 'company_dashboard_metrics':
      case 'company_products':
      case 'company_inventory':
      case 'company_orders':
      case 'company_hrm':
      case 'company_finance':
      case 'company_logistics':
      case 'company_operations': {
        if (!this.#context?.authorizedOperator) {
          return JSON.stringify({
            ok: false,
            code: 'permission_denied',
            message: 'Company operational data is restricted to authorized CEO operators.',
          });
        }
        const resource = name === 'company_dashboard_metrics' ? 'metrics' : name.replace(/^company_/, '');
        return this.#openClaw.getCompanyResource(resource, args);
      }
      case 'agent_status': {
        if (!this.#context?.authorizedOperator) {
          return JSON.stringify({
            ok: false,
            code: 'permission_denied',
            message: 'Agent control is restricted to authorized CEO operators.',
          });
        }
        const res = await this.#openClaw.getDashboardAgents();
        const agents = Array.isArray(res?.agents) ? res.agents : [];
        const filtered = args?.agentId ? agents.filter((a) => a.agentId === args.agentId) : agents;
        return { ok: true, count: filtered.length, agents: filtered };
      }
      case 'agent_analysis_request': {
        if (!this.#context?.authorizedOperator) {
          return JSON.stringify({
            ok: false,
            code: 'permission_denied',
            message: 'Agent control is restricted to authorized CEO operators.',
          });
        }
        const idempotencyKey = `dan-chat:${this.#context.messageId || crypto.randomUUID()}`;
        return this.#openClaw.executeCeoCommand('analysis.request', {
          actorId: String(this.#context.userId),
          idempotencyKey,
          payload: {
            question: String(args.question || '').trim(),
            ...(args.scope ? { scope: String(args.scope).trim() } : {}),
          },
        });
      }
      case 'agent_lifecycle_control':
      case 'agent_task_assign':
      case 'agent_goal_create':
      case 'agent_workflow_control': {
        if (!this.#context?.authorizedOperator) {
          return JSON.stringify({
            ok: false,
            code: 'permission_denied',
            message: 'Mutating agent commands are restricted to authorized CEO operators.',
          });
        }
        const summary = this.#summarizePendingAction(name, args);
        const { actionId, expiresAt } = this.#confirmationService.createPending({
          userId: this.#context.userId,
          channelId: this.#context.channelId,
          triggerMessageId: this.#context.messageId || null,
          toolName: name,
          args,
          summary,
        });
        return {
          ok: true,
          pendingConfirmation: true,
          actionId,
          expiresAt,
          summary,
        };
      }
      case 'schedule_manage':
        if (!this.#scheduler) {
          return JSON.stringify({ ok: false, code: 'scheduler_unavailable' });
        }
        if (!this.#context) {
          return JSON.stringify({ ok: false, code: 'schedule_context_missing' });
        }
        console.log(`[OpenClaw] ${JSON.stringify({ event: 'schedule_dispatch', source: 'openclaw', operation: args.operation, scheduleId: args.scheduleId, userId: this.#context.userId })}`);
        return this.#scheduler.manage({
          ...args,
          source: 'openclaw',
          userId: this.#context.userId,
          username: this.#context.username,
          channelId: this.#context.channelId,
          platform: this.#context.platform,
        });
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  async #fallbackWebSearch(query) {
    try {
      const clean = String(query || '').trim();
      const searchUrl = process.env.DUCKDUCKGO_SEARCH_API_URL;
      if (!searchUrl) {
        throw new Error('[AgentLoop] DUCKDUCKGO_SEARCH_API_URL is required in environment');
      }
      const url = `${searchUrl.replace(/\/$/, '')}/?q=${encodeURIComponent(clean)}&format=json&no_html=1`;
      const res = await fetch(url, { signal: AbortSignal.timeout(WebFallback.FETCH_TIMEOUT_MS) });
      if (res.ok) {
        const data = await res.json();
        const results = [];
        if (data.AbstractText) {
          results.push({ title: data.Heading || clean, snippet: data.AbstractText, link: data.AbstractURL || '' });
        }
        for (const topic of data.RelatedTopics || []) {
          if (topic.Text) {
            results.push({ title: topic.Text.slice(0, 50), snippet: topic.Text, link: topic.FirstURL || '' });
          }
        }
        if (results.length) {
          return { results };
        }
      }
    } catch (_) {}
    return { results: [], message: localization.t('tools.web_search.no_results', { query }) };
  }

  #summarizePendingAction(toolName, args = {}) {
    switch (toolName) {
      case 'agent_lifecycle_control':
        return `Đổi trạng thái agent \`${args.agentId}\` sang **${args.toState}** (Lý do: ${args.reason})`;
      case 'agent_task_assign':
        return `Giao việc "${args.title}" cho agent \`${args.targetAgentId}\` (Ưu tiên: ${args.priority ?? 50})`;
      case 'agent_goal_create':
        return `Tạo mục tiêu "${args.title}" cho agent \`${args.agentId}\` (${args.horizon}, KPI: ${args.metric}=${args.targetValue})`;
      case 'agent_workflow_control':
        return `${args.action === 'pause' ? 'Tạm dừng' : 'Tiếp tục'} workflow \`${args.workflowId}\` (Lý do: ${args.reason})`;
      default:
        return `${toolName}(${JSON.stringify(args)})`;
    }
  }

  async #handleConfirmationCommand(latestPrompt) {
    const trimmed = String(latestPrompt || '').trim();
    const cancelMatch = CANCEL_COMMAND_REGEX.exec(trimmed);
    if (cancelMatch) {
      if (!this.#context?.authorizedOperator) {
        return '❌ Chỉ CEO mới có quyền hủy lệnh điều khiển agent.';
      }
      const res = this.#confirmationService.cancel({
        actionId: cancelMatch[1],
        userId: this.#context.userId,
        channelId: this.#context.channelId,
      });
      return res.ok
        ? `🛑 Đã hủy lệnh chờ xác nhận \`${cancelMatch[1].toUpperCase()}\`.`
        : `❌ Không thể hủy \`${cancelMatch[1].toUpperCase()}\` (${res.code}).`;
    }

    const confirmMatch = CONFIRM_COMMAND_REGEX.exec(trimmed);
    if (!confirmMatch) return null;

    if (!this.#context?.authorizedOperator) {
      return '❌ Chỉ CEO mới có quyền xác nhận lệnh điều khiển agent.';
    }

    const check = this.#confirmationService.consume({
      actionId: confirmMatch[1],
      userId: this.#context.userId,
      channelId: this.#context.channelId,
      messageId: this.#context.messageId || null,
    });
    if (!check.ok) {
      return `❌ Xác nhận thất bại cho \`${confirmMatch[1].toUpperCase()}\`: \`${check.code}\`.`;
    }

    const { entry } = check;
    const tStep = Date.now();
    try {
      const result = await this.#executeConfirmedAgentAction(entry);
      await this.#safeRecordStep({
        toolName: `${entry.toolName}:confirmed`,
        toolInput: entry.args,
        toolOutput: PiiRedactor.redactObject(result),
        durationMs: Date.now() - tStep,
      });
      return result.replyText;
    } catch (err) {
      await this.#safeRecordStep({
        toolName: `${entry.toolName}:confirmed_error`,
        toolInput: entry.args,
        toolOutput: { ok: false, error: err.message },
        durationMs: Date.now() - tStep,
      });
      return `❌ Thực thi lệnh \`${entry.toolName}\` thất bại: ${err.message}`;
    }
  }

  async #executeConfirmedAgentAction(entry) {
    const { toolName, args, actionId } = entry;
    const actorId = String(this.#context.userId);
    const idempotencyKey = `dan-confirm:${actionId}`;

    if (toolName === 'agent_lifecycle_control') {
      const agentsRes = await this.#openClaw.getDashboardAgents();
      const target = (agentsRes?.agents || []).find((a) => a.agentId === args.agentId);
      if (!target) {
        return { ok: false, replyText: `❌ Không tìm thấy agent \`${args.agentId}\` trên OpenClaw.` };
      }
      if (String(target.lifecycleStatus || '').toUpperCase() === String(args.toState || '').toUpperCase()) {
        return {
          ok: true,
          alreadyInState: true,
          data: target,
          replyText: `✅ Agent \`${args.agentId}\` hiện đã ở trạng thái **${args.toState}**.`,
        };
      }
      const res = await this.#openClaw.controlDashboardAgent(args.agentId, {
        toState: args.toState,
        expectedVersion: target.stateVersion,
        actorId,
        reason: args.reason,
      });
      return {
        ok: true,
        data: res,
        replyText: `✅ Đã chuyển agent \`${args.agentId}\` sang trạng thái **${args.toState}**.`,
      };
    }

    if (toolName === 'agent_task_assign') {
      const res = await this.#openClaw.executeCeoCommand('agent.task.assign', {
        actorId,
        idempotencyKey,
        payload: {
          targetAgentId: args.targetAgentId,
          title: args.title,
          instructions: args.instructions,
          ...(args.priority !== undefined ? { priority: Number(args.priority) } : {}),
        },
      });
      return {
        ok: true,
        data: res,
        replyText: `✅ Đã giao việc **"${args.title}"** cho \`${args.targetAgentId}\`.`,
      };
    }

    if (toolName === 'agent_goal_create') {
      const horizonMap = {
        daily: 'week',
        weekly: 'week',
        week: 'week',
        monthly: 'month',
        month: 'month',
        quarterly: 'quarter',
        quarter: 'quarter',
        yearly: 'year',
        year: 'year',
      };
      const normalizedHorizon = horizonMap[String(args.horizon || '').toLowerCase()] || 'month';
      const nowIso = new Date().toISOString();
      const deadlineIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
      const res = await this.#openClaw.executeCeoCommand('goal.create', {
        actorId,
        idempotencyKey,
        payload: {
          horizon: normalizedHorizon,
          title: args.title,
          ownerType: 'agent',
          ownerId: args.agentId,
          target: { metric: args.metric, value: args.targetValue },
          startsAt: nowIso,
          deadlineAt: deadlineIso,
        },
      });
      return {
        ok: true,
        data: res,
        replyText: `✅ Đã tạo mục tiêu **"${args.title}"** cho \`${args.agentId}\`.`,
      };
    }

    if (toolName === 'agent_workflow_control') {
      const detail = await this.#openClaw.getDashboardWorkflowDetail(args.workflowId);
      const expectedVersion = detail?.workflow?.state_version || detail?.state_version || 1;
      const commandName = args.action === 'pause' ? 'workflow.pause' : 'workflow.resume';
      const res = await this.#openClaw.executeCeoCommand(commandName, {
        actorId,
        idempotencyKey,
        payload: {
          workflowId: args.workflowId,
          expectedVersion,
          reason: args.reason,
        },
      });
      return {
        ok: true,
        data: res,
        replyText: `✅ Đã ${args.action === 'pause' ? 'tạm dừng' : 'tiếp tục'} quy trình theo yêu cầu.`,
      };
    }

    return { ok: false, replyText: `❌ Không hỗ trợ thực thi công cụ \`${toolName}\`.` };
  }

  async #safeCreateRun(prompt) {
    if (!this.#stateRepo || !this.#runId) return;
    try {
      await this.#stateRepo.createRun({
        id: this.#runId,
        userId: String(this.#context?.userId || 'unknown'),
        platform: String(this.#context?.platform || 'unknown'),
        channelId: this.#context?.channelId ? String(this.#context.channelId) : null,
        prompt: PiiRedactor.redactText(String(prompt || '').slice(0, 2000)),
      });
    } catch (_) { /* non-blocking trace */ }
  }

  async #safeRecordStep({ toolName, toolInput, toolOutput, durationMs }) {
    if (!this.#stateRepo || !this.#runId) return;
    try {
      this.#stepCounter += 1;
      await this.#stateRepo.recordStep(this.#runId, {
        stepIndex: this.#stepCounter,
        toolName,
        toolInput,
        toolOutput,
        durationMs,
      });
    } catch (_) { /* non-blocking trace */ }
  }

  async #safeCompleteRun(status, finalAnswer, totalTokensIn, totalTokensOut) {
    if (!this.#stateRepo || !this.#runId) return;
    try {
      await this.#stateRepo.completeRun(this.#runId, {
        status,
        finalAnswer: finalAnswer ? PiiRedactor.redactText(String(finalAnswer).slice(0, 4000)) : null,
        totalSteps: this.#stepCounter,
        totalTokensIn: totalTokensIn || 0,
        totalTokensOut: totalTokensOut || 0,
      });
    } catch (_) { /* non-blocking trace */ }
  }
}

module.exports = AgentLoop;
