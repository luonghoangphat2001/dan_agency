'use strict';

const AgentId = require('@modules/agent/enums/agent-id.enum');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');
const { canAccessErpResource } = require('@modules/agent/enums/erp-scope.enum');

const SUPPORTED_TOOLS = Object.freeze([AiToolName.LOGISTICS_REORDER]);

/**
 * Stages a reorder request for dan_logistics. Nothing is sent to OpenClaw until the user
 * confirms it in a new message (see ConfirmationCommandHandler).
 */
class LogisticsReorderExecutor extends ActionExecutor {
  /** @type {import('@modules/ai/services/PendingConfirmationService')} */
  #confirmationService;
  /** @type {import('@modules/agent/core/ConfirmationCommandHandler')} */
  #confirmationHandler;

  constructor({ confirmationService, confirmationHandler }) {
    super();
    this.#confirmationService = confirmationService;
    this.#confirmationHandler = confirmationHandler;
  }

  getSupportedActions() {
    return SUPPORTED_TOOLS;
  }

  async execute(toolName, args = {}, context = null) {
    if (!canAccessErpResource(context, 'logistics')) {
      return LogisticsReorderExecutor.#refuse('permission_denied', `You do not have permission to use '${AgentId.LOGISTICS}'.`);
    }

    const productIds = (Array.isArray(args?.productIds) ? args.productIds : [])
      .map((id) => String(id).trim())
      .filter(Boolean);
    const supplierName = String(args?.supplierName || '').trim();
    const expectedDeliveryDate = String(args?.expectedDeliveryDate || '').trim();

    if (!productIds.length || productIds.some((id) => !/^[1-9]\d*$/.test(id))) {
      return LogisticsReorderExecutor.#refuse('invalid_arguments', "'productIds' must list numeric product IDs. Ask the user for them.");
    }
    if (!supplierName) {
      return LogisticsReorderExecutor.#refuse('invalid_arguments', "'supplierName' is required. Ask the user for it.");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expectedDeliveryDate)) {
      return LogisticsReorderExecutor.#refuse('invalid_arguments', "'expectedDeliveryDate' is required in YYYY-MM-DD format. Ask the user for it.");
    }

    const normalized = { productIds: [...new Set(productIds)], supplierName, expectedDeliveryDate };
    const summary = this.#confirmationHandler.summarizePendingAction(toolName, normalized);
    const { actionId, expiresAt } = this.#confirmationService.createPending({
      userId: context.userId,
      channelId: context.channelId,
      triggerMessageId: context.messageId || null,
      toolName,
      args: normalized,
      summary,
    });
    return { ok: true, pendingConfirmation: true, actionId, expiresAt, summary };
  }

  format() {
    return null;
  }

  static #refuse(code, message) {
    return JSON.stringify({ ok: false, code, message });
  }
}

module.exports = LogisticsReorderExecutor;
