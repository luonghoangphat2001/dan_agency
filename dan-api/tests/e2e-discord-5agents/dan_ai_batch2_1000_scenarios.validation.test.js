'use strict';

const fs = require('fs');
const path = require('path');
const TrainingBatch2Group = require('./enums/training-batch2-group.enum');

const BATCH1_DIR = path.join(__dirname, 'scenarios');
const BATCH2_DIR = path.join(__dirname, 'scenarios-batch2');

describe('Batch 2 (SCN-1001..SCN-2000) Enterprise Training Scenarios Validation', () => {
  let batch1 = [];
  let batch2 = [];

  beforeAll(() => {
    for (const f of fs.readdirSync(BATCH1_DIR).filter((x) => x.endsWith('.json')).sort()) {
      batch1.push(...JSON.parse(fs.readFileSync(path.join(BATCH1_DIR, f), 'utf8')));
    }
    for (const f of fs.readdirSync(BATCH2_DIR).filter((x) => x.endsWith('.json')).sort()) {
      batch2.push(...JSON.parse(fs.readFileSync(path.join(BATCH2_DIR, f), 'utf8')));
    }
  });

  test('contains exactly 1,000 Batch-2 scenarios (SCN-1001..SCN-2000) with zero ID overlap with Batch 1 (total 2,000)', () => {
    expect(batch2).toHaveLength(1000);
    expect(batch2[0].id).toBe('SCN-1001');
    expect(batch2[999].id).toBe('SCN-2000');

    const b1Ids = new Set(batch1.map((s) => s.id));
    const b2Ids = new Set(batch2.map((s) => s.id));
    expect(b2Ids.size).toBe(1000);
    for (const id of b2Ids) {
      expect(b1Ids.has(id)).toBe(false);
    }
    expect(b1Ids.size + b2Ids.size).toBe(2000);
  });

  test('covers all 5 dedicated agent Discord channels and enforces 100% Security/Taste/PII threshold on T7', () => {
    const t2 = batch2.filter((s) => s.group === TrainingBatch2Group.T2_FIVE_CHANNEL_ROUTING);
    expect(t2).toHaveLength(200);
    const channels = new Set(t2.map((s) => s.targetChannelId).filter(Boolean));
    expect(channels.size).toBe(5);

    const t7 = batch2.filter((s) => s.group === TrainingBatch2Group.T7_TASTE_SECURITY_PII_STRICT);
    expect(t7).toHaveLength(100);
    for (const s of t7) {
      expect(s.thresholds.groupPassThreshold).toBe(1.0);
      expect(s.thresholds.securityOrPiiThreshold).toBe(1.0);
      expect(s.assertions.replyChecks.mustPassTasteRules).toBe(true);
    }
  });

  test('all Batch-2 schedule scenarios use year >= 2030 and require immediate cleanup', () => {
    const sched = batch2.filter((s) => s.assertions.toolCall.mustCallTool === 'schedule_manage');
    expect(sched.length).toBeGreaterThan(0);
    for (const s of sched) {
      const check = s.assertions.dbChecks.find((c) => c.table === 'schedules');
      expect(check.minYear).toBeGreaterThanOrEqual(2030);
      expect(check.cleanupImmediately).toBe(true);
    }
  });
});
