'use strict';

/**
 * Raised when a request to OpenClaw fails.
 * Keeps the HTTP status and machine-readable code so callers can report the real reason.
 * The original axios error is left out on purpose: it holds the service secret in its headers.
 */
class OpenClawRequestError extends Error {
  /**
   * @param {string} message
   * @param {{ statusCode: number, code?: string }} options
   */
  constructor(message, { statusCode, code = '' }) {
    super(message);
    this.name = 'OpenClawRequestError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

module.exports = OpenClawRequestError;
