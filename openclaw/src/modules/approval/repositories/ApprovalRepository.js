/**
 * @fileoverview ApprovalRepository - Provides approval functionality.
 */
'use strict';


const { ApprovalStatus } = require('@shared/enums');

/**
 * ApprovalRepository
 * Manages approval logic.
 */
class ApprovalRepository {
  /**
   * constructor - Executes constructor.
   * @param {*} executor - Input parameter.
   * @returns {*} Result of operation.
   */
  constructor(executor) {
    this.executor = executor;
  }

  /**
   * findByApprovalIdForUpdate - Asynchronously executes find by approval id for update.
   * @param {*} approvalId - Input parameter.
   * @returns {*} Promise resolving result.
   */
  async findByApprovalIdForUpdate(approvalId) {
    const [rows] = await this.executor.execute(
      `SELECT ar.*, w.correlation_id, w.event_id, w.policy_version
       FROM approval_requests ar
       INNER JOIN workflows w ON w.workflow_id = ar.workflow_id
       WHERE ar.approval_id = ?
       LIMIT 1 FOR UPDATE`,
      [approvalId],
    );
    return rows[0] || null;
  }

  /**
   * Lists approvals that still wait for a decision, oldest first.
   * @param {{ now: Date, limit: number }} options
   * @returns {Promise<object[]>}
   */
  async listPending({ now, limit }) {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new TypeError('limit must be a positive integer');
    }
    // MySQL 8.0 rejects a numeric bind value for LIMIT in prepared statements,
    // so the validated integer is written into the statement.
    const [rows] = await this.executor.execute(
      `SELECT ar.approval_id, ar.workflow_id, ar.action_id, ar.status,
              ar.decision_version, ar.risk_level, ar.permission_scope,
              ar.request_snapshot, ar.requested_by, ar.requested_at, ar.expires_at,
              wa.action_name, w.assigned_agent_id
       FROM approval_requests ar
       INNER JOIN workflow_actions wa ON wa.action_id = ar.action_id
       INNER JOIN workflows w ON w.workflow_id = ar.workflow_id
       WHERE ar.status = '${ApprovalStatus.PENDING}' AND ar.expires_at > ?
       ORDER BY ar.requested_at ASC
       LIMIT ${limit}`,
      [now],
    );
    return rows;
  }

  async decidePending(approvalId, {
    status,
    expectedVersion,
    actorId,
    reason,
    decidedAt,
  }) {
    const consumed = status === ApprovalStatus.CONSUMED;
    const [result] = await this.executor.execute(
      `UPDATE approval_requests
       SET status = ?, decision_version = decision_version + 1,
           decided_by = ?, decision_reason = ?, decided_at = ?,
           consumed_at = ?, consumed_by = ?
       WHERE approval_id = ? AND status = '${ApprovalStatus.PENDING}'
         AND decision_version = ? AND expires_at > ?`,
      [
        status,
        actorId,
        reason,
        decidedAt,
        consumed ? decidedAt : null,
        consumed ? actorId : null,
        approvalId,
        expectedVersion,
        decidedAt,
      ],
    );
    return result.affectedRows === 1;
  }

  /**
   * markExpired - Asynchronously executes mark expired.
   * @param {*} approvalId - Input parameter.
   * @param {*} decidedAt - Input parameter.
   * @returns {*} Promise resolving result.
   */
  async markExpired(approvalId, decidedAt) {
    const [result] = await this.executor.execute(
      `UPDATE approval_requests
       SET status = '${ApprovalStatus.EXPIRED}', decision_version = decision_version + 1,
           decided_at = ?
       WHERE approval_id = ? AND status = '${ApprovalStatus.PENDING}' AND expires_at <= ?`,
      [decidedAt, approvalId, decidedAt],
    );
    return result.affectedRows === 1;
  }
}

module.exports = ApprovalRepository;
