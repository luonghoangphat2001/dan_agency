'use strict';

const DomainAgent = require('@modules/agent/interfaces/DomainAgent');
const OpsAgentSpec = require('@modules/agent/agents/ops/enums/ops.enum');
const OpsReportBuilder = require('@modules/agent/agents/ops/reporting/OpsReportBuilder');

/**
 * Dan Ops domain agent (Orders, fulfillment SLA, operational incidents, workflows).
 */
class OpsAgent extends DomainAgent {
  /** @type {OpsReportBuilder} */
  #reportBuilder;

  constructor(reportBuilder = new OpsReportBuilder()) {
    super(OpsAgentSpec);
    this.#reportBuilder = reportBuilder;
  }

  async buildDailyReportLines(openClaw) {
    return this.#reportBuilder.buildLines(openClaw, (fn) => this._safeFetch(fn));
  }
}

module.exports = OpsAgent;
