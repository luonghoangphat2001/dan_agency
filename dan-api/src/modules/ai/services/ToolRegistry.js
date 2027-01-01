'use strict';

const localization = require('@lang');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

/**
 * Static tool definitions for OpenClaw endpoints in each AI provider's native format.
 * Tools: web_search, web_crawl, http_fetch, browser_automate
 */
class ToolRegistry {
  /** Shared parameter definitions — one source of truth */
  static get #PARAMS() {
    return {
      web_search: {
        description: localization.t('tools.web_search.description'),
        properties: {
          query: { type: 'string', description: localization.t('tools.web_search.query') },
          num:   { type: 'number', description: localization.t('tools.web_search.num') },
        },
        required: ['query'],
      },
      web_crawl: {
        description: localization.t('tools.web_crawl.description'),
        properties: {
          url:      { type: 'string', description: localization.t('tools.web_crawl.url') },
          selector: { type: 'string', description: localization.t('tools.web_crawl.selector') },
        },
        required: ['url'],
      },
      http_fetch: {
        description: localization.t('tools.http_fetch.description'),
        properties: {
          url:     { type: 'string',  description: localization.t('tools.http_fetch.url') },
          method:  { type: 'string',  description: localization.t('tools.http_fetch.method') },
          headers: { type: 'object',  description: localization.t('tools.http_fetch.headers') },
          body:    { type: 'string',  description: localization.t('tools.http_fetch.body') },
        },
        required: ['url'],
      },
      browser_automate: {
        description: localization.t('tools.browser_automate.description'),
        properties: {
          url:   { type: 'string', description: localization.t('tools.browser_automate.url') },
          steps: {
            type: 'array',
            description: localization.t('tools.browser_automate.steps'),
            items: {
              type: 'object',
              properties: {
                action:   { type: 'string', description: localization.t('tools.browser_automate.action') },
                selector: { type: 'string', description: localization.t('tools.browser_automate.selector') },
                value:    { type: 'string', description: localization.t('tools.browser_automate.value') },
              },
              required: ['action'],
            },
          },
        },
        required: ['url', 'steps'],
      },
      save_memory: {
        description: localization.t('tools.save_memory.description'),
        properties: {
          key:    { type: 'string', description: localization.t('tools.save_memory.key') },
          value:  { type: 'string', description: localization.t('tools.save_memory.value') },
          source: { type: 'string', description: localization.t('tools.save_memory.source') },
        },
        required: ['key', 'value'],
      },
      recall_memory: {
        description: localization.t('tools.recall_memory.description'),
        properties: {},
        required: [],
      },
      delete_memory: {
        description: localization.t('tools.delete_memory.description'),
        properties: {
          key: { type: 'string', description: localization.t('tools.delete_memory.key') },
        },
        required: ['key'],
      },
      company_dashboard_metrics: {
        description: localization.t('tools.company_dashboard_metrics.description'),
        properties: {
          period: {
            type: 'string',
            description: localization.t('tools.company_dashboard_metrics.period'),
            enum: ['today', 'month', 'quarter', 'year'],
          },
        },
        required: [],
      },
      company_products: {
        description: localization.t('tools.company_products.description'),
        properties: {
          search: {
            type: 'string',
            description: localization.t('tools.company_products.search'),
          },
          perPage: {
            type: 'number',
            description: localization.t('tools.company_products.perPage'),
          },
        },
        required: [],
      },
      company_categories: {
        description: localization.t('tools.company_categories.description'),
        properties: {
          search: { type: 'string', description: localization.t('tools.company_categories.search') },
          perPage: { type: 'number', description: localization.t('tools.company_categories.perPage') },
        },
        required: [],
      },
      company_customers: {
        description: localization.t('tools.company_customers.description'),
        properties: {
          search: { type: 'string', description: localization.t('tools.company_customers.search') },
          perPage: { type: 'number', description: localization.t('tools.company_customers.perPage') },
        },
        required: [],
      },
      company_product_manage: {
        description: localization.t('tools.company_product_manage.description'),
        properties: {
          action: {
            type: 'string',
            enum: ['create', 'update', 'delete'],
            description: localization.t('tools.company_product_manage.action'),
          },
          id: { type: 'string', description: localization.t('tools.company_product_manage.id') },
          name: { type: 'string', description: localization.t('tools.company_product_manage.name') },
          price: { type: 'number', description: localization.t('tools.company_product_manage.price') },
          sku: { type: 'string', description: localization.t('tools.company_product_manage.sku') },
          qty: { type: 'number', description: localization.t('tools.company_product_manage.qty') },
          description: { type: 'string', description: localization.t('tools.company_product_manage.description_field') },
          category_id: { type: 'number', description: localization.t('tools.company_product_manage.category_id') },
          is_visible: { type: 'boolean', description: localization.t('tools.company_product_manage.is_visible') },
          reason: { type: 'string', description: localization.t('tools.company_product_manage.reason') },
        },
        required: ['action'],
      },
      company_category_manage: {
        description: localization.t('tools.company_category_manage.description'),
        properties: {
          action: {
            type: 'string',
            enum: ['create', 'update', 'delete'],
            description: localization.t('tools.company_category_manage.action'),
          },
          id: { type: 'string', description: localization.t('tools.company_category_manage.id') },
          name: { type: 'string', description: localization.t('tools.company_category_manage.name') },
          slug: { type: 'string', description: localization.t('tools.company_category_manage.slug') },
          parent_id: { type: 'number', description: localization.t('tools.company_category_manage.parent_id') },
          description: { type: 'string', description: localization.t('tools.company_category_manage.description_field') },
          is_visible: { type: 'boolean', description: localization.t('tools.company_category_manage.is_visible') },
          reason: { type: 'string', description: localization.t('tools.company_category_manage.reason') },
        },
        required: ['action'],
      },
      company_customer_manage: {
        description: localization.t('tools.company_customer_manage.description'),
        properties: {
          action: {
            type: 'string',
            enum: ['create', 'update', 'delete'],
            description: localization.t('tools.company_customer_manage.action'),
          },
          id: { type: 'string', description: localization.t('tools.company_customer_manage.id') },
          name: { type: 'string', description: localization.t('tools.company_customer_manage.name') },
          email: { type: 'string', description: localization.t('tools.company_customer_manage.email') },
          phone: { type: 'string', description: localization.t('tools.company_customer_manage.phone') },
          gender: { type: 'string', description: localization.t('tools.company_customer_manage.gender') },
          reason: { type: 'string', description: localization.t('tools.company_customer_manage.reason') },
        },
        required: ['action'],
      },
      company_order_manage: {
        description: localization.t('tools.company_order_manage.description'),
        properties: {
          action: {
            type: 'string',
            enum: ['create', 'update', 'delete'],
            description: localization.t('tools.company_order_manage.action'),
          },
          id: { type: 'string', description: localization.t('tools.company_order_manage.id') },
          customer_id: { type: 'number', description: localization.t('tools.company_order_manage.customer_id') },
          customer_email: { type: 'string', description: localization.t('tools.company_order_manage.customer_email') },
          status: {
            type: 'string',
            enum: ['pending', 'new', 'processing', 'delivering', 'completed', 'cancelled', 'refunded'],
            description: localization.t('tools.company_order_manage.status'),
          },
          internal_note: { type: 'string', description: localization.t('tools.company_order_manage.internal_note') },
          customer_notes: { type: 'string', description: localization.t('tools.company_order_manage.customer_notes') },
          reason: { type: 'string', description: localization.t('tools.company_order_manage.reason') },
          items: {
            type: 'array',
            description: localization.t('tools.company_order_manage.items'),
            items: {
              type: 'object',
              properties: {
                product_id: { type: 'number', description: localization.t('tools.company_order_manage.item_product_id') },
                sku: { type: 'string', description: localization.t('tools.company_order_manage.item_sku') },
                name: { type: 'string', description: localization.t('tools.company_product_manage.name') },
                qty: { type: 'number', description: localization.t('tools.company_order_manage.item_qty') },
                unit_price: { type: 'number', description: localization.t('tools.company_order_manage.item_unit_price') },
              },
              required: ['qty'],
            },
          },
        },
        required: ['action'],
      },
      company_inventory: {
        description: localization.t('tools.company_inventory.description'),
        properties: {
          filter: {
            type: 'string',
            description: localization.t('tools.company_inventory.filter'),
            enum: ['all', 'low_stock', 'out_of_stock', 'in_stock'],
          },
          category: { type: 'string', description: localization.t('tools.company_inventory.category') },
          search: { type: 'string', description: localization.t('tools.company_inventory.search') },
          threshold: { type: 'number', description: localization.t('tools.company_inventory.threshold') },
        },
        required: [],
      },
      company_orders: {
        description: localization.t('tools.company_orders.description'),
        properties: {
          status: { type: 'string', description: localization.t('tools.company_orders.status') },
          search: { type: 'string', description: localization.t('tools.company_orders.search') },
        },
        required: [],
      },
      ops_order_analyze: {
        description: localization.t('tools.ops_order_analyze.description'),
        properties: {
          orderId: { type: 'string', description: localization.t('tools.ops_order_analyze.orderId') },
        },
        required: ['orderId'],
      },
      company_hrm: {
        description: localization.t('tools.company_hrm.description'),
        properties: {
          section: {
            type: 'string',
            description: localization.t('tools.company_hrm.section'),
            enum: ['all', 'contracts', 'payrolls'],
          },
          month: { type: 'string', description: localization.t('tools.company_hrm.month') },
        },
        required: [],
      },
      company_finance: {
        description: localization.t('tools.company_finance.description'),
        properties: {
          status: { type: 'string', description: localization.t('tools.company_finance.status') },
          urgent_only: { type: 'boolean', description: localization.t('tools.company_finance.urgent_only') },
        },
        required: [],
      },
      company_logistics: {
        description: localization.t('tools.company_logistics.description'),
        properties: {
          status: { type: 'string', description: localization.t('tools.company_logistics.status') },
          search: { type: 'string', description: localization.t('tools.company_logistics.search') },
        },
        required: [],
      },
      logistics_reorder: {
        description: localization.t('tools.logistics_reorder.description'),
        properties: {
          productIds: {
            type: 'array',
            description: localization.t('tools.logistics_reorder.productIds'),
            items: { type: 'string' },
          },
          supplierName: { type: 'string', description: localization.t('tools.logistics_reorder.supplierName') },
          expectedDeliveryDate: { type: 'string', description: localization.t('tools.logistics_reorder.expectedDeliveryDate') },
        },
        required: ['productIds', 'supplierName', 'expectedDeliveryDate'],
      },
      company_operations: {
        description: localization.t('tools.company_operations.description'),
        properties: {
          feedbackId: { type: 'string', description: localization.t('tools.company_operations.feedbackId') },
          section: {
            type: 'string',
            description: localization.t('tools.company_operations.section'),
            enum: ['all', 'incidents', 'reviews'],
          },
          status: { type: 'string', description: localization.t('tools.company_operations.status') },
          sentiment: {
            type: 'string',
            description: localization.t('tools.company_operations.sentiment'),
            enum: ['positive', 'neutral', 'negative'],
          },
        },
        required: [],
      },
      schedule_manage: {
        description: localization.t('tools.schedule_manage.description'),
        properties: {
          operation: {
            type: 'string',
            description: localization.t('tools.schedule_manage.operation'),
            enum: ['create', 'list', 'update', 'delete'],
          },
          scheduleId: { type: 'number', description: localization.t('tools.schedule_manage.scheduleId') },
          title: { type: 'string', description: localization.t('tools.schedule_manage.title') },
          remindAt: { type: 'string', description: localization.t('tools.schedule_manage.remindAt') },
          repeatType: { type: 'string', description: localization.t('tools.schedule_manage.repeatType') },
          date: { type: 'string', description: localization.t('tools.schedule_manage.date') },
        },
        required: ['operation'],
      },
      agent_status: {
        description: localization.t('tools.agent_status.description'),
        properties: {
          agentId: {
            type: 'string',
            description: localization.t('tools.agent_status.agentId'),
            enum: ['dan_rnd', 'dan_logistics', 'dan_cfo', 'dan_ops', 'dan_cskh'],
          },
        },
        required: [],
      },
      agent_lifecycle_control: {
        description: localization.t('tools.agent_lifecycle_control.description'),
        properties: {
          agentId: {
            type: 'string',
            description: localization.t('tools.agent_lifecycle_control.agentId'),
            enum: ['dan_rnd', 'dan_logistics', 'dan_cfo', 'dan_ops', 'dan_cskh'],
          },
          toState: {
            type: 'string',
            description: localization.t('tools.agent_lifecycle_control.toState'),
            enum: ['PAUSED', 'ACTIVE'],
          },
          reason: { type: 'string', description: localization.t('tools.agent_lifecycle_control.reason') },
        },
        required: ['agentId', 'toState', 'reason'],
      },
      agent_task_assign: {
        description: localization.t('tools.agent_task_assign.description'),
        properties: {
          targetAgentId: {
            type: 'string',
            description: localization.t('tools.agent_task_assign.targetAgentId'),
            enum: ['dan_rnd', 'dan_logistics', 'dan_cfo', 'dan_ops', 'dan_cskh'],
          },
          title: { type: 'string', description: localization.t('tools.agent_task_assign.title') },
          instructions: { type: 'string', description: localization.t('tools.agent_task_assign.instructions') },
          priority: { type: 'number', description: localization.t('tools.agent_task_assign.priority') },
        },
        required: ['targetAgentId', 'title', 'instructions'],
      },
      agent_goal_create: {
        description: localization.t('tools.agent_goal_create.description'),
        properties: {
          agentId: {
            type: 'string',
            description: localization.t('tools.agent_goal_create.agentId'),
            enum: ['dan_rnd', 'dan_logistics', 'dan_cfo', 'dan_ops', 'dan_cskh'],
          },
          title: { type: 'string', description: localization.t('tools.agent_goal_create.title') },
          horizon: {
            type: 'string',
            description: localization.t('tools.agent_goal_create.horizon'),
            enum: ['week', 'month', 'quarter', 'year'],
          },
          metric: { type: 'string', description: localization.t('tools.agent_goal_create.metric') },
          targetValue: { type: 'string', description: localization.t('tools.agent_goal_create.targetValue') },
        },
        required: ['agentId', 'title', 'horizon', 'metric', 'targetValue'],
      },
      agent_workflow_control: {
        description: localization.t('tools.agent_workflow_control.description'),
        properties: {
          workflowId: { type: 'string', description: localization.t('tools.agent_workflow_control.workflowId') },
          action: {
            type: 'string',
            description: localization.t('tools.agent_workflow_control.action'),
            enum: ['pause', 'resume'],
          },
          reason: { type: 'string', description: localization.t('tools.agent_workflow_control.reason') },
        },
        required: ['workflowId', 'action', 'reason'],
      },
      agent_analysis_request: {
        description: localization.t('tools.agent_analysis_request.description'),
        properties: {
          question: { type: 'string', description: localization.t('tools.agent_analysis_request.question') },
          scope: { type: 'string', description: localization.t('tools.agent_analysis_request.scope') },
        },
        required: ['question'],
      },
    };
  }

  /**
   * Tool definitions for Gemini (functionDeclarations format).
   * @returns {Array<{name: string, description: string, parameters: object}>}
   */
  static forGemini(allowedToolNames = null) {
    return ToolRegistry.#entries(allowedToolNames).map(([name, spec]) => ({
      name,
      description: spec.description,
      parameters: {
        type: 'OBJECT',
        properties: Object.fromEntries(
          Object.entries(spec.properties).map(([k, v]) => [k, {
            type:        v.type === 'array' ? 'ARRAY' : v.type === 'object' ? 'OBJECT' : 'STRING',
            description: v.description,
            ...(v.type === 'array' ? {
              items: {
                type: v.items?.type === 'object' ? 'OBJECT' : 'STRING',
                ...(v.items?.properties ? {
                  properties: Object.fromEntries(
                    Object.entries(v.items.properties).map(([itemKey, item]) => [itemKey, {
                      type: item.type === 'object' ? 'OBJECT' : item.type === 'array' ? 'ARRAY' : 'STRING',
                      description: item.description,
                    }])
                  ),
                  required: v.items.required || [],
                } : {}),
              },
            } : {}),
          }])
        ),
        required: spec.required,
      },
    }));
  }

  /**
   * Tool definitions for Claude (tools format).
   * @returns {Array<{name: string, description: string, input_schema: object}>}
   */
  static forClaude(allowedToolNames = null) {
    return ToolRegistry.#entries(allowedToolNames).map(([name, spec]) => ({
      name,
      description: spec.description,
      input_schema: {
        type: 'object',
        properties: Object.fromEntries(
          Object.entries(spec.properties).map(([k, v]) => [k, {
            type:        v.type,
            description: v.description,
          }])
        ),
        required: spec.required,
      },
    }));
  }

  /**
   * Tool definitions for ChatGPT (tools format with type: "function").
   * @returns {Array<{type: "function", function: object}>}
   */
  static forChatGPT(allowedToolNames = null) {
    return ToolRegistry.#entries(allowedToolNames).map(([name, spec]) => ({
      type: 'function',
      function: {
        name,
        description: spec.description,
        parameters: {
          type: 'object',
          properties: Object.fromEntries(
            Object.entries(spec.properties).map(([k, v]) => [k, {
              type:        v.type,
              description: v.description,
            }])
          ),
          required: spec.required,
        },
      },
    }));
  }

  static #entries(allowedToolNames) {
    return Object.entries(ToolRegistry.#PARAMS).filter(([name]) => (
      name !== AiToolName.OPS_ORDER_ANALYZE
      || (Array.isArray(allowedToolNames) && allowedToolNames.includes(name))
    ));
  }
}

module.exports = ToolRegistry;
