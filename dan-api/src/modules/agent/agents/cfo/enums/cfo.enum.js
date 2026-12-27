'use strict';

const AgentId = require('@modules/agent/enums/agent-id.enum');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

const CfoAgentSpec = Object.freeze({
  agentId: AgentId.CFO,
  configKey: 'discord_channel_dan_cfo',
  envKey: 'DISCORD_CHANNEL_DAN_CFO',
  badge: '💰 **[Dan CFO]**',
  displayName: 'Dan CFO',
  allowedActions: Object.freeze([
    AiToolName.COMPANY_FINANCE,
    AiToolName.COMPANY_DASHBOARD_METRICS,
    AiToolName.AGENT_STATUS,
    AiToolName.AGENT_TASK_ASSIGN,
    AiToolName.AGENT_GOAL_CREATE,
    AiToolName.SAVE_MEMORY,
    AiToolName.RECALL_MEMORY,
    AiToolName.DELETE_MEMORY,
  ]),
});

module.exports = CfoAgentSpec;
