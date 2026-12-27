'use strict';

const BaseAgentReportBuilder = require('@services/agent/reporting/builders/BaseAgentReportBuilder');

class RndReportBuilder extends BaseAgentReportBuilder {
  constructor() {
    super('dan_rnd');
  }

  async buildBodyLines(openClaw) {
    if (!openClaw) return [];
    const prod = await this._safeFetch(() => openClaw.getCompanyResource('products', { perPage: 5 }));
    const items = prod?.data?.data || prod?.data?.items || [];
    const lines = [`• Sản phẩm kiểm tra: **${items.length}** SP`];
    for (const p of items.slice(0, 3)) {
      const price = Number(p.effective_price ?? p.price ?? 0).toLocaleString('vi-VN');
      lines.push(`  - **${p.name}** (\`${p.sku}\`): ${price} VND | Tồn: ${p.available_stock ?? 0}`);
    }
    return lines;
  }
}

module.exports = RndReportBuilder;
