'use strict';

const DomainAgent = require('@modules/agent/interfaces/DomainAgent');
const RndAgent = require('@modules/agent/agents/rnd/services/RndAgent');
const LogisticsAgent = require('@modules/agent/agents/logistics/services/LogisticsAgent');
const CfoAgent = require('@modules/agent/agents/cfo/services/CfoAgent');
const OpsAgent = require('@modules/agent/agents/ops/services/OpsAgent');
const CskhAgent = require('@modules/agent/agents/cskh/services/CskhAgent');

/**
 * Open/Closed registry of all registered enterprise DomainAgents.
 * Adding a 6th agent only requires creating its feature folder and registering it here —
 * AgentChannelRouter and AgentDailyReportService require zero changes.
 */
class AgentRegistry {
  /** @type {Map<string, DomainAgent>} */
  #agents = new Map();

  /**
   * @param {DomainAgent[]|null} [agents=null]
   */
  constructor(agents = null) {
    const initial = agents || [
      new RndAgent(),
      new LogisticsAgent(),
      new CfoAgent(),
      new OpsAgent(),
      new CskhAgent(),
    ];
    for (const agent of initial) {
      this.register(agent);
    }
  }

  /**
   * Register a DomainAgent instance.
   * @param {DomainAgent} agent
   * @returns {this}
   */
  register(agent) {
    if (!(agent instanceof DomainAgent)) {
      throw new TypeError('Agent must extend DomainAgent');
    }
    this.#agents.set(agent.agentId, agent);
    return this;
  }

  /**
   * Lookup a DomainAgent by agentId.
   * @param {string} agentId
   * @returns {DomainAgent|null}
   */
  get(agentId) {
    return this.#agents.get(agentId) || null;
  }

  /**
   * List all registered DomainAgent instances.
   * @returns {DomainAgent[]}
   */
  list() {
    return [...this.#agents.values()];
  }
}

module.exports = AgentRegistry;
