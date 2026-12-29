'use strict';

const AgentId = require('@modules/agent/enums/agent-id.enum');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

const RndAgentSpec = Object.freeze({
  agentId: AgentId.RND,
  configKey: 'discord_channel_dan_rnd',
  envKey: 'DISCORD_CHANNEL_DAN_RND',
  badge: '🧪 **[Dan R&D]**',
  displayName: 'Dan R&D',
  allowedActions: Object.freeze([
    AiToolName.COMPANY_PRODUCTS,
    AiToolName.COMPANY_CATEGORIES,
    AiToolName.COMPANY_PRODUCT_MANAGE,
    AiToolName.COMPANY_CATEGORY_MANAGE,
    AiToolName.WEB_SEARCH,
    AiToolName.AGENT_STATUS,
    AiToolName.AGENT_TASK_ASSIGN,
    AiToolName.AGENT_GOAL_CREATE,
    AiToolName.SAVE_MEMORY,
    AiToolName.RECALL_MEMORY,
    AiToolName.DELETE_MEMORY,
  ]),
});

module.exports = RndAgentSpec;
