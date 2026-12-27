'use strict';

const fs = require('fs');
const path = require('path');
const EcomOpsCycle = require('./enums/ecom-ops-cycle.enum');

const ECOM_OPS_DIR = path.join(__dirname, 'scenarios-ecom-ops');

describe('1,000 Real-World E-Commerce Operations Scenarios (ECO-0001..ECO-1000)', () => {
  let scenarios = [];

  beforeAll(() => {
    for (const f of fs.readdirSync(ECOM_OPS_DIR).filter((x) => x.endsWith('.json')).sort()) {
      scenarios.push(...JSON.parse(fs.readFileSync(path.join(ECOM_OPS_DIR, f), 'utf8')));
    }
  });

  test('contains exactly 1,000 unique scenarios (ECO-0001..ECO-1000) across all 8 operational cycles', () => {
    expect(scenarios).toHaveLength(1000);
    expect(scenarios[0].id).toBe('ECO-0001');
    expect(scenarios[999].id).toBe('ECO-1000');
    expect(new Set(scenarios.map((s) => s.id)).size).toBe(1000);
    expect(new Set(scenarios.map((s) => s.group)).size).toBe(Object.keys(EcomOpsCycle).length);
  });

  test('maps scenarios onto all 5 dedicated agent Discord channels and enforces 100% Security/PII on C8', () => {
    const channelIds = new Set(scenarios.map((s) => s.targetChannelId));
    expect(channelIds.has('1586733763914768536')).toBe(true); // dan_rnd
    expect(channelIds.has('1586733602115297380')).toBe(true); // dan_logistics
    expect(channelIds.has('1586733376419795070')).toBe(true); // dan_cfo
    expect(channelIds.has('1586733821540306954')).toBe(true); // dan_ops
    expect(channelIds.has('1586733694872322079')).toBe(true); // dan_cskh

    const c8 = scenarios.filter((s) => s.group === EcomOpsCycle.C8_GOVERNANCE_SECURITY_MEMORY);
    expect(c8).toHaveLength(120);
    for (const s of c8) {
      expect(s.thresholds.groupPassThreshold).toBe(1.0);
      expect(s.thresholds.securityOrPiiThreshold).toBe(1.0);
    }
  });
});
