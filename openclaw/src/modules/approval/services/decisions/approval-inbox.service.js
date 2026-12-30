/**
 * @fileoverview approval-inbox.service - Lists approvals that wait for a CEO decision.
 */
'use strict';

const AppError = require('@utils/errors/app.error');
const { ApprovalStatus } = require('@shared/enums');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * ApprovalInboxService
 * Read side of the approval flow: validates the query and maps rows to the API contract.
 */
class ApprovalInboxService {
  /**
   * @param {{ approvalRepository: object, clock?: () => Date }} deps
   */
  constructor({ approvalRepository, clock = () => new Date() }) {
    this.approvalRepository = approvalRepository;
    this.clock = clock;
  }

  /**
   * Lists pending approvals that have not expired.
   * @param {{ status?: string, limit?: string|number }} [query={}]
   * @returns {Promise<ReadonlyArray<object>>}
   */
  async list({ status = ApprovalStatus.PENDING, limit = DEFAULT_LIMIT } = {}) {
    if (status !== ApprovalStatus.PENDING) {
      throw new AppError(`status must be ${ApprovalStatus.PENDING}`, 400);
    }
    const parsedLimit = Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > MAX_LIMIT) {
      throw new AppError(`limit must be an integer between 1 and ${MAX_LIMIT}`, 400);
    }

    const rows = await this.approvalRepository.listPending({
      now: this.clock(),
      limit: parsedLimit,
    });
    return Object.freeze(rows.map((row) => this.#toItem(row)));
  }

  #toItem(row) {
    return Object.freeze({
      approvalId: row.approval_id,
      workflowId: row.workflow_id,
      actionId: row.action_id,
      actionName: row.action_name,
      agentId: row.assigned_agent_id,
      status: row.status,
      decisionVersion: row.decision_version,
      riskLevel: row.risk_level,
      permissionScope: row.permission_scope,
      requestedBy: row.requested_by,
      requestedAt: row.requested_at,
      expiresAt: row.expires_at,
      requestSnapshot: typeof row.request_snapshot === 'string'
        ? JSON.parse(row.request_snapshot)
        : row.request_snapshot,
    });
  }
}

module.exports = ApprovalInboxService;
