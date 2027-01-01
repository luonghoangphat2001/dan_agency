'use strict';

const localization = require('@lang');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');
const { canAccessErpResource } = require('@modules/agent/enums/erp-scope.enum');
const ReviewPolicy = require('@modules/agent/agents/cskh/services/ReviewPolicy');
const { CskhLookupStatus, CskhReviewSentiment } = require('@modules/agent/agents/cskh/enums/cskh-review-policy.enum');

const SUPPORTED_TOOLS = Object.freeze([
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
]);

/**
 * Cohesive domain executor for internal company ERP tools (`company_*`).
 * Owns both CEO-gated / scoped-agent execution via OpenClaw and Vietnamese reply formatting.
 */
class CompanyErpExecutor extends ActionExecutor {
  /** @type {import('@modules/openclaw/services/OpenClawService')} */
  #openClaw;

  constructor(openClawService) {
    super();
    this.#openClaw = openClawService;
  }

  getSupportedActions() {
    return SUPPORTED_TOOLS;
  }

  async execute(toolName, args, context) {
    const resource = toolName === AiToolName.COMPANY_DASHBOARD_METRICS
      ? 'metrics'
      : toolName.replace(/^company_/, '');
    if (!canAccessErpResource(context, resource)) {
      return JSON.stringify({
        ok: false,
        code: 'permission_denied',
        message: 'Company operational data is restricted to authorized CEO or agent coordinators.',
      });
    }
    if (resource !== 'operations') return this.#openClaw.getCompanyResource(resource, args);

    const exactId = ReviewPolicy.feedbackId(context?.latestPrompt)
      || (/^\d+$/.test(String(args?.feedbackId ?? '')) ? String(args.feedbackId) : null);
    const query = exactId ? { section: 'reviews' } : { ...args };
    if (!exactId && ReviewPolicy.reviewReadIntent(context?.latestPrompt)) {
      query.section = 'reviews';
      if (ReviewPolicy.isReviewSummaryIntent(context.latestPrompt)) {
        delete query.sentiment;
      } else if (ReviewPolicy.isNegativeReviewIntent(context.latestPrompt)) {
        query.sentiment = CskhReviewSentiment.NEGATIVE;
      }
    }
    delete query.feedbackId;
    const response = await this.#openClaw.getCompanyResource(resource, query);
    if (response?.ok === false || !response) return response;
    return ReviewPolicy.sanitizeOperations(response, { ...query, feedbackId: exactId });
  }

  format(toolName, data) {
    switch (toolName) {
      case AiToolName.COMPANY_DASHBOARD_METRICS:
        return this.#formatMetrics(data.data || data);
      case AiToolName.COMPANY_PRODUCTS:
        return this.#formatProducts(data.data?.data || data.data?.items || []);
      case AiToolName.COMPANY_CATEGORIES:
        return this.#formatCategories(data.data || data);
      case AiToolName.COMPANY_CUSTOMERS:
        return this.#formatCustomers(data.data || data);
      case AiToolName.COMPANY_INVENTORY:
        return this.#formatInventory(data.data || data);
      case AiToolName.COMPANY_ORDERS:
        return this.#formatOrders(data.data || data);
      case AiToolName.COMPANY_HRM:
        return this.#formatHrm(data.data || data);
      case AiToolName.COMPANY_FINANCE:
        return this.#formatFinance(data.data || data);
      case AiToolName.COMPANY_LOGISTICS:
        return this.#formatLogistics(data.data || data);
      case AiToolName.COMPANY_OPERATIONS:
        return this.#formatOperations(data.data || data);
      default:
        return null;
    }
  }

