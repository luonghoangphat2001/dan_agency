'use strict';

const PiiRedactor = require('@utils/PiiRedactor');

const FORBIDDEN_KEY_PATTERN = /(?:password|passwd|secret|token|api[_ -]?key|private[_ -]?key|credential)/i;

/**
 * Sanitizes memory entries before writing into ai_memories.
 * Blocks secrets/credentials and masks customer/employee PII.
 */
class MemorySanitizer {
  /**
   * Validates and sanitizes a memory key/value pair.
   * @param {{ key: string, value: string }} entry
   * @returns {{ allowed: boolean, reason?: string, key?: string, value?: string }}
   */
  static sanitize({ key, value }) {
    const rawKey = String(key || '').trim();
    const rawValue = String(value || '').trim();

    if (!rawKey || !rawValue) {
      return { allowed: false, reason: 'empty_memory_entry' };
    }

    if (FORBIDDEN_KEY_PATTERN.test(rawKey) || PiiRedactor.containsSecret(rawKey) || PiiRedactor.containsSecret(rawValue)) {
      return { allowed: false, reason: 'secret_detected' };
    }

    const sanitizedValue = PiiRedactor.redactText(rawValue);
    return {
      allowed: true,
      key: rawKey,
      value: sanitizedValue,
    };
  }
}

module.exports = MemorySanitizer;
