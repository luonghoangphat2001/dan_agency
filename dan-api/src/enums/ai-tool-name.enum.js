'use strict';

/**
 * Canonical tool names supported by Dan AI AgentLoop.
 * @readonly
 * @enum {string}
 */
const AiToolName = Object.freeze({
  WEB_SEARCH: 'web_search',
  WEB_CRAWL: 'web_crawl',
  HTTP_FETCH: 'http_fetch',
  BROWSER_AUTOMATE: 'browser_automate',
  SAVE_MEMORY: 'save_memory',
  RECALL_MEMORY: 'recall_memory',
  DELETE_MEMORY: 'delete_memory',
  COMPANY_DASHBOARD_METRICS: 'company_dashboard_metrics',
  COMPANY_PRODUCTS: 'company_products',
  COMPANY_INVENTORY: 'company_inventory',
  COMPANY_ORDERS: 'company_orders',
  COMPANY_HRM: 'company_hrm',
  COMPANY_FINANCE: 'company_finance',
  COMPANY_LOGISTICS: 'company_logistics',
  COMPANY_OPERATIONS: 'company_operations',
  AGENT_STATUS: 'agent_status',
  AGENT_ANALYSIS_REQUEST: 'agent_analysis_request',
  AGENT_LIFECYCLE_CONTROL: 'agent_lifecycle_control',
  AGENT_TASK_ASSIGN: 'agent_task_assign',
  AGENT_GOAL_CREATE: 'agent_goal_create',
  AGENT_WORKFLOW_CONTROL: 'agent_workflow_control',
  SCHEDULE_MANAGE: 'schedule_manage',
});

module.exports = AiToolName;
