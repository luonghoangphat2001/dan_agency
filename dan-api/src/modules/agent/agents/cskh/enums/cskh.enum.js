'use strict';

const AgentId = require('@modules/agent/enums/agent-id.enum');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

const CskhAgentSpec = Object.freeze({
  agentId: AgentId.CSKH,
  configKey: 'discord_channel_dan_cskh',
  envKey: 'DISCORD_CHANNEL_DAN_CSKH',
  badge: '🎧 **[Dan CSKH]**',
  displayName: 'Dan CSKH',
  allowedActions: Object.freeze([
    AiToolName.COMPANY_CUSTOMERS,
    AiToolName.COMPANY_ORDERS,
    AiToolName.COMPANY_CUSTOMER_MANAGE,
    AiToolName.COMPANY_ORDER_MANAGE,
    AiToolName.COMPANY_OPERATIONS,
    AiToolName.SCHEDULE_MANAGE,
    AiToolName.AGENT_STATUS,
    AiToolName.AGENT_TASK_ASSIGN,
    AiToolName.AGENT_GOAL_CREATE,
    AiToolName.SAVE_MEMORY,
    AiToolName.RECALL_MEMORY,
    AiToolName.DELETE_MEMORY,
  ]),
});

module.exports = CskhAgentSpec;
