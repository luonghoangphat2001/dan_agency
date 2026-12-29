'use strict';

const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');

/**
 * Single O(1) registry & dispatcher for all ActionExecutor modules (OCP).
 * Handles action execution, RBAC permission blocking, confirmation prompts, and reply formatting.
 */
class ActionDispatcher {
  /** @type {Map<string, ActionExecutor>} */
  #executors = new Map();

  /**
   * @param {ActionExecutor[]} [executors=[]]
   */
  constructor(executors = []) {
    for (const executor of executors) {
      this.register(executor);
    }
  }

  /**
   * Register an ActionExecutor for all of its supported action names.
   * @param {ActionExecutor} executor
   * @returns {this}
   */
  register(executor) {
    if (!(executor instanceof ActionExecutor)) {
      throw new TypeError('Executor must extend ActionExecutor');
    }
    for (const actionName of executor.getSupportedActions()) {
      this.#executors.set(actionName, executor);
    }
    return this;
  }

  /**
   * Dispatch an action call to its registered executor.
   * @param {string} actionName
   * @param {object} args
   * @param {object|null} context
   * @returns {Promise<any>}
   */
  async execute(actionName, args, context) {
    const executor = this.#executors.get(actionName);
    if (!executor) {
      throw new Error(`Unknown tool: ${actionName}`);
    }
    return executor.execute(actionName, args, context);
  }

  /**
   * Format the first completed mutating action result (or RBAC / confirmation prompt).
   * @param {Array<{ name: string, content: any }>} actionResults
   * @param {string[]} mutatingActions
   * @returns {string|null}
   */
  formatCompleted(actionResults, mutatingActions) {
    for (const item of actionResults) {
      const parsed = ActionDispatcher.#parsePayload(item.content);
      if (parsed && parsed.ok === false && parsed.code === 'permission_denied') {
        return '🔒 Bạn không có quyền thực hiện thao tác này. Dữ liệu vận hành nội bộ và lệnh điều phối agent chỉ dành cho CEO hoặc thành viên được cấp quyền cho agent tương ứng.';
      }
    }

    const action = actionResults.find(({ name }) => mutatingActions.includes(name));
    if (!action) return null;

    const data = ActionDispatcher.#parsePayload(action.content);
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

module.exports = ActionDispatcher;
