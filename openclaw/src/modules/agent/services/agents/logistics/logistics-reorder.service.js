/**
 * @fileoverview logistics-reorder.service - Runs dan_logistics for one reorder request.
 */
'use strict';

const LogisticsAgent = require('@modules/agent/services/agents/logistics.agent');
const agentRegistry = require('@modules/agent/services/agents/agent-registry');
const identifiers = require('@schemas/events/correlation');
const AppError = require('@utils/errors/app.error');
const DomainAgent = require('@modules/agent/enums/domain-agent.enum');

/** Backend refusals that the caller can act on. Any other status means the backend is unusable. */
const CALLER_STATUSES = Object.freeze([404, 409, 422, 429]);

/**
 * LogisticsReorderService
 * Gives the agent its identity, permissions and idempotency key, then runs it.
 */
class LogisticsReorderService {
  constructor({
    readAdapter,
    writeAdapter,
    agentRepository,
    agent = new LogisticsAgent({ readAdapter, writeAdapter }),
    registry = agentRegistry,
    idFactory = identifiers,
  }) {
    this.agent = agent;
    this.agentRepository = agentRepository;
    this.registry = registry;
    this.idFactory = idFactory;
  }

  /**
   * reorder - Checks the stock of the products and drafts one purchase order for the shortages.
   * Sending the same requestId again returns the first draft instead of creating another one.
   * @param {{ requestId: string, productIds: string[], supplierName: string, expectedDeliveryDate: string }} request
   * @returns {Promise<object>}
   */
  async reorder({ requestId, productIds, supplierName, expectedDeliveryDate }) {
    await this.#assertActive();

    const { permissions } = this.registry.get(DomainAgent.LOGISTICS);
    const workflowId = this.idFactory.createId('workflow');
    const { proposal, receipt } = await this.#run({
      workflowId,
      productIds,
      supplierName,
      expectedDeliveryDate,
      actionId: this.idFactory.createId('action'),
      idempotencyKey: this.idFactory.createIdempotencyKey({
        scope: DomainAgent.LOGISTICS,
        operation: 'inventory.purchase_order_draft.create',
        subject: requestId,
        payloadVersion: '1',
        payload: { productIds, supplierName, expectedDeliveryDate },
      }),
      grantedPermissions: permissions,
    });

    return Object.freeze({
      workflow_id: workflowId,
      status: receipt ? 'draft_created' : 'no_shortage',
      proposal,
      receipt,
    });
  }

  async #assertActive() {
    const state = await this.agentRepository.getLifecycleState(DomainAgent.LOGISTICS);
    if (state !== null && state !== 'ACTIVE') {
      throw new AppError(`Agent ${DomainAgent.LOGISTICS} is ${state}`, 409, {
        code: 'agent_not_active',
        lifecycle_state: state,
      });
    }
  }

  async #run(command) {
    try {
      return await this.agent.execute(command);
    } catch (error) {
      if (error instanceof AppError || !error.code) {
        throw error;
      }
      // A 401 or 403 from the backend is about our own token, not about the caller.
      const statusCode = CALLER_STATUSES.includes(error.statusCode) ? error.statusCode : 502;
      throw new AppError(error.message, statusCode, { code: error.code });
    }
  }
}

module.exports = LogisticsReorderService;
