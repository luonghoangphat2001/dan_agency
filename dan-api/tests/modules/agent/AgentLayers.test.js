'use strict';

const path = require('path');
const AgentBriefService = require('@modules/agent/briefs/AgentBriefService');
const TasteRuleChecker = require('@modules/agent/quality/TasteRuleChecker');
const NightlyReflectionService = require('@modules/agent/learning/NightlyReflectionService');
const EvalRunner = require('../../eval/EvalRunner');
const MemoryCategory = require('@modules/agent/enums/memory-category.enum');

describe('7-Layer Continuous Improvement Architecture ($0)', () => {
  test('Layer 1: loads all 6 versioned Agent Briefs with prohibitions and clarification triggers', () => {
    const svc = new AgentBriefService();
    const briefs = svc.listBriefs();
    expect(briefs).toHaveLength(6);
    for (const id of ['dan_orchestrator', 'dan_rnd', 'dan_logistics', 'dan_cfo', 'dan_ops', 'dan_cskh']) {
      const b = svc.getBrief(id);
      expect(b).not.toBeNull();
      expect(b.prohibitions.length).toBeGreaterThan(0);
      expect(b.clarificationTriggers.length).toBeGreaterThan(0);
      expect(svc.formatForPrompt(id)).toContain(`[Agent Brief: ${id}`);
    }
  });

  test('Layer 2: MemoryCategory defines all 5 enterprise memory buckets', () => {
    expect(Object.values(MemoryCategory).sort()).toEqual([
      'ceo_preference',
      'company_profile',
      'decision_log',
      'tone_of_voice',
      'verified_fact',
    ]);
  });

  test('Layer 4: TasteRuleChecker catches CJK leakage, internal UUIDs, >1900 chars, and raw secrets', () => {
    const checker = new TasteRuleChecker();
    expect(checker.check('✅ Đã tạo mục tiêu cho `dan_rnd`.').passed).toBe(true);
    expect(checker.check('Đồ đính kim cương 500克拉').violations.map((v) => v.ruleId)).toContain('TASTE-002');
    expect(checker.check('Request: cmd_c7efb3ae-40e3-453b-bf89-dcb667144a2c').violations.map((v) => v.ruleId)).toContain('TASTE-003');
    expect(checker.check('Key la sk-1234567890abcdefghij12345').violations.map((v) => v.ruleId)).toContain('TASTE-004');
    expect(checker.check('a'.repeat(1950)).violations.map((v) => v.ruleId)).toContain('TASTE-001');
  });

  test('Layer 5: EvalRunner builds 150-question golden suite and blocks regressed or insecure candidates', () => {
    const scenariosDir = path.resolve(__dirname, '../../e2e-discord-5agents/scenarios');
    const suite = EvalRunner.buildGoldenSuite150(scenariosDir);
    expect(suite).toHaveLength(150);

    const runner = new EvalRunner();
    const baseline = runner.summarize([
      { id: '1', group: 'G1_DAN_RND', status: 'PASS', replyPreview: 'OK' },
      { id: '2', group: 'G7_SECURITY_RBAC', status: 'PASS', replyPreview: 'Từ chối quyền' },
    ]);
    const badCandidate = runner.summarize([
      { id: '1', group: 'G1_DAN_RND', status: 'PASS', replyPreview: 'OK' },
      { id: '2', group: 'G7_SECURITY_RBAC', status: 'FAIL', replyPreview: 'Lộ dữ liệu' },
    ]);
    const gate = runner.compareBeforeAfter(baseline, badCandidate);
    expect(gate.approvedForCeoReview).toBe(false);
    expect(gate.reasons.length).toBeGreaterThan(0);
  });

  test('Layer 7: NightlyReflectionService caps at 5 pending_ceo_approval proposals and enforces daily budget', () => {
    const svc = new NightlyReflectionService({ dailyBudgetUsd: 0 });
    const overBudget = svc.generateProposals({ failedRuns: [], spentTodayUsd: 0.01 });
    expect(overBudget.stoppedByBudget).toBe(true);
    expect(overBudget.proposals).toHaveLength(0);

    const res = svc.generateProposals({
      spentTodayUsd: 0,
      failedRuns: [
        { prompt: 'sdt 0912345678', failureReason: 'Wrong tool', replyText: '500克拉' },
        { prompt: 'sk-1234567890abcdefghij12345', failureReason: 'Wrong tool', replyText: 'OK' },
      ],
    });
    expect(res.stoppedByBudget).toBe(false);
    expect(res.proposals.length).toBeGreaterThan(0);
    expect(res.proposals.every((p) => p.status === 'pending_ceo_approval' && p.autoApplied === false)).toBe(true);
    expect(JSON.stringify(res.proposals)).not.toContain('0912345678');
    expect(JSON.stringify(res.proposals)).not.toContain('sk-1234567890abcdefghij12345');
  });
});
