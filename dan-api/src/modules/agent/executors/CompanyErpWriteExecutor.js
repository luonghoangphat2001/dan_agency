'use strict';

const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');
const {
  ERP_WRITE_TOOL_RESOURCE,
  ErpMutationAction,
  canAccessErpResource,
} = require('@modules/agent/enums/erp-scope.enum');

const SUPPORTED_TOOLS = Object.freeze([
  AiToolName.COMPANY_PRODUCT_MANAGE,
  AiToolName.COMPANY_CATEGORY_MANAGE,
  AiToolName.COMPANY_CUSTOMER_MANAGE,
  AiToolName.COMPANY_ORDER_MANAGE,
]);

const VALID_ACTIONS = Object.freeze(Object.values(ErpMutationAction));

/**
 * Cohesive domain executor for mutating ERP core resources (products, categories,
 * customers, orders). Enforces CEO / scoped-agent RBAC and stages all create,
 * update, and delete operations through 2-step confirmation (ACT-XXXXXX).
 */
class CompanyErpWriteExecutor extends ActionExecutor {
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

  #deny(message = 'You do not have permission to modify this company resource.') {
    return JSON.stringify({
      ok: false,
      code: 'permission_denied',
      message,
    });
  }

  #invalid(message) {
    return JSON.stringify({
      ok: false,
      code: 'invalid_arguments',
      message,
    });
  }

  async execute(toolName, args = {}, context = null) {
    const resource = ERP_WRITE_TOOL_RESOURCE[toolName];
    if (!resource) {
      throw new Error(`Unsupported ERP write tool: ${toolName}`);
    }

    if (!canAccessErpResource(context, resource)) {
      return this.#deny(`You do not have permission to modify '${resource}'.`);
    }

    const action = String(args.action || '').trim().toLowerCase();
    if (!VALID_ACTIONS.includes(action)) {
      return this.#invalid(`Invalid action '${args.action}'. Expected one of: create, update, delete.`);
    }

    const normalized = this.#normalizeArgs(toolName, action, args);
    if (normalized.error) {
      return this.#invalid(normalized.error);
    }

    const summary = this.#confirmationHandler.summarizePendingAction(toolName, normalized.args);
    const { actionId, expiresAt } = this.#confirmationService.createPending({
      userId: context.userId,
      channelId: context.channelId,
      triggerMessageId: context.messageId || null,
      toolName,
      args: normalized.args,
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

  format() {
    return null;
  }

  #normalizeArgs(toolName, action, raw = {}) {
    const id = raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== ''
      ? String(raw.id).trim()
      : null;

    if ((action === ErpMutationAction.UPDATE || action === ErpMutationAction.DELETE) && !id) {
      return { error: `Field 'id' (ID, SKU, slug, email, or order number) is required for '${action}'.` };
    }

    const payload = this.#extractPayload(toolName, action, raw);

    if (action === ErpMutationAction.CREATE) {
      if (toolName === AiToolName.COMPANY_PRODUCT_MANAGE) {
        if (!payload.name || payload.price === undefined) {
          return { error: "Creating a product requires both 'name' and 'price'." };
        }
      } else if (toolName === AiToolName.COMPANY_CATEGORY_MANAGE) {
        if (!payload.name) {
          return { error: "Creating a category requires 'name'." };
        }
      } else if (toolName === AiToolName.COMPANY_CUSTOMER_MANAGE) {
        if (!payload.name || !payload.email) {
          return { error: "Creating a customer requires both 'name' and 'email'." };
        }
      } else if (toolName === AiToolName.COMPANY_ORDER_MANAGE) {
        if (!Array.isArray(payload.items) || payload.items.length === 0) {
          return { error: "Creating an order requires at least one item in 'items' (product_id/sku and qty)." };
        }
      }
    }

    return {
      args: {
        action,
        ...(id ? { id } : {}),
        payload,
      },
    };
  }

  #extractPayload(toolName, action, raw) {
    if (action === ErpMutationAction.DELETE) {
      return raw.reason ? { reason: String(raw.reason).trim() } : {};
    }

    const source = raw.payload && typeof raw.payload === 'object' ? { ...raw, ...raw.payload } : { ...raw };
    delete source.action;
    delete source.id;
    delete source.payload;

    const clean = {};
    for (const [k, v] of Object.entries(source)) {
      if (v !== undefined && v !== null && v !== '') {
        clean[k] = v;
      }
    }

    if (toolName === AiToolName.COMPANY_ORDER_MANAGE && Array.isArray(clean.items)) {
      clean.items = clean.items.map((item) => ({
        ...(item.product_id !== undefined ? { product_id: Number(item.product_id) } : {}),
        ...(item.sku ? { sku: String(item.sku).trim() } : {}),
        qty: Math.max(1, Number(item.qty || 1)),
        ...(item.unit_price !== undefined ? { unit_price: Number(item.unit_price) } : {}),
      }));
    }

    return clean;
  }
}

module.exports = CompanyErpWriteExecutor;
