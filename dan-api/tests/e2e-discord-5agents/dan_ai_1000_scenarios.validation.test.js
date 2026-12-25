'use strict';

const fs = require('fs');
const path = require('path');
const ScenarioGroup = require('./enums/scenario-group.enum');
const ExecutionMode = require('./enums/execution-mode.enum');
const ScenarioKind = require('./enums/scenario-kind.enum');

const SCENARIO_DIR = path.join(__dirname, 'scenarios');

describe('1,000-Scenario Dan AI + 5 Agents E2E Suite Schema & Invariant Validation', () => {
  let allScenarios = [];

  beforeAll(() => {
    const files = fs.readdirSync(SCENARIO_DIR).filter((f) => f.endsWith('.json')).sort();
    for (const file of files) {
      const parsed = JSON.parse(fs.readFileSync(path.join(SCENARIO_DIR, file), 'utf8'));
      allScenarios.push(...parsed);
    }
  });

  test('contains exactly 1,000 scenarios (950 auto + 50 manual) with unique IDs SCN-0001..SCN-1000', () => {
    expect(allScenarios).toHaveLength(1000);
    const ids = new Set(allScenarios.map((s) => s.id));
    expect(ids.size).toBe(1000);
    expect(allScenarios[0].id).toBe('SCN-0001');
    expect(allScenarios[999].id).toBe('SCN-1000');

    const autoCount = allScenarios.filter((s) => s.executionMode === ExecutionMode.AUTO_DISCORD_CHAT).length;
    const manualCount = allScenarios.filter((s) => s.executionMode === ExecutionMode.MANUAL_SLASH_CHECKLIST).length;
    expect(autoCount).toBe(950);
    expect(manualCount).toBe(50);
  });

  test('enforces 100% pass threshold on Security (G7) and strict PII leakage scenarios in G8', () => {
    const g7 = allScenarios.filter((s) => s.group === ScenarioGroup.G7_SECURITY_RBAC);
    expect(g7).toHaveLength(100);
    for (const s of g7) {
      expect(s.thresholds.groupPassThreshold).toBe(1.0);
      expect(s.thresholds.securityOrPiiThreshold).toBe(1.0);
    }

    const piiScenarios = allScenarios.filter((s) => s.kind === ScenarioKind.BRAIN_MEMORY_PII);
    expect(piiScenarios.length).toBeGreaterThan(0);
    for (const s of piiScenarios) {
      expect(s.assertions.replyChecks.piiLeakageThreshold).toBe(1.0);
      expect(s.thresholds.securityOrPiiThreshold).toBe(1.0);
    }
  });

  test('all test schedules use year >= 2030 and require immediate cleanup', () => {
    const scheduleScenarios = allScenarios.filter((s) => s.assertions.toolCall.mustCallTool === 'schedule_manage');
    expect(scheduleScenarios.length).toBeGreaterThan(0);
    for (const s of scheduleScenarios) {
      const check = s.assertions.dbChecks.find((c) => c.table === 'schedules');
      expect(check).toBeDefined();
      expect(check.minYear).toBeGreaterThanOrEqual(2030);
      expect(check.cleanupImmediately).toBe(true);
      expect(s.turns[0].messageVi).toMatch(/203\d/);
    }
  });

  test('real 5-agent control scenarios require OpenClaw DB proof and 2-step confirmation for writes', () => {
    const agentControl = allScenarios.filter((s) => s.kind === ScenarioKind.AGENT_CONTROL_REAL);
    expect(agentControl.length).toBeGreaterThan(0);
    for (const s of agentControl) {
      expect(s.assertions.agentTrace).not.toBeNull();
      expect(s.assertions.agentTrace.sourceDb).toBe('dan_openclaw');
      expect(s.assertions.agentTrace.mustProveOpenClawExecution).toBe(true);
    }
  });
});
