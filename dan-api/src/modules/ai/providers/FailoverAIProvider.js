'use strict';

const AIProvider = require('@modules/ai/interfaces/AIProvider');

/**
 * OOP Decorator (SRP/OCP) that wraps an ordered list of AIProvider instances
 * (e.g. primary + backup API keys) and transparently fails over to the next
 * provider when a rate-limit, quota, auth, or upstream 5xx error occurs.
 */
class FailoverAIProvider extends AIProvider {
  /** @type {AIProvider[]} */
  #providers;
  /** @type {string} */
  #label;

  /**
   * @param {AIProvider[]} providers Ordered list of [primary, ...backups]
   * @param {string} [label='AIProvider']
   */
  constructor(providers, label = 'AIProvider') {
    super();
    if (!Array.isArray(providers) || providers.length === 0) {
      throw new TypeError('FailoverAIProvider requires at least one AIProvider instance');
    }
    this.#providers = [...providers];
    this.#label = label;
  }

  async chat(messages, systemPrompt, options = {}) {
    return this.#executeWithFailover((provider) => provider.chat(messages, systemPrompt, options));
  }

  async chatWithTools(agentMessages, systemPrompt, options = {}) {
    return this.#executeWithFailover((provider) => provider.chatWithTools(agentMessages, systemPrompt, options));
  }

  async #executeWithFailover(invoke) {
    let lastError = null;
    for (let i = 0; i < this.#providers.length; i++) {
      try {
        return await invoke(this.#providers[i]);
      } catch (err) {
        lastError = err;
        const hasBackup = i < this.#providers.length - 1;
        if (hasBackup && FailoverAIProvider.#isFailoverError(err)) {
          const status = err?.status || err?.statusCode || err?.response?.status || 'err';
          console.warn(`[${this.#label}] Key #${i + 1} failed (${status}), failing over to backup key #${i + 2}`);
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  }

  static #isFailoverError(err) {
    const status = Number(err?.status || err?.statusCode || err?.response?.status || 0);
    if (status === 429 || status === 401 || status === 402 || status === 403 || status >= 500) {
      return true;
    }
    const msg = String(err?.message || '').toLowerCase();
    return msg.includes('429') || msg.includes('rate limit') || msg.includes('quota') || msg.includes('credits');
  }
}

module.exports = FailoverAIProvider;
