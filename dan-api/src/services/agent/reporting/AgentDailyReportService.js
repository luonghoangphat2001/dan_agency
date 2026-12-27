'use strict';

const AgentChannelConfig = require('@enums/agent-channel-config.enum');
const AgentChannelRouter = require('@services/agent/routing/AgentChannelRouter');
const PiiRedactor = require('@utils/PiiRedactor');

/**
 * Generates and dispatches daily work reports for each of the 5 domain agents
 * directly to their dedicated Discord channels, with per-day idempotency.
 */
class AgentDailyReportService {
  /** @type {import('@models/Database')|null} */
  #db;
  /** @type {import('@services/openclaw/OpenClawService')|null} */
  #openClaw;
  /** @type {AgentChannelRouter} */
  #channelRouter;
  /** @type {boolean} */
  #tableEnsured = false;

  constructor({ db = null, openClawService = null, channelRouter = null, configRepo = null, env = process.env } = {}) {
    this.#db = db;
    this.#openClaw = openClawService;
    this.#channelRouter = channelRouter || new AgentChannelRouter({ configRepo, env });
  }

  async #ensureLogTable() {
    if (this.#tableEnsured || !this.#db) return;
    await this.#db.query(`
      CREATE TABLE IF NOT EXISTS agent_daily_report_log (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        agent_id VARCHAR(64) NOT NULL,
        report_date DATE NOT NULL,
        channel_id VARCHAR(64) NOT NULL,
        message_id VARCHAR(64) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_agent_report_date (agent_id, report_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    this.#tableEnsured = true;
  }

  async hasSentToday(agentId, reportDate) {
    if (!this.#db) return false;
    await this.#ensureLogTable();
    const rows = await this.#db.query(
      'SELECT id FROM agent_daily_report_log WHERE agent_id = ? AND report_date = ? LIMIT 1',
      [agentId, reportDate]
    );
    return Array.isArray(rows) && rows.length > 0;
  }

  async markSent(agentId, reportDate, channelId, messageId = null) {
    if (!this.#db) return;
    await this.#ensureLogTable();
    await this.#db.query(
      'INSERT IGNORE INTO agent_daily_report_log (agent_id, report_date, channel_id, message_id) VALUES (?, ?, ?, ?)',
      [agentId, reportDate, channelId, messageId]
    );
  }

  /**
   * Builds a concise, PII-redacted Vietnamese daily report for a specific agent.
   * @param {string} agentId
   * @param {string} [reportDate] - YYYY-MM-DD
   * @returns {Promise<string>}
   */
  async buildReportForAgent(agentId, reportDate = new Date().toISOString().slice(0, 10)) {
    const spec = AgentChannelConfig[agentId];
    if (!spec) throw new Error(`Unknown agentId: ${agentId}`);

    const safeGet = async (fn) => {
      try { return await fn(); } catch (err) { return { _error: err.message }; }
    };

    const agentsRes = this.#openClaw ? await safeGet(() => this.#openClaw.getDashboardAgents()) : null;
    const agentMeta = (agentsRes?.agents || []).find((a) => a.agentId === agentId);
    const statusLine = agentMeta
      ? `• Trạng thái: **${agentMeta.lifecycleStatus}** | Workflows: **${agentMeta.workflowCount ?? 0}** (Đang chạy: ${agentMeta.activeWorkflowCount ?? 0})`
      : '• Trạng thái: chưa kết nối được OpenClaw';

    const bodyLines = [];
    if (agentId === 'dan_rnd' && this.#openClaw) {
      const prod = await safeGet(() => this.#openClaw.getCompanyResource('products', { perPage: 5 }));
      const items = prod?.data?.data || prod?.data?.items || [];
      bodyLines.push(`• Sản phẩm mẫu kiểm tra: **${items.length}** SP`);
      if (items.length) {
        bodyLines.push(...items.slice(0, 3).map((p) =>
          `  - **${p.name}** (\`${p.sku}\`): ${Number(p.effective_price ?? p.price ?? 0).toLocaleString('vi-VN')} VND | Tồn: ${p.available_stock ?? 0}`
        ));
      }
    } else if (agentId === 'dan_logistics' && this.#openClaw) {
      const inv = await safeGet(() => this.#openClaw.getCompanyResource('inventory', { filter: 'all' }));
      const logi = await safeGet(() => this.#openClaw.getCompanyResource('logistics', {}));
      const s = inv?.data?.summary || {};
      const ls = logi?.data?.summary || {};
      bodyLines.push(`• Tồn kho: **${s.total_products ?? 0}** SP (Còn: ${s.in_stock ?? 0} | Sắp hết: ${s.low_stock ?? 0} | Hết: ${s.out_of_stock ?? 0} | Tổng tồn: ${Number(s.total_units ?? 0).toLocaleString('vi-VN')})`);
      bodyLines.push(`• Đơn nhập hàng (PO): **${ls.total_purchase_orders ?? 0}** | Tổng giá trị: **${Number(ls.total_amount ?? 0).toLocaleString('vi-VN')} VND**`);
    } else if (agentId === 'dan_cfo' && this.#openClaw) {
      const metrics = await safeGet(() => this.#openClaw.getCompanyResource('metrics', { period: 'month' }));
      const fin = await safeGet(() => this.#openClaw.getCompanyResource('finance', {}));
      const m = metrics?.data || metrics || {};
      const fs = fin?.data?.summary || {};
      bodyLines.push(`• KPI tháng: **${m.orders ?? 0}** đơn | Doanh thu: **${Number(m.revenue ?? 0).toLocaleString('vi-VN')} ${m.currency || 'VND'}**`);
      bodyLines.push(`• Đề xuất tài chính: **${fs.total_proposals ?? 0}** (Chờ duyệt: **${fs.pending_count ?? 0}** | Khẩn: **${fs.urgent_count ?? 0}**) | Tổng: **${Number(fs.total_amount ?? 0).toLocaleString('vi-VN')} VND**`);
    } else if (agentId === 'dan_ops' && this.#openClaw) {
      const orders = await safeGet(() => this.#openClaw.getCompanyResource('orders', {}));
      const ops = await safeGet(() => this.#openClaw.getCompanyResource('operations', { section: 'incidents' }));
      const os = orders?.data?.summary || {};
      const is = ops?.data?.summary || {};
      bodyLines.push(`• Đơn hàng: **${os.total_orders ?? 0}** | Doanh thu đơn: **${Number(os.total_revenue ?? 0).toLocaleString('vi-VN')} ${os.currency || 'VND'}**`);
      bodyLines.push(`• Sự cố vận hành: **${is.total_incidents ?? 0}** (Đang mở: **${is.open_incidents ?? 0}**)`);
    } else if (agentId === 'dan_cskh' && this.#openClaw) {
      const rev = await safeGet(() => this.#openClaw.getCompanyResource('operations', { section: 'reviews' }));
      const rs = rev?.data?.summary || {};
      bodyLines.push(`• Đánh giá KH: **${rs.total_reviews ?? 0}** | Điểm TB: **⭐ ${rs.avg_rating ?? 0}/5** | Tiêu cực: **${rs.negative_reviews ?? 0}**`);
    }

    const rawReport = [
      `${spec.badge} **BÁO CÁO CÔNG VIỆC NGÀY ${reportDate}**`,
      statusLine,
      ...bodyLines,
    ].join('\n');

    return PiiRedactor.redactText(rawReport).slice(0, 1900);
  }

  /**
   * Sends daily reports to all configured agent channels (idempotent per agent per day).
   * @param {{ sendToChannel: (channelId: string, text: string) => Promise<string|null>, reportDate?: string, force?: boolean }} opts
   */
  async dispatchAllConfigured({ sendToChannel, reportDate = new Date().toISOString().slice(0, 10), force = false }) {
    const bindings = this.#channelRouter.listConfiguredBindings();
    const results = [];

    for (const binding of bindings) {
      if (!force && await this.hasSentToday(binding.agentId, reportDate)) {
        results.push({ agentId: binding.agentId, channelId: binding.channelId, status: 'already_sent' });
        continue;
      }

      try {
        const text = await this.buildReportForAgent(binding.agentId, reportDate);
        const messageId = await sendToChannel(binding.channelId, text);
        await this.markSent(binding.agentId, reportDate, binding.channelId, messageId);
        results.push({ agentId: binding.agentId, channelId: binding.channelId, status: 'sent', messageId });
      } catch (err) {
        results.push({ agentId: binding.agentId, channelId: binding.channelId, status: 'failed', error: err.message });
      }
    }

    return results;
  }
}

module.exports = AgentDailyReportService;
