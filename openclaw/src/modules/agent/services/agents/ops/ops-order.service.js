'use strict';

const OpsAgent = require('@modules/agent/services/agents/ops.agent');
const DomainAgent = require('@modules/agent/enums/domain-agent.enum');
const identifiers = require('@schemas/events/correlation');
const AppError = require('@utils/errors/app.error');

class OpsOrderService {
  constructor({ readAdapter, agentRepository }) {
    this.agent = new OpsAgent({ readAdapter });
    this.agentRepository = agentRepository;
  }

  async analyze(orderId) {
    const state = await this.agentRepository.getLifecycleState(DomainAgent.OPS);
    if (state !== null && state !== 'ACTIVE') {
      throw new AppError(`Agent ${DomainAgent.OPS} is ${state}`, 409, {
        code: 'agent_not_active',
        lifecycle_state: state,
      });
    }

    try {
      return await this.agent.execute({
        workflowId: identifiers.createId('workflow'),
        orderId,
      });
    } catch (error) {
      if (error instanceof AppError || !error.code) throw error;
      const status = [404, 409, 422, 429].includes(error.statusCode) ? error.statusCode : 502;
      throw new AppError(error.message, status, { code: error.code });
    }
  }
}

module.exports = OpsOrderService;
