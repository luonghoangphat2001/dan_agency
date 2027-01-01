'use strict';

const fs = require('fs');
const path = require('path');
const AiResponseFormat = require('@modules/ai/enums/ai-response-format.enum');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const AgentId = require('@modules/agent/enums/agent-id.enum');
const ReviewPolicy = require('@modules/agent/agents/cskh/services/ReviewPolicy');

const DEFAULT_ROUTING_PROMPT =
  'Classify this request as JSON only. Choose exactly one capability: '
  + 'schedule_manage for reminders/calendar/meetings/events/tasks; '
  + 'company_erp for internal company Dashboard/business data/orders/revenue/products/SKU/inventory/stock/HRM/payroll/contracts/finance/proposals/logistics/purchase orders/CSKH/incidents/reviews; '
  + 'agent_control for checking status/pausing/resuming/assigning tasks/creating goals/controlling workflows of the 5 Dan agents (dan_rnd, dan_logistics, dan_cfo, dan_ops, dan_cskh); '
  + 'web_search for current public web research, search, weather, real-time facts, news, price, public information; '
  + 'memory for explicit save/recall requests; none for ordinary conversation. '
  + 'Schema: {"capability":"schedule_manage|company_erp|agent_control|web_search|memory|none"}.';

const DEFAULT_CAPABILITIES = Object.freeze({
  schedule_manage: { tools: [AiToolName.SCHEDULE_MANAGE], mutating: true },
  company_erp: {
    tools: [
      AiToolName.COMPANY_DASHBOARD_METRICS,
      AiToolName.COMPANY_PRODUCTS,
      AiToolName.COMPANY_CATEGORIES,
      AiToolName.COMPANY_CUSTOMERS,
      AiToolName.COMPANY_INVENTORY,
      AiToolName.COMPANY_ORDERS,
      AiToolName.COMPANY_HRM,
      AiToolName.COMPANY_FINANCE,
      AiToolName.COMPANY_LOGISTICS,
      AiToolName.COMPANY_OPERATIONS,
      AiToolName.COMPANY_PRODUCT_MANAGE,
      AiToolName.COMPANY_CATEGORY_MANAGE,
      AiToolName.COMPANY_CUSTOMER_MANAGE,
      AiToolName.COMPANY_ORDER_MANAGE,
      AiToolName.LOGISTICS_REORDER,
    ],
    mutating: true,
  },
  agent_control: {
    tools: [
      AiToolName.AGENT_STATUS,
      AiToolName.AGENT_LIFECYCLE_CONTROL,
      AiToolName.AGENT_TASK_ASSIGN,
      AiToolName.AGENT_GOAL_CREATE,
      AiToolName.AGENT_WORKFLOW_CONTROL,
      AiToolName.AGENT_ANALYSIS_REQUEST,
    ],
    mutating: true,
  },
  web_search: {
    tools: [AiToolName.WEB_SEARCH, AiToolName.WEB_CRAWL, AiToolName.HTTP_FETCH, AiToolName.BROWSER_AUTOMATE],
    mutating: false,
  },
  memory: {
    tools: [AiToolName.SAVE_MEMORY, AiToolName.RECALL_MEMORY, AiToolName.DELETE_MEMORY],
    mutating: false,
  },
  none: { tools: [], mutating: false },
});

