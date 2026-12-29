'use strict';

const AgentId = require('@modules/agent/enums/agent-id.enum');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

const OpsAgentSpec = Object.freeze({
  agentId: AgentId.OPS,
  configKey: 'discord_channel_dan_ops',
  envKey: 'DISCORD_CHANNEL_DAN_OPS',
  badge: '🛠️ **[Dan Ops]**',
  displayName: 'Dan Ops',
  allowedActions: Object.freeze([
    AiToolName.COMPANY_ORDERS,
    AiToolName.COMPANY_ORDER_MANAGE,
    AiToolName.COMPANY_OPERATIONS,
    AiToolName.AGENT_STATUS,
    AiToolName.AGENT_LIFECYCLE_CONTROL,
    AiToolName.AGENT_WORKFLOW_CONTROL,
    AiToolName.AGENT_TASK_ASSIGN,
    AiToolName.AGENT_GOAL_CREATE,
    AiToolName.SAVE_MEMORY,
    AiToolName.RECALL_MEMORY,
    AiToolName.DELETE_MEMORY,
  ]),
});

module.exports = OpsAgentSpec;
