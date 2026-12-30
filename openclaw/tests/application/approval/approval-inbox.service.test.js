'use strict';

const ApprovalInboxService = require('@modules/approval/services/decisions/approval-inbox.service');

const NOW = new Date('2026-07-25T08:00:00.000Z');
const ROW = Object.freeze({
  approval_id: 'apr_1',
  workflow_id: 'wfl_1',
  action_id: 'act_1',
  action_name: 'refund.request',
  assigned_agent_id: 'dan_cskh',
  status: 'pending',
  decision_version: 3,
  risk_level: 'high',
  permission_scope: 'refund.write',
  requested_by: 'dan_cskh',
  requested_at: '2026-07-25T07:00:00.000Z',
  expires_at: '2026-07-25T09:00:00.000Z',
  request_snapshot: '{"orderId":7,"amount":900000}',
});

function createService(rows = [ROW]) {
  const approvalRepository = { listPending: jest.fn().mockResolvedValue(rows) };
  const service = new ApprovalInboxService({ approvalRepository, clock: () => NOW });
  return { service, approvalRepository };
}

describe('ApprovalInboxService', () => {
  test('returns the version the caller must send back with its decision', async () => {
    const { service, approvalRepository } = createService();

    await expect(service.list()).resolves.toEqual([{
      approvalId: 'apr_1',
      workflowId: 'wfl_1',
      actionId: 'act_1',
      actionName: 'refund.request',
      agentId: 'dan_cskh',
      status: 'pending',
      decisionVersion: 3,
      riskLevel: 'high',
      permissionScope: 'refund.write',
      requestedBy: 'dan_cskh',
      requestedAt: '2026-07-25T07:00:00.000Z',
      expiresAt: '2026-07-25T09:00:00.000Z',
      requestSnapshot: { orderId: 7, amount: 900000 },
    }]);
    expect(approvalRepository.listPending).toHaveBeenCalledWith({ now: NOW, limit: 20 });
  });

  test('accepts the limit as a query string and a snapshot that is already parsed', async () => {
    const { service, approvalRepository } = createService([
      { ...ROW, request_snapshot: { orderId: 7 } },
    ]);

    const [item] = await service.list({ status: 'pending', limit: '5' });

    expect(item.requestSnapshot).toEqual({ orderId: 7 });
    expect(approvalRepository.listPending).toHaveBeenCalledWith({ now: NOW, limit: 5 });
  });

  test.each([['0'], ['101'], ['abc'], ['1.5'], ['']])('rejects limit %p', async (limit) => {
    const { service, approvalRepository } = createService();

    await expect(service.list({ limit })).rejects.toMatchObject({ statusCode: 400 });
    expect(approvalRepository.listPending).not.toHaveBeenCalled();
  });

  test('rejects a status other than pending', async () => {
    const { service } = createService();

    await expect(service.list({ status: 'consumed' })).rejects.toMatchObject({ statusCode: 400 });
  });
});
