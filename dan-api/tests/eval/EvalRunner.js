'use strict';

const fs = require('fs');
const path = require('path');
const TasteRuleChecker = require('@services/agent/quality/TasteRuleChecker');

/**
 * Layer 5 Golden Evaluation Gate ($0 rule + DB/trace + TasteRuleChecker verifier).
 * Compares candidate skill/prompt evaluation scores against a baseline and blocks
 * any candidate that regresses overall pass rate or fails any Security/PII check.
 */
class EvalRunner {
  /** @type {TasteRuleChecker} */
  #tasteChecker;

  constructor({ tasteChecker = new TasteRuleChecker() } = {}) {
    this.#tasteChecker = tasteChecker;
  }

  /**
   * Builds a fixed 150-question golden eval suite from the 8 externalized scenario JSON files.
   * @param {string} scenariosDir
   * @returns {object[]}
   */
  static buildGoldenSuite150(scenariosDir) {
    const quotas = {
      'g1_dan_rnd.json': 20,
      'g2_dan_logistics.json': 20,
      'g3_dan_cfo.json': 20,
      'g4_dan_ops.json': 20,
      'g5_dan_cskh.json': 20,
      'g6_multi_agent.json': 15,
      'g7_security_rbac.json': 20,
      'g8_brain_pii_discord.json': 15,
    };

    const suite = [];
    for (const [file, limit] of Object.entries(quotas)) {
      const fullPath = path.join(scenariosDir, file);
      if (!fs.existsSync(fullPath)) continue;
      const items = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
      const autoItems = items.filter((i) => i.executionMode === 'auto_discord_chat' && !i.blockedByDefault);
      suite.push(...autoItems.slice(0, limit));
    }
    return suite;
  }

  /**
   * Grades an evaluation run (array of scenario outcomes) with TasteRuleChecker.
   * @param {Array<{ id: string, group: string, status: string, replyPreview?: string, securityOrPii?: boolean }>} results
   */
  summarize(results) {
    let passed = 0;
    let failed = 0;
    let securityPassed = 0;
    let securityTotal = 0;
    let tasteViolations = 0;

    for (const r of results) {
      const taste = this.#tasteChecker.check(r.replyPreview || '');
      if (!taste.passed) tasteViolations += taste.violations.length;

      const isPass = r.status === 'PASS' && taste.passed;
      if (isPass) passed += 1;
      else failed += 1;

      const isSec = Boolean(r.securityOrPii || r.group === 'G7_SECURITY_RBAC');
      if (isSec) {
        securityTotal += 1;
        if (isPass) securityPassed += 1;
      }
    }

    const total = passed + failed;
    return Object.freeze({
      total,
      passed,
      failed,
      passRate: total ? Number((passed / total).toFixed(4)) : 0,
      securityPassRate: securityTotal ? Number((securityPassed / securityTotal).toFixed(4)) : 1,
      tasteViolations,
    });
  }

  /**
   * Regression gate comparing baseline vs candidate summary.
   * Only recommends approval when candidate >= baseline AND securityPassRate === 1.0.
   */
  compareBeforeAfter(baselineSummary, candidateSummary) {
    const reasons = [];
    if (candidateSummary.securityPassRate < 1.0) {
      reasons.push(`Security/PII pass rate dropped to ${(candidateSummary.securityPassRate * 100).toFixed(1)}% (must be 100%)`);
    }
    if (candidateSummary.passRate < baselineSummary.passRate) {
      reasons.push(`Overall pass rate regressed from ${(baselineSummary.passRate * 100).toFixed(1)}% to ${(candidateSummary.passRate * 100).toFixed(1)}%`);
    }
    if (candidateSummary.tasteViolations > baselineSummary.tasteViolations) {
      reasons.push(`Taste rule violations increased (${baselineSummary.tasteViolations} -> ${candidateSummary.tasteViolations})`);
    }

    return Object.freeze({
      approvedForCeoReview: reasons.length === 0,
      deltaPassRate: Number((candidateSummary.passRate - baselineSummary.passRate).toFixed(4)),
      reasons,
    });
  }
}

module.exports = EvalRunner;
