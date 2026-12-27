'use strict';

const DomainAgent = require('@modules/agent/interfaces/DomainAgent');
const CskhAgentSpec = require('@modules/agent/agents/cskh/enums/cskh.enum');
const CskhReportBuilder = require('@modules/agent/agents/cskh/reporting/CskhReportBuilder');

/**
 * Dan CSKH domain agent (Customer reviews, returns, warranty follow-up schedules).
 */
class CskhAgent extends DomainAgent {
  /** @type {CskhReportBuilder} */
  #reportBuilder;

  constructor(reportBuilder = new CskhReportBuilder()) {
    super(CskhAgentSpec);
    this.#reportBuilder = reportBuilder;
  }

  async buildDailyReportLines(openClaw) {
    return this.#reportBuilder.buildLines(openClaw, (fn) => this._safeFetch(fn));
  }
}

module.exports = CskhAgent;
