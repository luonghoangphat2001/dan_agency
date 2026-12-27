'use strict';

const DomainAgent = require('@modules/agent/interfaces/DomainAgent');
const RndAgentSpec = require('@modules/agent/agents/rnd/enums/rnd.enum');
const RndReportBuilder = require('@modules/agent/agents/rnd/reporting/RndReportBuilder');

/**
 * Dan R&D domain agent (Product catalog, SKU pricing, market research).
 */
class RndAgent extends DomainAgent {
  /** @type {RndReportBuilder} */
  #reportBuilder;

  constructor(reportBuilder = new RndReportBuilder()) {
    super(RndAgentSpec);
    this.#reportBuilder = reportBuilder;
  }

  async buildDailyReportLines(openClaw) {
    return this.#reportBuilder.buildLines(openClaw, (fn) => this._safeFetch(fn));
  }
}

module.exports = RndAgent;
