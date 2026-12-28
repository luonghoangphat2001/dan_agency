'use strict';

const AIFactory = require('@modules/ai/providers/AIFactory');
const AgentLoop = require('@modules/agent/core/AgentLoop');
const { getProviderOrder, getFallbackVersion } = require('@modules/ai/providers/ProviderCatalog');

const FATAL_PROVIDER_ERROR_TOKENS = Object.freeze([
  'quota',
  'insufficient balance',
  'billing',
  'invalid api key',
  'unauthorized',
  'access denied',
  'suspended',
  'connection error',
]);

const TRANSIENT_ERROR_TOKENS = Object.freeze([
  '429',
  'rate limit',
  'timeout',
  'timed out',
  'econnreset',
  'etimedout',
  '502',
  '503',
  '504',
  'temporarily unavailable',
]);

const CLOUDFLARE_ACCOUNT_ID_REGEX = /^[a-f0-9]{32}$/i;
const PRIMARY_RETRY_BACKOFF_MS = Number(process.env.AI_PRIMARY_RETRY_BACKOFF_MS || 2500);

/**
 * Chain-of-Responsibility runner for LLM providers.
 * Resolves configured provider order, instantiates providers via AIFactory,
 * and handles graceful fallback for both chat and AgentLoop runs.
 */
class ProviderFallbackRunner {
  /** @type {import('@modules/system/repositories/ConfigRepository')} */
  #configRepo;
  /** @type {import('@modules/agent/skills/SkillService')|null} */
  #skillService;

  /**
   * @param {import('@modules/system/repositories/ConfigRepository')} configRepo
   * @param {import('@modules/agent/skills/SkillService')|null} [skillService=null]
   */
  constructor(configRepo, skillService = null) {
    this.#configRepo = configRepo;
    this.#skillService = skillService;
  }

  /**
   * Instantiate a single AI provider by key.
   * @param {string} model
   * @returns {import('@modules/ai/interfaces/AIProvider')}
   */
  createProvider(model) {
    return AIFactory.create(model, {
      geminiModel: this.#configRepo.get('gemini_model'),
      claudeModel: this.#configRepo.get('claude_model'),
      claudeBaseUrl: this.#configRepo.get('claude_base_url'),
      chatgptModel: this.#configRepo.get('chatgpt_model'),
      kimiModel: this.#configRepo.get('kimi_model') || process.env.KIMI_MODEL,
      kimiBaseUrl: process.env.KIMI_BASE_URL,
      kimiApiKey: process.env.KIMI_API_KEY,
      deepseekModel: this.#configRepo.get('deepseek_model') || process.env.DEEPSEEK_MODEL,
      deepseekBaseUrl: process.env.DEEPSEEK_BASE_URL,
      vllmModel: this.#configRepo.get('vllm_model') || process.env.VLLM_MODEL,
      vllmBaseUrl: process.env.VLLM_BASE_URL,
      ollamaModel: this.#configRepo.get('ollama_model') || process.env.OLLAMA_MODEL,
      ollamaBaseUrl: process.env.OLLAMA_BASE_URL,
      nvidiaModel: this.#configRepo.get('nvidia_model') || process.env.NVIDIA_MODEL,
      nvidiaBaseUrl: process.env.NVIDIA_BASE_URL,
      cloudflareModel: this.#configRepo.get('cloudflare_model') || process.env.CLOUDFLARE_MODEL,
      cloudflareBaseUrl: process.env.CLOUDFLARE_BASE_URL,
    });
  }

  /**
   * Resolve a provider key to its concrete persisted model version string.
   * @param {string} providerKey
   * @returns {string}
   */
  resolveModelVersion(providerKey) {
    return getFallbackVersion(providerKey, this.#configRepo);
  }

  /**
   * Build the ordered list of configured providers starting with primaryModel.
   * @param {string} primaryModel
   * @returns {string[]}
   */
  buildOrder(primaryModel) {
    const order = [];
    const add = (key) => {
      if (!key || order.includes(key)) return;
      if (key !== primaryModel && !this.#isProviderConfigured(key)) return;
      order.push(key);
    };

    add(primaryModel);
    for (const key of getProviderOrder()) add(key);
    return order;
  }

  /**
   * Execute a chat or chatWithTools request across the fallback chain.
   * @param {'chat'|'chatWithTools'} mode
   * @param {string} primaryModel
   * @param {Array<object>} messages
   * @param {string} systemPrompt
   * @returns {Promise<{ result: any, usedProvider: string }>}
   */
  async runChat(mode, primaryModel, messages, systemPrompt) {
    let lastErr = null;
    for (const providerKey of this.buildOrder(primaryModel)) {
      try {
        const provider = this.createProvider(providerKey);
        const result = mode === 'chatWithTools'
          ? await provider.chatWithTools(messages, systemPrompt)
          : await provider.chat(messages, systemPrompt);
        return { result, usedProvider: providerKey };
      } catch (err) {
        lastErr = err;
        console.warn(`[ProviderFallbackRunner] ${mode} failed (${providerKey}): ${err.message}`);
      }
    }
    throw lastErr || new Error('No AI provider available');
  }

  /**
   * Execute an AgentLoop orchestration run across the fallback chain.
   * @param {object} params
   * @returns {Promise<{ result: object, usedProvider: string }>}
   */
  async runAgentLoop({
    primaryModel,
    messages,
    systemPrompt,
    openClawService,
    insightRepo,
    context,
    schedulerService = null,
  }) {
    let lastErr = null;
    for (const providerKey of this.buildOrder(primaryModel)) {
      const maxAttempts = providerKey === primaryModel ? 2 : 1;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const provider = this.createProvider(providerKey);
          const result = await new AgentLoop(
            provider,
            openClawService,
            insightRepo,
            schedulerService,
            this.#skillService
          ).run(messages, systemPrompt, context);
          return { result, usedProvider: providerKey };
        } catch (err) {
          lastErr = err;
          console.warn(`[ProviderFallbackRunner] agentChat failed (${providerKey}, attempt=${attempt}/${maxAttempts}):`, err?.message || err);
          if (attempt < maxAttempts && this.#isTransientError(err)) {
            await new Promise((resolve) => setTimeout(resolve, PRIMARY_RETRY_BACKOFF_MS));
            continue;
          }
          if (this.#shouldSkipProviderError(err)) break;
          break;
        }
      }
    }
    throw lastErr || new Error('No AI provider available');
  }

  #isProviderConfigured(providerKey) {
    if (providerKey === 'cloudflare') {
      const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
      const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
      const enabled = String(process.env.CLOUDFLARE_ENABLED || 'false').toLowerCase() === 'true';
      return Boolean(enabled && CLOUDFLARE_ACCOUNT_ID_REGEX.test(accountId) && apiToken);
    }
    if (providerKey === 'kimi') {
      return Boolean(
        String(process.env.KIMI_API_KEY || '').trim()
        && String(process.env.KIMI_ENABLED || 'false').toLowerCase() === 'true'
      );
    }
    if (providerKey === 'vllm') {
      return String(process.env.VLLM_ENABLED || 'false').toLowerCase() === 'true';
    }
    return true;
  }

  #isTransientError(err) {
    const text = `${err?.message || ''} ${err?.code || ''} ${err?.status || ''}`.toLowerCase();
    return TRANSIENT_ERROR_TOKENS.some((token) => text.includes(token));
  }

  #shouldSkipProviderError(err) {
    const text = `${err?.message || ''} ${err?.code || ''}`.toLowerCase();
    return FATAL_PROVIDER_ERROR_TOKENS.some((token) => text.includes(token));
  }
}

module.exports = ProviderFallbackRunner;
