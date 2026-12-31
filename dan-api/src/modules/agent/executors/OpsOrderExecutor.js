'use strict';

const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');
const AgentId = require('@modules/agent/enums/agent-id.enum');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

class OpsOrderExecutor extends ActionExecutor {
  constructor(openClawService) {
    super();
    this.openClawService = openClawService;
  }

  getSupportedActions() {
    return [AiToolName.OPS_ORDER_ANALYZE];
  }

  async execute(_toolName, args, context) {
    const allowed = Array.isArray(context?.allowedAgentIds) ? context.allowedAgentIds : [];
    if (context?.boundAgentId !== AgentId.OPS
      || (!context.isCeo && !allowed.includes('*') && !allowed.includes(AgentId.OPS))) {
      return JSON.stringify({ ok: false, code: 'permission_denied' });
    }
    if (typeof args?.orderId !== 'string' || !/^[1-9]\d{0,18}$/.test(args.orderId)) {
      throw new TypeError('Invalid order id');
    }
    return this.openClawService.analyzeOpsOrder(args.orderId);
  }

  format(_toolName, data) {
    const proposal = data?.proposal;
    if (!proposal || !Array.isArray(proposal.evidence) || !proposal.evidence[0]) {
      throw new Error('Invalid ops order analysis response');
    }
    return `${proposal.summary}\n\n${proposal.evidence[0].source_ref}: ${proposal.evidence[0].status}`;
  }
}

module.exports = OpsOrderExecutor;
