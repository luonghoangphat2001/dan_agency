'use strict';

const BaseAgentReportBuilder = require('@services/agent/reporting/builders/BaseAgentReportBuilder');

class CskhReportBuilder extends BaseAgentReportBuilder {
  constructor() {
    super('dan_cskh');
  }

  async buildBodyLines(openClaw) {
    if (!openClaw) return [];
    const rev = await this._safeFetch(() => openClaw.getCompanyResource('operations', { section: 'reviews' }));
    const rs = rev?.data?.summary || {};
    return [
      `• Đánh giá KH: **${rs.total_reviews ?? 0}** | Điểm TB: **⭐ ${rs.avg_rating ?? 0}/5** | Tiêu cực: **${rs.negative_reviews ?? 0}**`,
    ];
  }
}

module.exports = CskhReportBuilder;
