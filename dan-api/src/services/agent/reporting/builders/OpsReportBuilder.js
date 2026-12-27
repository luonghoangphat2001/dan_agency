'use strict';

const BaseAgentReportBuilder = require('@services/agent/reporting/builders/BaseAgentReportBuilder');

class OpsReportBuilder extends BaseAgentReportBuilder {
  constructor() {
    super('dan_ops');
  }

  async buildBodyLines(openClaw) {
    if (!openClaw) return [];
    const [orders, ops] = await Promise.all([
      this._safeFetch(() => openClaw.getCompanyResource('orders', {})),
      this._safeFetch(() => openClaw.getCompanyResource('operations', { section: 'incidents' })),
    ]);
    const os = orders?.data?.summary || {};
    const is = ops?.data?.summary || {};
    return [
      `• Đơn hàng: **${os.total_orders ?? 0}** | Doanh thu đơn: **${Number(os.total_revenue ?? 0).toLocaleString('vi-VN')} ${os.currency || 'VND'}**`,
      `• Sự cố vận hành: **${is.total_incidents ?? 0}** (Đang mở: **${is.open_incidents ?? 0}**)`,
    ];
  }
}

module.exports = OpsReportBuilder;
