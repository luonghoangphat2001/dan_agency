'use strict';

const BaseAgentReportBuilder = require('@services/agent/reporting/builders/BaseAgentReportBuilder');

class CfoReportBuilder extends BaseAgentReportBuilder {
  constructor() {
    super('dan_cfo');
  }

  async buildBodyLines(openClaw) {
    if (!openClaw) return [];
    const [metrics, fin] = await Promise.all([
      this._safeFetch(() => openClaw.getCompanyResource('metrics', { period: 'month' })),
      this._safeFetch(() => openClaw.getCompanyResource('finance', {})),
    ]);
    const m = metrics?.data || metrics || {};
    const fs = fin?.data?.summary || {};
    return [
      `• KPI tháng: **${m.orders ?? 0}** đơn | Doanh thu: **${Number(m.revenue ?? 0).toLocaleString('vi-VN')} ${m.currency || 'VND'}**`,
      `• Đề xuất tài chính: **${fs.total_proposals ?? 0}** (Chờ duyệt: **${fs.pending_count ?? 0}** | Khẩn: **${fs.urgent_count ?? 0}**) | Tổng: **${Number(fs.total_amount ?? 0).toLocaleString('vi-VN')} VND**`,
    ];
  }
}

module.exports = CfoReportBuilder;
