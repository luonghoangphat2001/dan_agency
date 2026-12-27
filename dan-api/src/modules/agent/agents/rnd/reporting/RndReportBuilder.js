'use strict';

/**
 * Builds daily catalog & product research lines for Dan R&D.
 */
class RndReportBuilder {
  /**
   * @param {import('@modules/openclaw/services/OpenClawService')|null} openClaw
   * @param {(fn: () => Promise<any>) => Promise<any>} safeFetch
   * @returns {Promise<string[]>}
   */
  async buildLines(openClaw, safeFetch) {
    if (!openClaw) return [];
    const prod = await safeFetch(() => openClaw.getCompanyResource('products', { perPage: 5 }));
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
