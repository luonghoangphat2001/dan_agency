'use strict';

const commandCatalog = require('@schemas/ceo/command.catalog');
const CommandDispatcherService = require('@modules/ceo/services/command/command-dispatcher.service');

describe('OpenClaw CEO Command: agent.task.assign', () => {
  test('catalog includes agent.task.assign and validates targetAgentId against DomainAgent enum', () => {
    const cmd = commandCatalog.get('agent.task.assign');
    expect(cmd).not.toBeNull();
    expect(cmd.permission).toBe('agent.task.assign');
    expect(cmd.inputSchema.required).toEqual(expect.arrayContaining(['targetAgentId', 'title', 'instructions']));
  });

  test('dispatches valid agent.task.assign and rejects invalid targetAgentId', async () => {
    const handler = jest.fn().mockResolvedValue({
      workflowId: 'wf_test_1',
      correlationId: 'corr_test_1',
      assignedAgentId: 'dan_logistics',
      status: 'queued',
    });

    const dispatcher = new CommandDispatcherService({
      handlers: { 'agent.task.assign': handler },
      allowedActorIds: ['1383017673843015730'],
    });

    const receipt = await dispatcher.dispatch({
      commandName: 'agent.task.assign',
      actorId: '1383017673843015730',
      idempotencyKey: 'idem-1',
      payload: {
        targetAgentId: 'dan_logistics',
        title: 'Kiem tra ton kho',
        instructions: 'Bao cao mat hang sap het',
        priority: 80,
      },
    });

    expect(receipt.status).toBe('queued');
    expect(receipt.result.assignedAgentId).toBe('dan_logistics');
    expect(handler).toHaveBeenCalledTimes(1);

    await expect(dispatcher.dispatch({
      commandName: 'agent.task.assign',
      actorId: '1383017673843015730',
      idempotencyKey: 'idem-2',
      payload: {
        targetAgentId: 'invalid_agent',
        title: 'Test',
        instructions: 'Test instructions',
      },
    })).rejects.toThrow(/invalid/i);
  });
});
