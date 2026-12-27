'use strict';

/**
 * Builds daily customer review & recovery lines for Dan CSKH.
 */
class CskhReportBuilder {
  async buildLines(openClaw, safeFetch) {
    if (!openClaw) return [];
    const rev = await safeFetch(() => openClaw.getCompanyResource('operations', { section: 'reviews' }));
    const rs = rev?.data?.summary || {};
    return [
      `• Đánh giá KH: **${rs.total_reviews ?? 0}** | Điểm TB: **⭐ ${rs.avg_rating ?? 0}/5** | Tiêu cực: **${rs.negative_reviews ?? 0}**`,
    ];
  }
}

module.exports = CskhReportBuilder;
