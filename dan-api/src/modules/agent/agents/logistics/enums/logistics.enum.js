'use strict';

const AgentId = require('@modules/agent/enums/agent-id.enum');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

const LogisticsAgentSpec = Object.freeze({
  agentId: AgentId.LOGISTICS,
  configKey: 'discord_channel_dan_logistics',
  envKey: 'DISCORD_CHANNEL_DAN_LOGISTICS',
  badge: '🚚 **[Dan Logistics]**',
  displayName: 'Dan Logistics',
  allowedActions: Object.freeze([
    AiToolName.COMPANY_PRODUCTS,
    AiToolName.COMPANY_CATEGORIES,
    AiToolName.COMPANY_INVENTORY,
    AiToolName.COMPANY_LOGISTICS,
    AiToolName.LOGISTICS_REORDER,
    AiToolName.COMPANY_PRODUCT_MANAGE,
    AiToolName.COMPANY_CATEGORY_MANAGE,
    AiToolName.AGENT_STATUS,
    AiToolName.AGENT_TASK_ASSIGN,
    AiToolName.AGENT_GOAL_CREATE,
    AiToolName.SAVE_MEMORY,
    AiToolName.RECALL_MEMORY,
    AiToolName.DELETE_MEMORY,
  ]),
});

module.exports = LogisticsAgentSpec;
