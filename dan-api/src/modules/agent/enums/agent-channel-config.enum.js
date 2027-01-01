'use strict';

/**
 * Configuration mapping for the 5 dedicated Discord channels (1 channel = 1 agent).
 * No hardcoded Discord channel IDs; resolved dynamically from configRepo / process.env.
 */
const AgentChannelConfig = Object.freeze({
  dan_rnd: Object.freeze({
    agentId: 'dan_rnd',
    configKey: 'discord_channel_dan_rnd',
    envKey: 'DISCORD_CHANNEL_DAN_RND',
    badge: '🧪 **[Dan R&D]**',
    displayName: 'Dan R&D',
    allowedTools: Object.freeze([
      'company_products',
      'web_search',
      'agent_status',
      'agent_task_assign',
      'agent_goal_create',
      'save_memory',
      'recall_memory',
      'delete_memory',
    ]),
  }),
  dan_logistics: Object.freeze({
    agentId: 'dan_logistics',
    configKey: 'discord_channel_dan_logistics',
    envKey: 'DISCORD_CHANNEL_DAN_LOGISTICS',
    badge: '🚚 **[Dan Logistics]**',
    displayName: 'Dan Logistics',
    allowedTools: Object.freeze([
      'company_inventory',
      'company_logistics',
      'logistics_reorder',
      'agent_status',
      'agent_task_assign',
      'agent_goal_create',
      'save_memory',
      'recall_memory',
      'delete_memory',
    ]),
  }),
  dan_cfo: Object.freeze({
    agentId: 'dan_cfo',
    configKey: 'discord_channel_dan_cfo',
    envKey: 'DISCORD_CHANNEL_DAN_CFO',
    badge: '💰 **[Dan CFO]**',
    displayName: 'Dan CFO',
    allowedTools: Object.freeze([
      'company_finance',
      'company_dashboard_metrics',
      'agent_status',
      'agent_task_assign',
      'agent_goal_create',
      'save_memory',
      'recall_memory',
      'delete_memory',
    ]),
  }),
  dan_ops: Object.freeze({
    agentId: 'dan_ops',
    configKey: 'discord_channel_dan_ops',
    envKey: 'DISCORD_CHANNEL_DAN_OPS',
    badge: '🛠️ **[Dan Ops]**',
    displayName: 'Dan Ops',
    allowedTools: Object.freeze([
      'company_orders',
      // 'ops_order_analyze', // FIXME: Disabled until backend ops API is deployed and ops credentials configured
      'company_operations',
      'agent_status',
      'agent_lifecycle_control',
      'agent_workflow_control',
      'agent_task_assign',
      'agent_goal_create',
      'save_memory',
      'recall_memory',
      'delete_memory',
    ]),
  }),
  dan_cskh: Object.freeze({
    agentId: 'dan_cskh',
    configKey: 'discord_channel_dan_cskh',
    envKey: 'DISCORD_CHANNEL_DAN_CSKH',
    badge: '🎧 **[Dan CSKH]**',
    displayName: 'Dan CSKH',
    allowedTools: Object.freeze([
      'company_operations',
      'schedule_manage',
      'agent_status',
      'agent_task_assign',
      'agent_goal_create',
      'save_memory',
      'recall_memory',
      'delete_memory',
    ]),
  }),
});

module.exports = AgentChannelConfig;
