'use strict';

const OpenAI = require('openai');
const AIProvider = require('@services/ai/AIProvider');
const localization = require('@lang');

/**
 * OpenAI-compatible provider wrapper.
 * Supports OpenAI, Ollama, vLLM, and other OpenAI-compatible endpoints.
 */
class OpenAICompatibleProvider extends AIProvider {
  /** @type {OpenAI} */
  #client;
  /** @type {string} */
  #modelName;
  /** @type {string} */
  #providerLabel;
  #chatOptions;

  /**
   * @param {string} apiKey
   * @param {string} modelName
   * @param {string} [baseURL]
   * @param {string} [providerLabel]
   * @param {Record<string, string>} [defaultHeaders]
   */
  constructor(apiKey, modelName, baseURL, providerLabel = 'OpenAI-compatible', defaultHeaders = {}, chatOptions = {}) {
    super();
    this.#client = new OpenAI({ apiKey, baseURL: baseURL || undefined, defaultHeaders });
    this.#modelName = modelName || 'gpt-4o';
    this.#providerLabel = providerLabel;
    this.#chatOptions = chatOptions;
  }

  async chat(messages, systemPrompt, options = {}) {
    const response = await this.#client.chat.completions.create({
      model: this.#modelName,
      max_tokens: 1024,
      ...this.#chatOptions,
      ...(options.responseFormat ? { response_format: options.responseFormat } : {}),
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    });
    return {
      text:      this.#responseText(response.choices[0].message, options),
      tokensIn:  response.usage?.prompt_tokens     || 0,
      tokensOut: response.usage?.completion_tokens || 0,
    };
  }

  /**
   * Agent-mode chat with function calling.
   * @param {Array<object>} agentMessages
   * @param {string} systemPrompt
   */
  async chatWithTools(agentMessages, systemPrompt, options = {}) {
    const ToolRegistry = require('@services/ai/ToolRegistry');
    const allowed = options.allowedToolNames;
    const restricted = Array.isArray(allowed);
    const openaiTools  = ToolRegistry.forChatGPT().filter((tool) => !restricted || allowed.includes(tool.function.name));

    const openaiMessages = [{ role: 'system', content: systemPrompt }];
    for (const msg of agentMessages) {
      if (msg.role === 'user') {
        openaiMessages.push({ role: 'user', content: msg.content });
      } else if (msg.role === 'assistant') {
        openaiMessages.push({ role: 'assistant', content: msg.content });
      } else if (msg.role === 'assistant_tool_call') {
        openaiMessages.push({
          role:       'assistant',
          content:    null,
          tool_calls: msg.toolCalls.map((tc) => ({
            id:       tc.id,
            type:     'function',
            function: {
              name:      tc.name,
              arguments: JSON.stringify(tc.args),
            },
          })),
        });
      } else if (msg.role === 'tool_result') {
        for (const r of msg.results) {
          openaiMessages.push({
            role:         'tool',
            tool_call_id: r.id,
            content:      typeof r.content === 'string' ? r.content : JSON.stringify(r.content),
          });
        }
      }
    }

    const response = await this.#client.chat.completions.create({
      model:       this.#modelName,
      max_tokens:  4096,
      messages:    openaiMessages,
      ...(openaiTools.length > 0 ? { tools: openaiTools } : {}),
      ...(openaiTools.length > 0 && options.requireToolCall ? { tool_choice: 'required' } : {}),
    });

    const tokensIn  = response.usage?.prompt_tokens     || 0;
    const tokensOut = response.usage?.completion_tokens || 0;
    const message   = response.choices[0].message;

    if (message.tool_calls?.length > 0) {
      return {
        type: 'tool_calls',
        text: null,
        toolCalls: message.tool_calls.map((tc) => {
          let args = {};
          try { args = JSON.parse(tc.function.arguments); } catch (_) {}
          return { id: tc.id, name: tc.function.name, args };
        }),
        tokensIn,
        tokensOut,
      };
    }

    const text = this.#responseText(message);
    const inlineCall = this.#parseInlineToolCall(text, openaiTools);
    if (inlineCall) {
      return {
        type: 'tool_calls',
        text: null,
        toolCalls: [inlineCall],
        tokensIn,
        tokensOut,
      };
    }

    return {
      type: 'text',
      text,
      toolCalls: null,
      tokensIn,
      tokensOut,
    };
  }

  /**
   * Handles OpenAI-compatible models (e.g. NVIDIA Nemotron) that occasionally emit
   * `call: tool_name {"arg":"val"}` in text instead of structured `message.tool_calls`.
   * @param {string} text
   * @param {Array<object>} openaiTools
   * @returns {{ id: string, name: string, args: object }|null}
   */
  #parseInlineToolCall(text, openaiTools) {
    if (!openaiTools?.length || typeof text !== 'string') return null;
    const match = /^call:\s*([a-z0-9_]+)\s*(\{[\s\S]*\})?$/i.exec(text.trim());
    if (!match) return null;
    const toolName = match[1];
    const allowed = openaiTools.some((t) => t?.function?.name === toolName);
    if (!allowed) return null;
    let args = {};
    if (match[2]) {
      try { args = JSON.parse(match[2]); } catch (_) {}
    }
    return { id: `inline_${Date.now()}`, name: toolName, args };
  }

  #responseText(message, options = {}) {
    const content = message?.content;
    let text;
    if (typeof content === 'string') {
      text = content;
    } else if (Array.isArray(content)) {
      text = content.map((part) => {
        if (typeof part === 'string') return part;
        if (typeof part?.text === 'string') return part.text;
        if (typeof part?.text?.value === 'string') return part.text.value;
        return '';
      }).join('\n');
    } else if (content && typeof content === 'object' && options.responseFormat) {
      text = JSON.stringify(content);
    } else if (typeof content?.text === 'string') {
      text = content.text;
    }
    if ((!text || !text.trim()) && typeof message?.refusal === 'string') {
      text = message.refusal;
    }
    if (typeof text !== 'string' || !text.trim()) {
      throw new Error(localization.t('agent.errors.empty_model_response'));
    }
    return text.trim();
  }
}

module.exports = OpenAICompatibleProvider;
