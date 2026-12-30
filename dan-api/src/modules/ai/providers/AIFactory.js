'use strict';

const GeminiProvider = require('@modules/ai/providers/GeminiProvider');
const ClaudeProvider = require('@modules/ai/providers/ClaudeProvider');
const ChatGPTProvider = require('@modules/ai/providers/ChatGPTProvider');
const OpenAICompatibleProvider = require('@modules/ai/providers/OpenAICompatibleProvider');
const CloudflareProvider = require('@modules/ai/providers/CloudflareProvider');
const FailoverAIProvider = require('@modules/ai/providers/FailoverAIProvider');
const AiProvider = require('@modules/ai/enums/ai-provider.enum');

/**
 * Factory for AI providers (Factory Pattern).
 * Centralises provider instantiation so callers never import SDK classes directly.
 * Zero || operators.
 */
class AIFactory {
  static #resolveParam(...candidates) {
    for (const val of candidates) {
      if (val !== undefined && val !== null && String(val).trim().length > 0) {
        return String(val).trim();
      }
    }
    return '';
  }

  static #resolveKeyPool(...sources) {
    const keys = [];
    for (const src of sources) {
      if (!src) continue;
      for (const token of String(src).split(/[\s,]+/)) {
        const clean = token.trim();
        if (clean && !keys.includes(clean)) {
          keys.push(clean);
        }
      }
    }
    return keys;
  }

  static #wrapWithFailover(keys, label, buildProvider) {
    if (keys.length <= 1) {
      return buildProvider(keys[0] || '');
    }
    return new FailoverAIProvider(keys.map((key) => buildProvider(key)), label);
  }

  /**
   * @param {string} providerName
   * @param {Record<string, any>} [config={}]
   * @returns {import('./AIProvider')}
   */
  static create(providerName, {
    geminiModel,
    claudeModel,
    claudeBaseUrl,
    chatgptModel,
    openaiBaseUrl,
    kimiModel,
    kimiBaseUrl,
    kimiApiKey,
    deepseekModel,
    deepseekBaseUrl,
    vllmModel,
    vllmBaseUrl,
    ollamaModel,
    ollamaBaseUrl,
    nvidiaModel,
    nvidiaBaseUrl,
    cloudflareModel,
    cloudflareBaseUrl,
  } = {}) {
    switch (providerName) {
      case AiProvider.CLAUDE: {
        const apiKey = this.#resolveParam(process.env.CLAUDE_KEY);
        const model = this.#resolveParam(claudeModel, process.env.CLAUDE_MODEL);
        const baseUrl = this.#resolveParam(
          process.env.CLAUDE_API_BASE_URL,
          process.env.CLAUDE_BASE_URL,
          claudeBaseUrl
        );
        return new ClaudeProvider(apiKey, model, baseUrl);
      }
      case AiProvider.CHATGPT:
      case AiProvider.OPENAI: {
        const apiKey = this.#resolveParam(process.env.OPENAI_KEY);
        const model = this.#resolveParam(chatgptModel, process.env.CHATGPT_MODEL);
        const baseUrl = this.#resolveParam(process.env.OPENAI_BASE_URL, openaiBaseUrl);
        return new ChatGPTProvider(apiKey, model, baseUrl);
      }
      case AiProvider.KIMI: {
        const apiKey = this.#resolveParam(process.env.KIMI_API_KEY, kimiApiKey);
        const model = this.#resolveParam(kimiModel, process.env.KIMI_MODEL);
        const baseUrl = this.#resolveParam(process.env.KIMI_BASE_URL, kimiBaseUrl);
        return new OpenAICompatibleProvider(apiKey, model, baseUrl, 'Kimi');
      }
      case AiProvider.DEEPSEEK: {
        const apiKey = this.#resolveParam(process.env.DEEPSEEK_API_KEY);
        const model = this.#resolveParam(deepseekModel, process.env.DEEPSEEK_MODEL);
        const baseUrl = this.#resolveParam(process.env.DEEPSEEK_BASE_URL, deepseekBaseUrl);
        return new OpenAICompatibleProvider(apiKey, model, baseUrl, 'DeepSeek');
      }
      case AiProvider.VLLM: {
        const apiKey = this.#resolveParam(process.env.VLLM_API_KEY);
        const model = this.#resolveParam(vllmModel, process.env.VLLM_MODEL);
        const baseUrl = this.#resolveParam(process.env.VLLM_BASE_URL, vllmBaseUrl);
        return new OpenAICompatibleProvider(apiKey, model, baseUrl, 'vLLM');
      }
      case AiProvider.OLLAMA: {
        const apiKey = this.#resolveParam(process.env.OLLAMA_API_KEY);
        const model = this.#resolveParam(ollamaModel, process.env.OLLAMA_MODEL);
        const baseUrl = this.#resolveParam(process.env.OLLAMA_BASE_URL, ollamaBaseUrl);
        return new OpenAICompatibleProvider(apiKey, model, baseUrl, 'Ollama');
      }
      case AiProvider.NVIDIA: {
        const keys = this.#resolveKeyPool(
          process.env.NVIDIA_API_KEY,
          process.env.NVIDIA_API_KEY_BACKUP,
          process.env.NVIDIA_API_KEYS,
        );
        const model = this.#resolveParam(nvidiaModel, process.env.NVIDIA_MODEL);
        const baseUrl = this.#resolveParam(process.env.NVIDIA_BASE_URL, nvidiaBaseUrl);
        const thinking = process.env.NVIDIA_CHAT_ENABLE_THINKING;
        const chatOptions = thinking === 'true' || thinking === 'false'
          ? { chat_template_kwargs: { enable_thinking: thinking === 'true' } }
          : {};
        return this.#wrapWithFailover(
          keys,
          'NVIDIA NIM',
          (key) => new OpenAICompatibleProvider(key, model, baseUrl, 'NVIDIA NIM', {}, chatOptions),
        );
      }
      case AiProvider.CLOUDFLARE: {
        const accountId = this.#resolveParam(process.env.CLOUDFLARE_ACCOUNT_ID);
        const apiKey = this.#resolveParam(process.env.CLOUDFLARE_API_TOKEN);
        const model = this.#resolveParam(cloudflareModel, process.env.CLOUDFLARE_MODEL);
        const baseUrl = this.#resolveParam(process.env.CLOUDFLARE_BASE_URL, cloudflareBaseUrl);
        return new CloudflareProvider(apiKey, accountId, model, baseUrl);
      }
      default: {
        const apiKey = this.#resolveParam(process.env.GEMINI_KEY);
        const model = this.#resolveParam(geminiModel, process.env.GEMINI_MODEL);
        return new GeminiProvider(apiKey, model);
      }
    }
  }
}

module.exports = AIFactory;
