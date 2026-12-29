'use strict';

const AgentId = require('@modules/agent/enums/agent-id.enum');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

/**
 * Maps core ERP resources to the department agents authorized to read/mutate them.
 * CEOs (isCeo === true or allowedAgentIds includes '*') always have full access.
 * @readonly
 */
const ERP_RESOURCE_AGENT_SCOPES = Object.freeze({
  products: Object.freeze([AgentId.LOGISTICS, AgentId.RND]),
  categories: Object.freeze([AgentId.LOGISTICS, AgentId.RND]),
  customers: Object.freeze([AgentId.CSKH]),
  orders: Object.freeze([AgentId.OPS, AgentId.CSKH]),
  inventory: Object.freeze([AgentId.LOGISTICS, AgentId.OPS]),
  finance: Object.freeze([AgentId.CFO]),
  logistics: Object.freeze([AgentId.LOGISTICS]),
  operations: Object.freeze([AgentId.OPS, AgentId.CSKH]),
  metrics: Object.freeze([AgentId.CFO, AgentId.OPS]),
  hrm: Object.freeze([AgentId.CFO]),
});

/**
 * Maps ERP write tool names to their canonical OpenClaw/ECM resource name.
 * @readonly
 */
const ERP_WRITE_TOOL_RESOURCE = Object.freeze({
  [AiToolName.COMPANY_PRODUCT_MANAGE]: 'products',
  [AiToolName.COMPANY_CATEGORY_MANAGE]: 'categories',
  [AiToolName.COMPANY_CUSTOMER_MANAGE]: 'customers',
  [AiToolName.COMPANY_ORDER_MANAGE]: 'orders',
});

/**
 * Supported CRUD operations for ERP write tools.
 * @readonly
 */
const ErpMutationAction = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
});

/**
 * Determine whether the caller context is permitted to access or mutate a given ERP resource.
 * @param {object|null} context
 * @param {string} resource
 * @returns {boolean}
 */
function canAccessErpResource(context, resource) {
  if (!context) return false;
  if (context.isCeo) return true;

  const allowed = Array.isArray(context.allowedAgentIds) ? context.allowedAgentIds : [];
  if (allowed.includes('*')) return true;

  const requiredAgents = ERP_RESOURCE_AGENT_SCOPES[resource];
  if (!requiredAgents) return false;

  return allowed.some((agentId) => requiredAgents.includes(String(agentId)));
}

module.exports = Object.freeze({
  ERP_RESOURCE_AGENT_SCOPES,
  ERP_WRITE_TOOL_RESOURCE,
  ErpMutationAction,
  canAccessErpResource,
});