const AGENT_CONTROL_INTENT_REGEX = /(?:^|[\s,.;:!?])(?:giao\s*việc|giao\s*viec|tạo\s*mục\s*tiêu|tao\s*muc\s*tieu|đặt\s*kpi|dat\s*kpi|tạm\s*dừng\s*(?:agent|workflow)|tam\s*dung\s*(?:agent|workflow)|kích\s*hoạt\s*lại\s*agent|kich\s*hoat\s*lai\s*agent|tiếp\s*tục\s*(?:agent|workflow)|tiep\s*tuc\s*(?:agent|workflow)|pause\s+(?:agent|workflow)|resume\s+(?:agent|workflow)|assign\s+task|create\s+goal)(?=$|[\s,.;:!?])/i;
const SCHEDULE_MANAGE_INTENT_REGEX = /(?:^|[\s,.;:!?])(?:đặt\s*lịch|dat\s*lich|tạo\s*lịch\s*nhắc|tao\s*lich\s*nhac|lịch\s*nhắc|lich\s*nhac|nhắc\s*(?:tao|mình|tôi|anh|em)|nhac\s*(?:tao|minh|toi)|xóa\s*lịch|xoa\s*lich|xem\s*lịch\s*nhắc|xem\s*lich\s*nhac|huỷ\s*lịch|huy\s*lich)(?=$|[\s,.;:!?])/i;
const ERP_WRITE_VERB_REGEX = /(?:^|[\s,.;:!?])(?:tạo|tao|thêm|them|sửa|sua|cập\s*nhật|cap\s*nhat|đổi|doi|xóa|xoá|xoa|hủy|huỷ|huy|create|add|update|edit|delete|remove)(?=$|[\s,.;:!?])/i;
const ERP_ORDER_ENTITY_REGEX = /(?:đơn\s*hàng|don\s*hang|\border\b)/i;
const ERP_CUSTOMER_ENTITY_REGEX = /(?:khách\s*hàng|khach\s*hang|\bcustomer\b)/i;
const ERP_CATEGORY_ENTITY_REGEX = /(?:danh\s*mục|danh\s*muc|\bcategory\b|\bcategories\b)/i;
const ERP_PRODUCT_ENTITY_REGEX = /(?:sản\s*phẩm|san\s*pham|\bproduct\b|\bsku\b)/i;
const OPS_READ_INTENT_REGEX = /(?:kiểm\s*tra|kiem\s*tra|xem|báo\s*cáo|bao\s*cao|liệt\s*kê|liet\s*ke|check|list|report)/i;
const OPS_TARGET_REGEX = /(?:sự\s*cố|su\s*co|incident|damaged|late\s*delivery|late_delivery|hàng\s*hỏng|hang\s*hong|giao\s*muộn|giao\s*muon)/i;
const EXPLICIT_WEB_SEARCH_REGEX = /(?:\b(?:search|research|look\s+up)\b.{0,80}\b(?:web|internet|online|google)\b|\b(?:web|internet|online)\s+search\b|tìm\s+(?:trên\s+)?(?:web|mạng|internet|google)|tim\s+(?:tren\s+)?(?:web|mang|internet|google))/i;

/**
 * Semantic capability router (Strategy).
 * Loads routing prompt and capability->tool mapping from SkillService with safe defaults.
 */
class CapabilityRouter {
  /** @type {string} */
  #routingPrompt;
  /** @type {Record<string, {tools: string[]|null, mutating: boolean}>} */
  #capabilityMap;

  /**
   * @param {import('@modules/agent/skills/SkillService')|null} [skillService]
   */
  constructor(skillService = null) {
    this.#routingPrompt = CapabilityRouter.#loadRoutingPrompt(skillService);
    this.#capabilityMap = CapabilityRouter.#loadCapabilityMap(skillService);
  }

  /**
   * Classify the latest user message into a restricted list of allowed tool names.
   * @param {import('@modules/ai/interfaces/AIProvider')} provider
   * @param {Array<{role: string, content?: string}>} messages
   * @param {string[]|null} [forcedTools=null]
   * @returns {Promise<string[]|null>}
   */
  async resolveAllowedTools(provider, messages, forcedTools = null, boundAgentId = null) {
    let routedTools = await this.#routeCapability(provider, messages, boundAgentId);
    if (boundAgentId === AgentId.OPS && Array.isArray(forcedTools)
      && forcedTools.includes(AiToolName.OPS_ORDER_ANALYZE)
      && Array.isArray(routedTools) && routedTools.includes(AiToolName.COMPANY_ORDERS)) {
      routedTools = [...routedTools, AiToolName.OPS_ORDER_ANALYZE];
    }
    if (!Array.isArray(forcedTools)) return routedTools;
    if (routedTools?.length === 1 && routedTools[0] === AiToolName.COMPANY_OPERATIONS) {
      return routedTools.filter((tool) => forcedTools.includes(tool));
    }
    if (!Array.isArray(routedTools) || routedTools.length === 0) return forcedTools;
    const intersection = routedTools.filter((tool) => forcedTools.includes(tool));
    return intersection.length > 0 ? intersection : forcedTools;
  }

