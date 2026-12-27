'use strict';

const AgentChannelRouter = require('@services/agent/routing/AgentChannelRouter');
const AgentReportBuilderRegistry = require('@services/agent/reporting/AgentReportBuilderRegistry');
const AgentDailyReportRepository = require('@models/AgentDailyReportRepository');

/**
 * Pure orchestrator for per-agent daily work reports (SOLID: SRP, OCP, DIP).
 * Delegates data persistence to AgentDailyReportRepository, channel lookup to AgentChannelRouter,
 * and per-agent report formatting to BaseAgentReportBuilder implementations via Registry.
 */
class AgentDailyReportService {
  /** @type {AgentDailyReportRepository|null} */
  #reportRepo;
  /** @type {import('@services/openclaw/OpenClawService')|null} */
  #openClaw;
  /** @type {AgentChannelRouter} */
  #channelRouter;
  /** @type {AgentReportBuilderRegistry} */
  #builderRegistry;

  constructor({
    reportRepo = null,
    db = null,
    openClawService = null,
    channelRouter = null,
    builderRegistry = null,
    configRepo = null,
    env = process.env,
  } = {}) {
    this.#reportRepo = reportRepo || (db ? new AgentDailyReportRepository(db) : null);
    this.#openClaw = openClawService;
    this.#channelRouter = channelRouter || new AgentChannelRouter({ configRepo, env });
    this.#builderRegistry = builderRegistry || new AgentReportBuilderRegistry();
  }

  /**
   * Builds a daily report for a single agent via its registered builder.
   * @param {string} agentId
   * @param {string} [reportDate]
   * @returns {Promise<string>}
   */
  async buildReportForAgent(agentId, reportDate = new Date().toISOString().slice(0, 10)) {
    const builder = this.#builderRegistry.get(agentId);
    if (!builder) {
      throw new Error(`No report builder registered for agentId: ${agentId}`);
    }
    return builder.build({ openClaw: this.#openClaw, reportDate });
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
