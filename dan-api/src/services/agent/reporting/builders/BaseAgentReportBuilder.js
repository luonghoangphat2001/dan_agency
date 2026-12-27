'use strict';

const AgentChannelConfig = require('@enums/agent-channel-config.enum');
const PiiRedactor = require('@utils/PiiRedactor');

/**
 * Abstract base interface/template for per-agent daily work report builders.
 * Enforces Open/Closed Principle (OCP) and Liskov Substitution Principle (LSP).
 */
class BaseAgentReportBuilder {
  /** @type {string} */
  #agentId;

  /**
   * @param {string} agentId
   */
  constructor(agentId) {
    if (new.target === BaseAgentReportBuilder) {
      throw new TypeError('Cannot instantiate abstract class BaseAgentReportBuilder directly');
    }
    if (!agentId || !AgentChannelConfig[agentId]) {
      throw new TypeError(`Invalid agentId for report builder: ${agentId}`);
    }
    this.#agentId = agentId;
  }

  /** @returns {string} */
  get agentId() {
    return this.#agentId;
  }

  /** @returns {object} */
  get spec() {
    return AgentChannelConfig[this.#agentId];
  }

  /**
   * Safe wrapper for remote OpenClaw resource calls.
   * @param {() => Promise<any>} fn
   * @returns {Promise<any>}
   */
  async _safeFetch(fn) {
    try {
      return await fn();
    } catch (err) {
      return { _error: err.message };
    }
  }

  /**
   * Abstract method: concrete agent builders return domain-specific report lines.
   * @param {import('@services/openclaw/OpenClawService')|null} _openClaw
   * @returns {Promise<string[]>}
   */
  async buildBodyLines(_openClaw) {
    throw new Error(`${this.constructor.name} must implement buildBodyLines(openClaw)`);
  }

  /**
   * Template Method assembling header, agent runtime status, domain lines, and PII redaction.
   * @param {{ openClaw: import('@services/openclaw/OpenClawService')|null, reportDate: string }} params
   * @returns {Promise<string>}
   */
  async build({ openClaw, reportDate }) {
    const agentsRes = openClaw ? await this._safeFetch(() => openClaw.getDashboardAgents()) : null;
    const agentMeta = (agentsRes?.agents || []).find((a) => a.agentId === this.#agentId);
    const statusLine = agentMeta
      ? `• Trạng thái: **${agentMeta.lifecycleStatus}** | Workflows: **${agentMeta.workflowCount ?? 0}** (Đang chạy: ${agentMeta.activeWorkflowCount ?? 0})`
      : '• Trạng thái: chưa kết nối được OpenClaw';

    const bodyLines = await this.buildBodyLines(openClaw);
    const rawReport = [
      `${this.spec.badge} **BÁO CÁO CÔNG VIỆC NGÀY ${reportDate}**`,
      statusLine,
      ...bodyLines,
    ].join('\n');

    return PiiRedactor.redactText(rawReport).slice(0, 1900);
  }
}

module.exports = BaseAgentReportBuilder;
