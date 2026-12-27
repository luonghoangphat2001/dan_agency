'use strict';

const DomainAgent = require('@modules/agent/interfaces/DomainAgent');
const CfoAgentSpec = require('@modules/agent/agents/cfo/enums/cfo.enum');
const CfoReportBuilder = require('@modules/agent/agents/cfo/reporting/CfoReportBuilder');

/**
 * Dan CFO domain agent (Cashflow, revenue KPIs, urgent expense proposals).
 */
class CfoAgent extends DomainAgent {
  /** @type {CfoReportBuilder} */
  #reportBuilder;

  constructor(reportBuilder = new CfoReportBuilder()) {
    super(CfoAgentSpec);
    this.#reportBuilder = reportBuilder;
  }

  async buildDailyReportLines(openClaw) {
    return this.#reportBuilder.buildLines(openClaw, (fn) => this._safeFetch(fn));
  }
}

module.exports = CfoAgent;
