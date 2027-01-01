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
  COMPANY_CATEGORIES: 'company_categories',
  COMPANY_CUSTOMERS: 'company_customers',
  COMPANY_INVENTORY: 'company_inventory',
  COMPANY_ORDERS: 'company_orders',
  OPS_ORDER_ANALYZE: 'ops_order_analyze',
  COMPANY_HRM: 'company_hrm',
  COMPANY_FINANCE: 'company_finance',
  COMPANY_LOGISTICS: 'company_logistics',
  COMPANY_OPERATIONS: 'company_operations',
  COMPANY_PRODUCT_MANAGE: 'company_product_manage',
  COMPANY_CATEGORY_MANAGE: 'company_category_manage',
  COMPANY_CUSTOMER_MANAGE: 'company_customer_manage',
  COMPANY_ORDER_MANAGE: 'company_order_manage',
  AGENT_STATUS: 'agent_status',
  AGENT_ANALYSIS_REQUEST: 'agent_analysis_request',
  AGENT_LIFECYCLE_CONTROL: 'agent_lifecycle_control',
  AGENT_TASK_ASSIGN: 'agent_task_assign',
  AGENT_GOAL_CREATE: 'agent_goal_create',
  AGENT_WORKFLOW_CONTROL: 'agent_workflow_control',
  LOGISTICS_REORDER: 'logistics_reorder',
  SCHEDULE_MANAGE: 'schedule_manage',
});

module.exports = AiToolName;
