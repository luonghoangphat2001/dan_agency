'use strict';

const crypto = require('crypto');
const localization = require('@lang');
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

const RESOURCE_ADMIN_PATH = Object.freeze({
  products: 'products',
  categories: 'product-categories',
  customers: 'customers',
  orders: 'orders',
});

const VIETNAMESE_HINT_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]|\b(?:tạo|sửa|xóa|danh\s*mục|sản\s*phẩm|khách\s*hàng|đơn\s*hàng|đần)\b/i;

/**
 * Cohesive domain executor for mutating ERP core resources (products, categories,
 * customers, orders). Enforces CEO / scoped-agent RBAC, executes mutations directly
 * in 1 step via OpenClaw, and formats localized (vi/en) replies with admin links.
 */
class CompanyErpWriteExecutor extends ActionExecutor {
  /** @type {import('@modules/openclaw/services/OpenClawService')} */
  #openClaw;

  constructor({ openClawService }) {
    super();
    this.#openClaw = openClawService;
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

  static #detectLocale(prompt) {
    if (!prompt || typeof prompt !== 'string') return 'vi';
    return VIETNAMESE_HINT_REGEX.test(prompt) ? 'vi' : 'en';
  }

  static #buildResourceLink(resource, item) {
    const base = String(process.env.ECOMMERCE_API_URL || 'https://ecm.playerhub.io.vn').replace(/\/+$/, '');
    const segment = RESOURCE_ADMIN_PATH[resource] || resource;
    const id = item?.id;
    return id ? `${base}/admin/${segment}/${id}` : `${base}/admin/${segment}`;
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

    const idempotencyKey = `dan-erp:${context?.messageId || crypto.randomUUID()}`;
    const res = await this.#openClaw.mutateCompanyResource(resource, action, {
      id: normalized.args.id || null,
      payload: normalized.args.payload || {},
      idempotencyKey,
    });

    return {
      ok: true,
      resource,
      action,
      locale: CompanyErpWriteExecutor.#detectLocale(context?.latestPrompt),
      targetId: normalized.args.id || null,
      data: res?.data || res || {},
    };
  }

  format(toolName, result) {
    if (!result || result.ok === false) return null;
    const resource = result.resource || ERP_WRITE_TOOL_RESOURCE[toolName];
    const locale = result.locale || 'vi';
    const actLabel = localization.t(`tools.erp_mutation.actions.${result.action}`, {}, locale);
    const resLabel = localization.t(`tools.erp_mutation.resources.${resource}`, {}, locale);
    const item = result.data || {};

    // Never expose raw slug in user-facing output; use number/sku/email or link instead
    const refVal = item.number || item.sku || item.email || '';
    const ref = refVal ? ` (\`${refVal}\`)` : '';
    const name = item.name ? ` **${item.name}**` : '';
    const total = resource === 'orders' && item.total !== undefined
      ? localization.t('tools.erp_mutation.order_total', {
        amount: Number(item.total).toLocaleString(locale === 'en' ? 'en-US' : 'vi-VN'),
        currency: item.currency || 'VND',
      }, locale)
      : '';
    const link = result.action !== ErpMutationAction.DELETE
      ? localization.t('tools.erp_mutation.link', {
        url: CompanyErpWriteExecutor.#buildResourceLink(resource, item),
      }, locale)
      : '';

    return localization.t('tools.erp_mutation.success', {
      action: actLabel,
      resource: resLabel,
      name,
      ref,
      total,
      link,
    }, locale);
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
        ...(item.name || item.product_name ? { name: String(item.name || item.product_name).trim() } : {}),
        qty: Math.max(1, Number(item.qty || 1)),
        ...(item.unit_price !== undefined ? { unit_price: Number(item.unit_price) } : {}),
      }));
    }

    return clean;
  }
}

module.exports = CompanyErpWriteExecutor;
