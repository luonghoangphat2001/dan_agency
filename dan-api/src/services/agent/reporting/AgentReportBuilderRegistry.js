'use strict';

const BaseAgentReportBuilder = require('@services/agent/reporting/builders/BaseAgentReportBuilder');
const RndReportBuilder = require('@services/agent/reporting/builders/RndReportBuilder');
const LogisticsReportBuilder = require('@services/agent/reporting/builders/LogisticsReportBuilder');
const CfoReportBuilder = require('@services/agent/reporting/builders/CfoReportBuilder');
const OpsReportBuilder = require('@services/agent/reporting/builders/OpsReportBuilder');
const CskhReportBuilder = require('@services/agent/reporting/builders/CskhReportBuilder');

/**
 * Registry mapping agentId -> BaseAgentReportBuilder implementation.
 * Supports Open/Closed Principle: register new agent builders without modifying callers.
 */
class AgentReportBuilderRegistry {
  /** @type {Map<string, BaseAgentReportBuilder>} */
  #builders = new Map();

  constructor(builders = null) {
    const initial = Array.isArray(builders)
      ? builders
      : [
        new RndReportBuilder(),
        new LogisticsReportBuilder(),
        new CfoReportBuilder(),
        new OpsReportBuilder(),
        new CskhReportBuilder(),
      ];
    for (const builder of initial) {
      this.register(builder);
    }
  }

  /** @param {BaseAgentReportBuilder} builder */
  register(builder) {
    if (!(builder instanceof BaseAgentReportBuilder)) {
      throw new TypeError('Builder must extend BaseAgentReportBuilder');
    }
    this.#builders.set(builder.agentId, builder);
    return this;
  }

  /** @param {string} agentId @returns {BaseAgentReportBuilder|null} */
  get(agentId) {
    return this.#builders.get(agentId) || null;
  }

  /** @returns {string[]} */
  listAgentIds() {
    return Array.from(this.#builders.keys());
  }
}

module.exports = AgentReportBuilderRegistry;
