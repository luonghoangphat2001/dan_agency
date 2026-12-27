'use strict';

const PiiRedactor = require('@utils/PiiRedactor');

/**
 * Abstract OOP contract for each enterprise domain agent (R&D, Logistics, CFO, Ops, CSKH).
 * Encapsulates identity, channel binding spec, allowed actions, and daily report template method.
 *
 * @abstract
 */
class DomainAgent {
  /** @type {Readonly<{agentId: string, configKey: string, envKey: string, badge: string, displayName: string, allowedActions: readonly string[]}>} */
  #spec;

  /**
   * @param {Readonly<{agentId: string, configKey: string, envKey: string, badge: string, displayName: string, allowedActions: readonly string[]}>} spec
   */
  constructor(spec) {
    if (new.target === DomainAgent) {
      throw new TypeError('Cannot instantiate abstract class DomainAgent directly');
    }
    if (!spec || !spec.agentId) {
      throw new TypeError(`${this.constructor.name} requires a valid frozen agent spec`);
    }
    this.#spec = spec;
  }

  /** @returns {string} */
  get agentId() {
    return this.#spec.agentId;
  }

  /** @returns {object} */
  get spec() {
    return {
      ...this.#spec,
      allowedTools: this.#spec.allowedActions,
    };
  }

  /** @returns {readonly string[]} */
  get allowedActions() {
    return this.#spec.allowedActions;
  }

  /**
   * Resolve this agent's configured Discord channel ID from ConfigRepository or env.
   * @param {{ configRepo?: import('@modules/system/repositories/ConfigRepository')|null, env?: Record<string, string|undefined> }} [opts={}]
   * @returns {string|null}
   */
  resolveChannelId({ configRepo = null, env = process.env } = {}) {
    const fromConfig = configRepo?.get(this.#spec.configKey);
    const fromEnv = env[this.#spec.envKey];
    const resolved = String(fromConfig || fromEnv || '').trim();
    return resolved || null;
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
   * Abstract method: concrete domain agent returns its daily report body lines.
   * @abstract
   * @param {import('@modules/openclaw/services/OpenClawService')|null} _openClaw
   * @returns {Promise<string[]>}
   */
  async buildDailyReportLines(_openClaw) {
    throw new Error(`${this.constructor.name}.buildDailyReportLines(openClaw) must be implemented`);
  }

  /**
   * Template Method assembling header, OpenClaw runtime status, domain metrics, and PII redaction.
   * @param {{ openClaw: import('@modules/openclaw/services/OpenClawService')|null, reportDate: string }} params
   * @returns {Promise<string>}
   */
  async buildDailyReport({ openClaw, reportDate }) {
    const agentsRes = openClaw ? await this._safeFetch(() => openClaw.getDashboardAgents()) : null;
    const agentMeta = (agentsRes?.agents || []).find((a) => a.agentId === this.agentId);
    const statusLine = agentMeta
      ? `• Trạng thái: **${agentMeta.lifecycleStatus}** | Workflows: **${agentMeta.workflowCount ?? 0}** (Đang chạy: ${agentMeta.activeWorkflowCount ?? 0})`
      : '• Trạng thái: chưa kết nối được OpenClaw';

    const bodyLines = await this.buildDailyReportLines(openClaw);
    const rawReport = [
      `${this.#spec.badge} **BÁO CÁO CÔNG VIỆC NGÀY ${reportDate}**`,
      statusLine,
      ...bodyLines,
    ].join('\n');

    return PiiRedactor.redactText(rawReport).slice(0, 1900);
  }
}

module.exports = DomainAgent;
