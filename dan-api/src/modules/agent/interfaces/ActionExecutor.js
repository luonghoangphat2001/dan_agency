'use strict';

/**
 * Abstract OOP contract for AgentLoop domain action executors.
 * Each concrete executor owns both execution and reply formatting for its domain (SRP + OCP).
 *
 * @abstract
 */
class ActionExecutor {
  constructor() {
    if (new.target === ActionExecutor) {
      throw new TypeError('Cannot instantiate abstract class ActionExecutor directly');
    }
  }

  /**
   * Canonical action names handled by this executor.
   * @abstract
   * @returns {readonly string[]}
   */
  getSupportedActions() {
    throw new Error(`${this.constructor.name}.getSupportedActions() must be implemented`);
  }

  /**
   * Execute an action belonging to this domain.
   * @abstract
   * @param {string} actionName
   * @param {object} args
   * @param {object|null} context
   * @returns {Promise<any>}
   */
  async execute(actionName, args, context) {
    throw new Error(`${this.constructor.name}.execute(${actionName}) must be implemented`);
  }

  /**
   * Optional: format a completed action result into a direct user-facing reply.
   * @param {string} _actionName
   * @param {object} _data
   * @returns {string|null}
   */
  format(_actionName, _data) {
    return null;
  }
}

module.exports = ActionExecutor;
