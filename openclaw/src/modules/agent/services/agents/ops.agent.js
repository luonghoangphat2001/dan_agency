/**
 * @fileoverview ops.agent - Provides ops.agent functionality.
 */
'use strict';

const BaseProposalAgent = require('@modules/agent/services/agents/base-proposal.agent');
const OperationsService = require('@modules/agent/services/agents/ops/operations.service');
const AppError = require('@utils/errors/app.error');
const localization = require('@lang');

/**
 * OpsAgent
 * Manages ops agent logic.
 */
class OpsAgent extends BaseProposalAgent {
  constructor({
    readAdapter,
    writeAdapter,
    operations = new OperationsService(),
    idFactory,
    clock = () => new Date(),
  }) {
    super({
      agentId: 'dan_ops',
      proposalTypes: ['order_operations'],
      idFactory,
      clock,
    });
    this.readAdapter = readAdapter;
    this.writeAdapter = writeAdapter;
    this.operations = operations;
  }

  async execute({
    workflowId,
    orderId,
    targetStatus = null,
    reason = null,
    executeStatusChange = false,
    actionId,
    idempotencyKey,
    expectedResourceVersion,
    grantedPermissions,
    approval = null,
  }) {
    const orderResult = await this.readAdapter.getOrder(orderId);
    const order = orderResult?.data;
    if (
      !order
      || typeof order !== 'object'
      || Array.isArray(order)
      || order.id == null
      || String(order.id) !== String(orderId)
      || !Object.prototype.hasOwnProperty.call(OperationsService.ORDER_TRANSITIONS, order.status)
    ) {
      throw new AppError('SSOT returned an invalid order', 502, {
        code: 'ssot_order_invalid',
      });
    }
    const sla = this.operations.analyzeSla(order, this.clock());
    let actionPayload = null;

    if (targetStatus) {
      this.operations.assertTransition(order.status, targetStatus);
      actionPayload = {
        order_id: orderId,
        target_status: targetStatus,
        ...(reason ? { reason } : {}),
      };
    }

    const proposal = this.createProposal({
      workflowId,
      type: 'order_operations',
      summary: sla.overdue === null
        ? localization.t('agents.ops.sla_unknown_summary', { orderId })
        : sla.overdue
          ? sla.elapsed_minutes === sla.threshold_minutes
            ? localization.t('agents.ops.sla_exceeded_under_minute_summary', { orderId })
            : localization.t('agents.ops.sla_exceeded_summary', { orderId, overMinutes: sla.elapsed_minutes - sla.threshold_minutes })
          : localization.t('agents.ops.sla_within_summary', { orderId }),
      evidence: [{
        source_ref: `order:${orderId}`,
        status: order.status,
        resource_version: order.resource_version || null,
        ...sla,
      }],
      recommendations: sla.overdue
        ? [{ recommendation: 'prioritize_order', order_id: orderId }]
        : [],
      requestedActions: actionPayload
        ? [{ action: 'ops.order_status.update', payload: actionPayload }]
        : [],
    });

    if (!executeStatusChange || !actionPayload) {
      return Object.freeze({ proposal, receipt: null });
    }

    const receipt = await this.writeAdapter.updateOrderStatus(actionPayload, {
      actionId,
      idempotencyKey,
      expectedResourceVersion: expectedResourceVersion || order.resource_version,
      grantedPermissions,
      approval,
    });
    return Object.freeze({ proposal, receipt });
  }
}

module.exports = OpsAgent;
