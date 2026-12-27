'use strict';

const DomainAgent = require('@modules/agent/interfaces/DomainAgent');
const LogisticsAgentSpec = require('@modules/agent/agents/logistics/enums/logistics.enum');
const LogisticsReportBuilder = require('@modules/agent/agents/logistics/reporting/LogisticsReportBuilder');

/**
 * Dan Logistics domain agent (Inventory levels, stockout alerts, supplier POs).
 */
class LogisticsAgent extends DomainAgent {
  /** @type {LogisticsReportBuilder} */
  #reportBuilder;

  constructor(reportBuilder = new LogisticsReportBuilder()) {
    super(LogisticsAgentSpec);
    this.#reportBuilder = reportBuilder;
  }

  async buildDailyReportLines(openClaw) {
    return this.#reportBuilder.buildLines(openClaw, (fn) => this._safeFetch(fn));
  }
}

module.exports = LogisticsAgent;
