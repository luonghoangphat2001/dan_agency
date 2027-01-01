'use strict';

const OpsAgent = require('@modules/agent/services/agents/ops.agent');

describe('dan_ops', () => {
  function setup(order) {
    const readAdapter = {
      getOrder: jest.fn().mockResolvedValue({ data: order }),
    };
    const writeAdapter = {
      updateOrderStatus: jest.fn().mockResolvedValue({ status: 'completed' }),
    };
    return {
      writeAdapter,
      agent: new OpsAgent({
        readAdapter,
        writeAdapter,
        idFactory: { createId: () => 'prp_1' },
        clock: () => new Date('2026-07-25T01:00:00.000Z'),
      }),
    };
  }

  it('raises an SLA proposal for delayed orders', async () => {
    const fixture = setup({
      id: 1,
      status: 'processing',
      status_updated_at: '2026-07-25T00:00:00.000Z',
      resource_version: 'v3',
    });

    await expect(fixture.agent.execute({
      workflowId: 'wf_1',
      orderId: 1,
    })).resolves.toMatchObject({
      proposal: {
        agent_id: 'dan_ops',
        summary: 'Đơn 1 vượt SLA 30 phút',
        evidence: [{
          overdue: true,
          elapsed_minutes: 60,
          threshold_minutes: 30,
        }],
      },
      receipt: null,
    });
  });

  it('rejects status transitions outside the deterministic allowlist', async () => {
    const fixture = setup({
      id: 1,
      status: 'pending',
      updated_at: '2026-07-25T00:59:00.000Z',
    });

    await expect(fixture.agent.execute({
      workflowId: 'wf_1',
      orderId: 1,
      targetStatus: 'delivering',
      executeStatusChange: true,
    })).rejects.toMatchObject({ code: 'order_status_transition_invalid' });
    expect(fixture.writeAdapter.updateOrderStatus).not.toHaveBeenCalled();
  });

  it.each([
    null,
    { status: 'pending_approval', message: 'Action pending approval' },
    { id: 2, status: 'processing' },
    { id: 1, status: 'unrecognized' },
  ])('rejects an invalid order response without writing', async (order) => {
    const fixture = setup(order);
    await expect(fixture.agent.execute({
      workflowId: 'wf_1',
      orderId: 1,
      targetStatus: 'delivering',
      executeStatusChange: true,
    })).rejects.toMatchObject({
      statusCode: 502,
      details: { code: 'ssot_order_invalid' },
    });
    expect(fixture.writeAdapter.updateOrderStatus).not.toHaveBeenCalled();
  });

  it.each([
    [{ status: 'processing' }, 'Missing status timestamp for SLA calculation'],
    [{ status: 'processing', updated_at: '2026-07-25T00:59:00Z' }, 'Missing status timestamp for SLA calculation'],
    [{ status: 'processing', status_updated_at: 'invalid' }, 'Invalid date format: invalid'],
    [{ status: 'processing', status_updated_at: '2026-07-25T02:00:00Z' }, 'Status timestamp is in the future'],
    [{ status: 'completed', updated_at: '2026-07-25T00:00:00Z' }, 'No SLA threshold for order status'],
  ])('does not claim an unknown SLA is within target', async (order, warning) => {
    const fixture = setup({ id: 1, ...order });
    const { proposal } = await fixture.agent.execute({ workflowId: 'wf_1', orderId: 1 });
    expect(proposal.summary).toBe('Không thể xác định SLA của đơn 1');
    expect(proposal.evidence[0]).toMatchObject({
      overdue: null,
      elapsed_minutes: null,
      warning,
    });

    expect(proposal.recommendations).toEqual([]);
  });

  it.each([
    ['2026-07-25T00:55:00.000Z', false],
    ['2026-07-25T00:54:59.999Z', true],
  ])('checks the exact SLA boundary for %s', async (statusUpdatedAt, overdue) => {
    const fixture = setup({ id: 1, status: 'pending', status_updated_at: statusUpdatedAt });
    const { proposal } = await fixture.agent.execute({ workflowId: 'wf_1', orderId: 1 });
    expect(proposal.evidence[0].overdue).toBe(overdue);
    if (overdue) expect(proposal.summary).toBe('Đơn 1 vượt SLA dưới 1 phút');
  });

  it('preserves the pending to processing transition', async () => {
    const fixture = setup({
      id: 1,
      status: 'pending',
      updated_at: '2026-07-25T00:59:00.000Z',
    });
    const { proposal } = await fixture.agent.execute({
      workflowId: 'wf_1',
      orderId: 1,
      targetStatus: 'processing',
    });
    expect(proposal.requested_actions[0].payload.target_status).toBe('processing');
  });

  it('executes an allowed transition only through the guarded adapter', async () => {
    const fixture = setup({
      id: 1,
      status: 'processing',
      updated_at: '2026-07-25T00:50:00.000Z',
      resource_version: 'v3',
    });

    await expect(fixture.agent.execute({
      workflowId: 'wf_1',
      orderId: 1,
      targetStatus: 'delivering',
      executeStatusChange: true,
      reason: 'Ready for delivery',
      actionId: 'act_1',
      idempotencyKey: 'idem_1',
      grantedPermissions: ['order_status.update'],
    })).resolves.toMatchObject({
      receipt: { status: 'completed' },
    });
    expect(fixture.writeAdapter.updateOrderStatus).toHaveBeenCalledWith(
      {
        order_id: 1,
        target_status: 'delivering',
        reason: 'Ready for delivery',
      },
      expect.objectContaining({
        actionId: 'act_1',
        expectedResourceVersion: 'v3',
      }),
    );
  });
});