  /**
   * Returns all tool names marked as mutating/single-shot in the capability map.
   * @returns {string[]}
   */
  getMutatingTools() {
    return Object.values(this.#capabilityMap)
      .filter((cfg) => cfg.mutating && Array.isArray(cfg.tools))
      .flatMap((cfg) => cfg.tools);
  }

  async #routeCapability(provider, messages, boundAgentId) {
    const prompt = [...messages].reverse().find((message) => message.role === 'user')?.content;
    if (!prompt) return null;

    // Deterministic pre-priority for explicit mutating intents so ERP keywords never hijack them
    if (AGENT_CONTROL_INTENT_REGEX.test(prompt) && this.#capabilityMap.agent_control) {
      return this.#capabilityMap.agent_control.tools;
    }
    if (SCHEDULE_MANAGE_INTENT_REGEX.test(prompt) && this.#capabilityMap.schedule_manage) {
      return this.#capabilityMap.schedule_manage.tools;
    }
    if (ReviewPolicy.reviewReadIntent(prompt)) {
      return [AiToolName.COMPANY_OPERATIONS];
    }

    // Deterministic fast-path for explicit ERP CRUD write intents (order > customer > category > product)
    if (ERP_WRITE_VERB_REGEX.test(prompt) && !EXPLICIT_WEB_SEARCH_REGEX.test(prompt)) {
      if (ERP_ORDER_ENTITY_REGEX.test(prompt)) {
        return [AiToolName.COMPANY_ORDER_MANAGE];
      }
      if (ERP_CUSTOMER_ENTITY_REGEX.test(prompt)) {
        return [AiToolName.COMPANY_CUSTOMER_MANAGE];
      }
      if (ERP_CATEGORY_ENTITY_REGEX.test(prompt)) {
        return [AiToolName.COMPANY_CATEGORY_MANAGE];
      }
      if (ERP_PRODUCT_ENTITY_REGEX.test(prompt)) {
        return [AiToolName.COMPANY_PRODUCT_MANAGE];
      }
    }

    try {
      if (
        boundAgentId === AgentId.OPS
        && OPS_READ_INTENT_REGEX.test(prompt)
        && OPS_TARGET_REGEX.test(prompt)
        && !EXPLICIT_WEB_SEARCH_REGEX.test(prompt)
        && this.#capabilityMap.company_erp
      ) {
        return this.#capabilityMap.company_erp.tools;
      }

      const route = await provider.chat(
        [{ role: 'user', content: prompt }],
        this.#routingPrompt,
        { responseFormat: AiResponseFormat.JSON_OBJECT }
      );
      const raw = String(route?.text ?? route ?? '').replace(/```json?|```/gi, '').trim();
      const capability = JSON.parse(raw).capability;
      const cfg = this.#capabilityMap[capability];
      return cfg !== undefined ? cfg.tools : null;
    } catch (error) {
      console.warn('[CapabilityRouter] capability routing unavailable; using provider auto-routing:', error.message);
      return null;
    }
  }

  static #loadRoutingPrompt(skillService) {
    try {
      const skill = skillService?.getSkill('capability-router');
      if (skill?.content) {
        console.log('[CapabilityRouter] capability-router prompt loaded from skill');
        return skill.content;
      }
    } catch (_) { /* non-blocking */ }
    return DEFAULT_ROUTING_PROMPT;
  }

  static #loadCapabilityMap(skillService) {
    try {
      const skill = skillService?.getSkill('capability-router');
      if (skill?.filePath) {
        const capFile = path.join(path.dirname(skill.filePath), 'capabilities.json');
        if (fs.existsSync(capFile)) {
          const map = JSON.parse(fs.readFileSync(capFile, 'utf8'));
          console.log('[CapabilityRouter] capabilities.json loaded from skill');
          return map;
        }
      }
    } catch (_) { /* non-blocking */ }
    return DEFAULT_CAPABILITIES;
  }
}

module.exports = CapabilityRouter;
