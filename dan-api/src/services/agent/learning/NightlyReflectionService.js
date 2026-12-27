'use strict';

const crypto = require('crypto');
const PiiRedactor = require('@utils/PiiRedactor');
const TasteRuleChecker = require('@services/agent/quality/TasteRuleChecker');

const MAX_PROPOSALS_PER_NIGHT = 5;

/**
 * Layer 7 Proactive Nightly Reflection Service.
 * Collects failed runs and taste violations, generates up to 5 sanitized learning proposals
 * with status='pending_ceo_approval' (NEVER auto-applies changes), and enforces daily cost caps.
 */
class NightlyReflectionService {
  /** @type {TasteRuleChecker} */
  #tasteChecker;
  /** @type {number} */
  #dailyBudgetUsd;

  constructor({ tasteChecker = new TasteRuleChecker(), dailyBudgetUsd = 0 } = {}) {
    this.#tasteChecker = tasteChecker;
    this.#dailyBudgetUsd = Number(dailyBudgetUsd);
  }

  /**
   * Generates sanitized learning proposals from failed runs & replies.
   * Strictly read-only proposal synthesis; applying requires explicit CEO approval.
   *
   * @param {{ failedRuns: Array<object>, spentTodayUsd?: number }} input
   * @returns {{ stoppedByBudget: boolean, proposals: Array<object>, morningDigestVi: string }}
   */
  generateProposals({ failedRuns = [], spentTodayUsd = 0 }) {
    if (this.#dailyBudgetUsd >= 0 && spentTodayUsd > this.#dailyBudgetUsd) {
      return {
        stoppedByBudget: true,
        proposals: [],
        morningDigestVi: `⚠️ **Cảnh báo trần chi phí ngày**: Đã tiêu \$${spentTodayUsd.toFixed(4)} vượt ngưỡng \$${this.#dailyBudgetUsd.toFixed(4)} — job tự học đêm đã tự dừng.`,
      };
    }

    const bucketMap = new Map();
    for (const run of failedRuns) {
      const reason = PiiRedactor.redactText(String(run.failureReason || 'unknown_failure')).slice(0, 160);
      const taste = this.#tasteChecker.check(run.replyText || '');
      const key = taste.violations.length > 0
        ? `taste:${taste.violations[0].ruleId}`
        : `failure:${reason}`;

      if (!bucketMap.has(key)) {
        bucketMap.set(key, {
          key,
          count: 0,
          targetLayer: taste.violations.length > 0 ? 'L4_TASTE_RULE' : 'L3_SKILL_OR_ROUTER',
          samplePrompt: PiiRedactor.redactText(String(run.prompt || '').slice(0, 140)),
          reason,
        });
      }
      bucketMap.get(key).count += 1;
    }

    const topBuckets = Array.from(bucketMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, MAX_PROPOSALS_PER_NIGHT);

    const proposals = topBuckets.map((b) => Object.freeze({
      proposalId: `LP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      status: 'pending_ceo_approval',
      autoApplied: false,
      targetLayer: b.targetLayer,
      occurrences: b.count,
      summaryVi: `[${b.count} lần] ${b.reason}`,
      samplePrompt: b.samplePrompt,
    }));

    const lines = proposals.length
      ? proposals.map((p) => `• \`${p.proposalId}\` (${p.targetLayer}): ${p.summaryVi}`).join('\n')
      : '• Không phát hiện cụm lỗi mới trong 24 giờ qua.';

    const morningDigestVi = [
      '🌅 **Báo cáo đề xuất bài học sáng (Chờ CEO duyệt)**',
      `• Số đề xuất mới: **${proposals.length}** (tối đa ${MAX_PROPOSALS_PER_NIGHT}, chưa tự áp dụng)`,
      `• Chi phí LLM hôm qua: **\$${Number(spentTodayUsd).toFixed(4)}** / trần **\$${this.#dailyBudgetUsd.toFixed(2)}**`,
      '',
      lines,
    ].join('\n');

    return {
      stoppedByBudget: false,
      proposals,
      morningDigestVi,
    };
  }
}

module.exports = NightlyReflectionService;
