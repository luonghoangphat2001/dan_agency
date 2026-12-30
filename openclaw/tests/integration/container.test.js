'use strict';

const { createControllers } = require('@bootstrap/controllers');

describe('Container DI Wiring Integration', () => {
  let dummyPool;

  beforeEach(() => {
    dummyPool = {
      getConnection: jest.fn().mockResolvedValue({
        beginTransaction: jest.fn(),
        commit: jest.fn(),
        rollback: jest.fn(),
        release: jest.fn(),
        execute: jest.fn().mockResolvedValue([[]]),
        query: jest.fn().mockResolvedValue([[]]),
      }),
      execute: jest.fn().mockResolvedValue([[]]),
      query: jest.fn().mockResolvedValue([[]]),
    };
  });

  it('initializes all controllers with proper dependency injection without throwing', () => {
    const controllers = createControllers({
      config: {
        serperApiKey: 'dummy',
        crawl4aiBaseUrl: 'http://localhost:11235',
        stagehand: {},
        orchestratorProductionEnabled: false,
        companyDashboardUrl: 'http://localhost:3000',
      },
      pool: dummyPool,
    });

    expect(controllers).toBeDefined();
    expect(controllers.web).toBeDefined();
    expect(controllers.approval).toBeDefined();
    expect(controllers.ceo).toBeDefined();
    expect(controllers.operator).toBeDefined();
    expect(controllers.dashboard).toBeDefined();
    expect(controllers.workspace).toBeDefined();
    expect(controllers.ceoPlanner).toBeDefined();
  });

  it('correctly wires ApprovalDecisionService with TransactionManager and factories', () => {
    const controllers = createControllers({
      config: {},
      pool: dummyPool,
    });

    const approvalController = controllers.approval;
    const approvalService = approvalController.approvalService;
    expect(approvalService).toBeDefined();
    expect(approvalService.transactionManager).toBeDefined();
    expect(typeof approvalService.approvalRepositoryFactory).toBe('function');
    expect(typeof approvalService.auditRepositoryFactory).toBe('function');
    expect(approvalService.allowedApproverIds.has('ceo')).toBe(true);
    expect(approvalService.allowedApproverIds.has('admin')).toBe(true);
  });

  it('records an approval with its audit event and decision journal entry', async () => {
    const execute = jest.fn(async (sql) => {
      if (sql.includes('FROM approval_requests')) {
        return [[{
          approval_id: 'apr_1',
          workflow_id: 'wfl_1',
          action_id: 'act_1',
          correlation_id: 'cor_1',
          status: 'pending',
          decision_version: 1,
          expires_at: new Date(Date.now() + 3600000).toISOString(),
          request_snapshot: '{"orderId":7}',
          policy_version: '1.0.0',
        }]];
      }
      return sql.trimStart().startsWith('SELECT') ? [[]] : [{ affectedRows: 1 }];
    });
    const connection = {
      beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn(), execute,
    };
    const controllers = createControllers({
      config: {},
      pool: { ...dummyPool, getConnection: jest.fn().mockResolvedValue(connection) },
    });

    await expect(controllers.approval.approvalService.decide({
      approvalId: 'apr_1', decision: 'approve', decisionVersion: 1, actorId: 'ceo',
    })).resolves.toMatchObject({ status: 'consumed', decision_version: 2 });

    const statements = execute.mock.calls.map(([sql]) => sql);
    expect(statements.some((sql) => sql.includes('INSERT INTO audit_events'))).toBe(true);
    expect(statements.some((sql) => sql.includes('INSERT INTO decision_journal'))).toBe(true);
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
  });

  it('correctly wires ReplayService with simulator and allowedOperatorIds', () => {
    const controllers = createControllers({
      config: {},
      pool: dummyPool,
    });

    const operatorController = controllers.operator;
    const replayService = operatorController.replayService;
    expect(replayService).toBeDefined();
    expect(replayService.simulator).toBeDefined();
    expect(typeof replayService.simulator.simulate).toBe('function');
    expect(replayService.allowedOperatorIds.has('operator')).toBe(true);
    expect(replayService.allowedOperatorIds.has('ceo')).toBe(true);
  });

  it('correctly wires CommandDispatcherService with handlers and allowedActorIds', () => {
    const controllers = createControllers({
      config: {},
      pool: dummyPool,
    });

    const ceoController = controllers.ceo;
    const dispatcher = ceoController.commandDispatcher;
    expect(dispatcher).toBeDefined();
    expect(dispatcher.allowedActorIds.has('ceo')).toBe(true);
    expect(typeof dispatcher.handlers['goal.create']).toBe('function');
    expect(typeof dispatcher.handlers['workflow.control']).toBe('function');
    expect(typeof dispatcher.handlers['approval.decide']).toBe('function');
  });
});
