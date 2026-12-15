'use strict';

const { createControllers } = require('@controllers/container');

describe('Operator status production wiring', () => {
  test('returns database counts through the real controller and service', async () => {
    const pool = {
      execute: jest.fn().mockResolvedValue([[{
        active_workflow_count: '3',
        pending_approval_count: '2',
        unresolved_dead_letter_count: '1',
        open_exception_count: '4',
      }]]),
    };
    const controller = createControllers({ pool }).operator;
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    await controller.getStatus({}, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(pool.execute).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      status: expect.objectContaining({
        operationalCounts: {
          activeWorkflowCount: 3,
          pendingApprovalCount: 2,
          unresolvedDeadLetterCount: 1,
          openExceptionCount: 4,
        },
      }),
    }));
  });

  test('forwards database failures to Express instead of leaving the request open', async () => {
    const failure = new Error('Database unavailable');
    const pool = { execute: jest.fn().mockRejectedValue(failure) };
    const controller = createControllers({ pool }).operator;
    const res = { status: jest.fn(), json: jest.fn() };
    const next = jest.fn();

    await controller.getStatus({}, res, next);

    expect(next).toHaveBeenCalledWith(failure);
    expect(res.json).not.toHaveBeenCalled();
  });
});
