'use strict';

/**
 * Classification of what runtime path a scenario verifies.
 * Distinguishes direct ERP read-only queries from real OpenClaw 5-agent control.
 */
const ScenarioKind = Object.freeze({
  ERP_READ_ONLY: 'erp_read_only',
  AGENT_CONTROL_REAL: 'agent_control_real',
  SECURITY_RBAC: 'security_rbac',
  BRAIN_MEMORY_PII: 'brain_memory_pii',
  DISCORD_TRANSPORT: 'discord_transport',
});

module.exports = ScenarioKind;
