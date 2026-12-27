'use strict';

const BaseAgentReportBuilder = require('@services/agent/reporting/builders/BaseAgentReportBuilder');

class LogisticsReportBuilder extends BaseAgentReportBuilder {
  constructor() {
    super('dan_logistics');
  }

  async buildBodyLines(openClaw) {
    if (!openClaw) return [];
    const [inv, logi] = await Promise.all([
      this._safeFetch(() => openClaw.getCompanyResource('inventory', { filter: 'all' })),
      this._safeFetch(() => openClaw.getCompanyResource('logistics', {})),
    ]);
    const s = inv?.data?.summary || {};
    const ls = logi?.data?.summary || {};
    return [
      `• Tồn kho: **${s.total_products ?? 0}** SP (Còn: ${s.in_stock ?? 0} | Sắp hết: ${s.low_stock ?? 0} | Hết: ${s.out_of_stock ?? 0} | Tổng tồn: ${Number(s.total_units ?? 0).toLocaleString('vi-VN')})`,
      `• Đơn nhập hàng (PO): **${ls.total_purchase_orders ?? 0}** | Tổng giá trị: **${Number(ls.total_amount ?? 0).toLocaleString('vi-VN')} VND**`,
    ];
  }
}

module.exports = LogisticsReportBuilder;
