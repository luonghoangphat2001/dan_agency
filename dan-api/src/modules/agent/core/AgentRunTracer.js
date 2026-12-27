'use strict';

const crypto = require('crypto');
const PiiRedactor = require('@utils/PiiRedactor');

/**
 * Non-blocking audit tracer for AgentLoop runs and tool steps.
 * Redacts PII before persisting to agent_runs / agent_steps.
 */
class AgentRunTracer {
  /** @type {import('@modules/agent/repositories/AgentStateRepository')|null} */
  #stateRepo;
  /** @type {string} */
  #runId;
  /** @type {number} */
  #stepCounter = 0;

  /**
   * @param {import('@modules/agent/repositories/AgentStateRepository')|null} [stateRepo]
   */
  constructor(stateRepo = null) {
    this.#stateRepo = stateRepo;
    this.#runId = crypto.randomUUID();
  }

  /** @returns {string} */
  get runId() {
    return this.#runId;
  }

  /**
   * Start a new trace run with a fresh UUID.
   * @param {string} prompt
   * @param {object|null} context
   */
  async start(prompt, context = null) {
    this.#runId = crypto.randomUUID();
    this.#stepCounter = 0;
    if (!this.#stateRepo) return;
    try {
      await this.#stateRepo.createRun({
        id: this.#runId,
        userId: String(context?.userId || 'unknown'),
        platform: String(context?.platform || 'unknown'),
        channelId: context?.channelId ? String(context.channelId) : null,
        prompt: PiiRedactor.redactText(String(prompt || '').slice(0, 2000)),
      });
    } catch (_) { /* non-blocking trace */ }
  }

  /**
   * Record one executed tool step.
   * @param {{ toolName: string, toolInput: any, toolOutput: any, durationMs: number }} step
   */
  async recordStep({ toolName, toolInput, toolOutput, durationMs }) {
    if (!this.#stateRepo || !this.#runId) return;
    try {
      this.#stepCounter += 1;
      await this.#stateRepo.recordStep(this.#runId, {
        stepIndex: this.#stepCounter,
        toolName,
        toolInput,
        toolOutput: PiiRedactor.redactObject(toolOutput),
        durationMs,
      });
    } catch (_) { /* non-blocking trace */ }
  }

  /**
   * Mark the current run completed.
   * @param {string} status
   * @param {string|null} finalAnswer
   * @param {number} totalTokensIn
   * @param {number} totalTokensOut
   */
  async complete(status, finalAnswer, totalTokensIn = 0, totalTokensOut = 0) {
    if (!this.#stateRepo || !this.#runId) return;
    try {
      await this.#stateRepo.completeRun(this.#runId, {
        status,
        finalAnswer: finalAnswer ? PiiRedactor.redactText(String(finalAnswer).slice(0, 4000)) : null,
        totalSteps: this.#stepCounter,
        totalTokensIn: totalTokensIn || 0,
        totalTokensOut: totalTokensOut || 0,
      });
    } catch (_) { /* non-blocking trace */ }
  }
}

module.exports = AgentRunTracer;
