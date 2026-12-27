'use strict';

/**
 * Builds daily inventory & purchase-order lines for Dan Logistics.
 */
class LogisticsReportBuilder {
  async buildLines(openClaw, safeFetch) {
    if (!openClaw) return [];
    const [inv, logi] = await Promise.all([
      safeFetch(() => openClaw.getCompanyResource('inventory', { filter: 'all' })),
      safeFetch(() => openClaw.getCompanyResource('logistics', {})),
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
