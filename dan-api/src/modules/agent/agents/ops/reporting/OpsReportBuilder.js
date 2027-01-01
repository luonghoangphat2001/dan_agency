'use strict';

/**
 * Builds daily order fulfillment & incident SLA lines for Dan Ops.
 */
class OpsReportBuilder {
  async buildLines(openClaw, safeFetch) {
    if (!openClaw) return [];
    const [orders, ops] = await Promise.all([
      safeFetch(() => openClaw.getCompanyResource('orders', {})),
      safeFetch(() => openClaw.getCompanyResource('operations', { section: 'incidents' })),
    ]);
    const os = orders?.data?.summary;
    const is = ops?.data?.summary;
    return [
      os
        ? `• Đơn hàng: **${os.total_orders ?? 0}** | Doanh thu đơn: **${Number(os.total_revenue ?? 0).toLocaleString('vi-VN')} ${os.currency || 'VND'}**`
        : '• Đơn hàng: **không lấy được dữ liệu**',
      is
        ? `• Sự cố vận hành: **${is.total_incidents ?? 0}** (Đang mở: **${is.open_incidents ?? 0}**)`
        : '• Sự cố vận hành: **không lấy được dữ liệu**',
    ];
  }
}

module.exports = OpsReportBuilder;
