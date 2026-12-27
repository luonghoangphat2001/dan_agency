'use strict';

/**
 * Single OOP interface for every AgentLoop domain module.
 * Each concrete domain executor owns both execution and reply formatting
 * for its cohesive set of tools (High Cohesion, SRP, OCP).
 *
 * @abstract
 */
class BaseDomainExecutor {
  constructor() {
    if (new.target === BaseDomainExecutor) {
      throw new TypeError('Cannot instantiate abstract class BaseDomainExecutor directly');
    }
  }

  /**
   * Tool names handled by this domain executor.
   * @abstract
   * @returns {readonly string[]}
   */
  getSupportedTools() {
    throw new Error(`${this.constructor.name}.getSupportedTools() must be implemented`);
  }

  /**
   * Execute a tool call belonging to this domain.
   * @abstract
   * @param {string} toolName
   * @param {object} args
   * @param {object|null} context
   * @returns {Promise<any>}
   */
  async execute(toolName, args, context) {
    throw new Error(`${this.constructor.name}.execute(${toolName}) must be implemented`);
  }

  /**
   * Optional: format a completed tool result into a direct user-facing reply.
   * Return null to let the LLM synthesize the final response.
   * @param {string} _toolName
   * @param {object} _data
   * @returns {string|null}
   */
  format(_toolName, _data) {
    return null;
  }
}

module.exports = BaseDomainExecutor;
