'use strict';

const AgentChannelRouter = require('@modules/agent/routing/AgentChannelRouter');
const AgentRegistry = require('@modules/agent/core/AgentRegistry');
const AgentDailyReportRepository = require('@modules/agent/repositories/AgentDailyReportRepository');

/**
 * Pure orchestrator for per-agent daily work reports (SOLID: SRP, OCP, DIP).
 * Delegates persistence to AgentDailyReportRepository, channel lookup to AgentChannelRouter,
 * and report generation to each DomainAgent registered in AgentRegistry.
 */
class AgentDailyReportService {
  /** @type {AgentDailyReportRepository|null} */
  #reportRepo;
  /** @type {import('@modules/openclaw/services/OpenClawService')|null} */
  #openClaw;
  /** @type {AgentChannelRouter} */
  #channelRouter;
  /** @type {AgentRegistry} */
  #agentRegistry;

  constructor({
    reportRepo = null,
    db = null,
    openClawService = null,
    channelRouter = null,
    agentRegistry = null,
    configRepo = null,
    env = process.env,
  } = {}) {
    this.#reportRepo = reportRepo || (db ? new AgentDailyReportRepository(db) : null);
    this.#openClaw = openClawService;
    this.#agentRegistry = agentRegistry || new AgentRegistry();
    this.#channelRouter = channelRouter || new AgentChannelRouter({ configRepo, env, agentRegistry: this.#agentRegistry });
  }

  /**
   * Builds a daily report for a single agent via its registered DomainAgent.
   * @param {string} agentId
   * @param {string} [reportDate]
   * @returns {Promise<string>}
   */
  async buildReportForAgent(agentId, reportDate = new Date().toISOString().slice(0, 10)) {
    const agent = this.#agentRegistry.get(agentId);
    if (!agent) {
      throw new Error(`No domain agent registered for agentId: ${agentId}`);
    }
    return agent.buildDailyReport({ openClaw: this.#openClaw, reportDate });
  }

  /**
   * Dispatches daily reports to all configured agent channels with per-day idempotency.
   * @param {{ sendToChannel: (channelId: string, text: string) => Promise<string|null>, reportDate?: string, force?: boolean }} opts
   */
  async dispatchAllConfigured({ sendToChannel, reportDate = new Date().toISOString().slice(0, 10), force = false }) {
    const bindings = this.#channelRouter.listConfiguredBindings();
    const results = [];

    for (const binding of bindings) {
      if (!force && this.#reportRepo && await this.#reportRepo.hasSent(binding.agentId, reportDate)) {
        results.push({ agentId: binding.agentId, channelId: binding.channelId, status: 'already_sent' });
        continue;
      }

      try {
        const text = await this.buildReportForAgent(binding.agentId, reportDate);
        const messageId = await sendToChannel(binding.channelId, text);
        if (this.#reportRepo) {
          await this.#reportRepo.markSent(binding.agentId, reportDate, binding.channelId, messageId);
        }
        results.push({ agentId: binding.agentId, channelId: binding.channelId, status: 'sent', messageId });
      } catch (err) {
        results.push({ agentId: binding.agentId, channelId: binding.channelId, status: 'failed', error: err.message });
      }
    }

    return results;
  }
}

module.exports = AgentDailyReportService;
