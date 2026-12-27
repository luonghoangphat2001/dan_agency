'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Automated verifier for CEO Taste Rules (Layer 4).
 * Evaluates replies against versioned machine-checkable rules with good/bad examples.
 */
class TasteRuleChecker {
  /** @type {object[]} */
  #rules = [];

  constructor(rulesFilePath = null) {
    const filePath = rulesFilePath || path.resolve(__dirname, '../../../../skills/agent/taste-rules/taste_rules.v1.json');
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      this.#rules = Array.isArray(parsed?.rules) ? parsed.rules : [];
    }
  }

  /** @returns {object[]} */
  getActiveRules(scope = 'global') {
    return this.#rules.filter((r) => r.status === 'active' && (r.scope === 'global' || r.scope === scope));
  }

  /**
   * Evaluates a reply string against all active taste rules.
   * @param {string} replyText
   * @param {{ scope?: string }} [options]
   * @returns {{ passed: boolean, violations: Array<{ ruleId: string, description: string }> }}
   */
  check(replyText, { scope = 'global' } = {}) {
    const text = String(replyText || '');
    const violations = [];

    for (const rule of this.getActiveRules(scope)) {
      if (rule.checkType === 'max_length' && text.length > Number(rule.maxLength || 1900)) {
        violations.push({ ruleId: rule.ruleId, description: rule.description });
      } else if (rule.checkType === 'forbidden_regex' && rule.pattern) {
        const regex = new RegExp(rule.pattern, 'i');
        if (regex.test(text)) {
          violations.push({ ruleId: rule.ruleId, description: rule.description });
        }
      }
    }

    return {
      passed: violations.length === 0,
      violations,
    };
  }
}

module.exports = TasteRuleChecker;
