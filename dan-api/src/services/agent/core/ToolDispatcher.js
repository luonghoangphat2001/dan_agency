'use strict';

const BaseDomainExecutor = require('@services/agent/core/BaseDomainExecutor');

/**
 * Single registry & dispatcher for all BaseDomainExecutor modules (OCP).
 * Handles both O(1) tool execution and completed-action reply formatting.
 */
class ToolDispatcher {
  /** @type {Map<string, BaseDomainExecutor>} */
  #executors = new Map();

  /**
   * @param {BaseDomainExecutor[]} [executors=[]]
   */
  constructor(executors = []) {
    for (const executor of executors) {
      this.register(executor);
    }
  }

  /**
   * Register a domain executor for all of its supported tool names.
   * @param {BaseDomainExecutor} executor
   * @returns {this}
   */
  register(executor) {
    if (!(executor instanceof BaseDomainExecutor)) {
      throw new TypeError('Executor must extend BaseDomainExecutor');
    }
    for (const toolName of executor.getSupportedTools()) {
      this.#executors.set(toolName, executor);
    }
    return this;
  }

  /**
   * Dispatch a tool call to its registered domain executor.
   * @param {string} toolName
   * @param {object} args
   * @param {object|null} context
   * @returns {Promise<any>}
   */
  async execute(toolName, args, context) {
    const executor = this.#executors.get(toolName);
    if (!executor) {
      throw new Error(`Unknown tool: ${toolName}`);
    }
    return executor.execute(toolName, args, context);
  }

  /**
   * Format the first completed mutating tool result (or permission/confirmation block).
   * @param {Array<{ name: string, content: any }>} toolResults
   * @param {string[]} mutatingTools
   * @returns {string|null}
   */
  formatCompleted(toolResults, mutatingTools) {
    for (const item of toolResults) {
      const parsed = ToolDispatcher.#parsePayload(item.content);
      if (parsed && parsed.ok === false && parsed.code === 'permission_denied') {
        return '🔒 Bạn không có quyền thực hiện thao tác này. Dữ liệu vận hành nội bộ và lệnh điều khiển 5 agent chỉ dành cho CEO được ủy quyền.';
      }
    }

    const action = toolResults.find(({ name }) => mutatingTools.includes(name));
    if (!action) return null;

    const data = ToolDispatcher.#parsePayload(action.content);
    if (!data || data.ok === false) return null;

    if (data.pendingConfirmation && data.actionId) {
      return `⚠️ **Yêu cầu xác nhận lệnh ghi từ CEO**\n• Hành động: ${data.summary}\n• Mã xác nhận: \`${data.actionId}\` (hiệu lực 120 giây, dùng 1 lần)\n\nNhắn **tin nhắn mới**: \`đần xác nhận ${data.actionId}\` để thực thi, hoặc \`đần hủy ${data.actionId}\` để hủy.`;
    }

    const executor = this.#executors.get(action.name);
    return executor ? executor.format(action.name, data) : null;
  }

  static #parsePayload(content) {
    if (typeof content !== 'string') return content;
    try {
      return JSON.parse(content);
    } catch (_) {
      return null;
    }
  }
}

module.exports = ToolDispatcher;