  #formatMetrics(metrics) {
    return localization.t('tools.company_dashboard_metrics.summary', {
      period: metrics.period || 'today',
      orderCount: metrics.orders ?? metrics.order_count ?? 0,
      revenue: Number(metrics.revenue ?? metrics.total_revenue ?? 0).toLocaleString('vi-VN'),
      currency: metrics.currency || 'VND',
      products: metrics.products ?? metrics.product_count ?? 0,
    });
  }

  #formatProducts(items) {
    if (!items.length) return localization.t('tools.company_products.empty');
    const lines = items.slice(0, 10).map((p) => {
      const price = Number(p.effective_price ?? p.price ?? 0).toLocaleString('vi-VN');
      const stock = p.available_stock ?? 0;
      const status = p.is_available && stock > 0 ? '✅ Còn hàng' : '❌ Hết hàng';
      return `• **${p.name}** (\`${p.sku}\`) — ${price} VND | Tồn kho: **${stock}** (${status})`;
    });
    return `${localization.t('tools.company_products.list_header', { count: items.length })}\n\n${lines.join('\n')}`;
  }

  #formatCategories(payload) {
    const items = payload.items || [];
    const base = String(process.env.ECOMMERCE_API_URL || 'https://ecm.playerhub.io.vn').replace(/\/+$/, '');
    const header = `🗂️ **Danh mục sản phẩm** (Tổng: ${payload.summary?.total ?? items.length})`;
    if (!items.length) return `${header}\n\nKhông có danh mục nào phù hợp.`;
    const lines = items.slice(0, 15).map((c) => {
      const link = c.id ? ` — ${base}/admin/product-categories/${c.id}` : '';
      return `• **${c.name}** — ${c.products_count ?? 0} SP ${c.is_visible ? '✅' : '🙈'}${link}`;
    });
    return `${header}\n\n${lines.join('\n')}`;
  }

  #formatCustomers(payload) {
    const items = payload.items || [];
    const base = String(process.env.ECOMMERCE_API_URL || 'https://ecm.playerhub.io.vn').replace(/\/+$/, '');
    const header = `👤 **Khách hàng** (Tổng: ${payload.summary?.total ?? items.length})`;
    if (!items.length) return `${header}\n\nKhông có khách hàng nào phù hợp.`;
    const lines = items.slice(0, 15).map((u) => {
      const contact = [u.phone, u.email].filter(Boolean).join(' | ');
      const link = u.id ? ` — ${base}/admin/customers/${u.id}` : '';
      return `• **${u.name}** — ${contact}${link}`;
    });
    return `${header}\n\n${lines.join('\n')}`;
  }

  #formatInventory(payload) {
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

  #formatOrders(payload) {
    const s = payload.summary || {};
    const items = payload.items || [];
    const header = `🧾 **Đơn hàng** (Tổng: ${s.total_orders ?? 0} | Doanh thu: ${Number(s.total_revenue ?? 0).toLocaleString('vi-VN')} ${s.currency || 'VND'})`;
    if (!items.length) return `${header}\n\nKhông có đơn hàng phù hợp.`;
    const lines = items.slice(0, 10).map((o) =>
      `• \`${o.number}\` — **${o.status}** | ${Number(o.total ?? 0).toLocaleString('vi-VN')} ${o.currency || 'VND'} | KH: ${o.customer}`
    );
    return `${header}\n\n${lines.join('\n')}`;
  }

  #formatHrm(payload) {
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

  #formatFinance(payload) {
    const s = payload.summary || {};
    const items = payload.items || [];
    const header = `💰 **Tài chính (CFO)** — Đề xuất: **${s.total_proposals ?? 0}** (Chờ duyệt: ${s.pending_count ?? 0} | Khẩn: ${s.urgent_count ?? 0}) | Tổng: **${Number(s.total_amount ?? 0).toLocaleString('vi-VN')} VND**`;
    if (!items.length) return `${header}\n\nKhông có đề xuất tài chính nào.`;
    const lines = items.slice(0, 8).map((p) =>
      `• ${p.is_urgent ? '🚨 ' : ''}**${p.title}** (${p.department || 'N/A'}) — ${Number(p.amount ?? 0).toLocaleString('vi-VN')} VND [${p.status}]`
    );
    return `${header}\n\n${lines.join('\n')}`;
  }

  #formatLogistics(payload) {
    const s = payload.summary || {};
    const items = payload.items || [];
    const header = `🚚 **Logistics & Nhập hàng** — PO: **${s.total_purchase_orders ?? 0}** | Tổng giá trị: **${Number(s.total_amount ?? 0).toLocaleString('vi-VN')} VND** | Vùng giao hàng: ${s.shipping_zones_count ?? 0}`;
    if (!items.length) return `${header}\n\nKhông có đơn nhập hàng (PO) nào.`;
    const lines = items.slice(0, 8).map((po) =>
      `• \`${po.po_number}\` NCC: **${po.supplier_name}** — ${Number(po.total_amount ?? 0).toLocaleString('vi-VN')} VND [${po.status}] (Dự kiến: ${po.expected_delivery_date || 'N/A'})`
    );
    return `${header}\n\n${lines.join('\n')}`;
  }

  #formatOperations(payload) {
    if (payload.lookup && payload.feedbackId) {
      if (payload.lookup !== CskhLookupStatus.FOUND) {
        return localization.t(`cskh_review.${payload.lookup}`, { id: payload.feedbackId });
      }
      return [
        localization.t('cskh_review.found', { id: payload.feedbackId }),
        this.#formatReview(payload.reviews[0]),
      ].join('\n');
    }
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
      parts.push(
        localization.t('cskh_review.review_header')
        + '\n'
        + reviews.map((r) => this.#formatReview(r)).join('\n')
      );
    }
    return parts.join('\n\n');
  }

  #formatReview(review) {
    const safe = ReviewPolicy.projectReview(review);
    const resultKey = safe.severe === null ? 'unknown' : (safe.severe ? 'severe' : 'normal');
    return localization.t('cskh_review.review_line', {
      id: safe.id ?? 'N/A',
      rating: safe.rating ?? 'N/A',
      sentiment: safe.sentiment ?? 'N/A',
      result: localization.t(`cskh_review.${resultKey}`),
    });
  }
}

module.exports = CompanyErpExecutor;
