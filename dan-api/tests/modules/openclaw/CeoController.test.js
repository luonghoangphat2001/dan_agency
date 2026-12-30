'use strict';

const CeoController = require('@modules/openclaw/controllers/CeoController');
const OpenClawRequestError = require('@modules/openclaw/errors/OpenClawRequestError');

describe('CeoController', () => {
  let mockDailyBriefService;
  let mockAiEngineClient;
  let mockOpenClawService;
  let controller;
  let res;

  beforeEach(() => {
    mockDailyBriefService = {
      generateDailyBrief: jest.fn().mockResolvedValue({
        success: true,
        userId: 'ceo',
        orchestration: { final_synthesis: 'Daily briefing content' },
        notificationSent: true,
      }),
    };

    mockAiEngineClient = {
      orchestrateAgent: jest.fn().mockResolvedValue({
        status: 'success',
        executive_role: 'ceo',
        final_synthesis: 'Orchestration complete',
      }),
    };

    mockOpenClawService = {
      listApprovals: jest.fn().mockResolvedValue({
        count: 1,
        items: [{
          approvalId: 'app_1',
          actionName: 'refund.request',
          agentId: 'dan_cskh',
          status: 'pending',
          decisionVersion: 2,
          riskLevel: 'high',
          requestedAt: '2026-07-25T07:00:00.000Z',
          expiresAt: '2026-07-25T09:00:00.000Z',
          requestSnapshot: { orderId: 7, amount: 900000 },
        }],
      }),
      decideApproval: jest.fn().mockResolvedValue({
        approval: { approval_id: 'app_1', status: 'consumed' },
      }),
    };

    controller = new CeoController({
      dailyBriefService: mockDailyBriefService,
      aiEngineClient: mockAiEngineClient,
      openClawService: mockOpenClawService,
    });

    res = {
      statusCode: 200,
      jsonData: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        this.jsonData = data;
        return this;
      },
    };
  });

  test('getDailyBrief calls dailyBriefService with user and notification flag', async () => {
    const req = { user: { id: 'ceo_dan' }, query: { notify: 'true' } };
    const next = jest.fn();

    await controller.getDailyBrief(req, res, next);

    expect(mockDailyBriefService.generateDailyBrief).toHaveBeenCalledWith({
      userId: 'ceo_dan',
      sendNotification: true,
    });
    expect(res.statusCode).toBe(200);
    expect(res.jsonData.success).toBe(true);
    expect(res.jsonData.message).toBe('Daily briefing generated successfully.');
  });

  test('orchestrate calls aiEngineClient with prompt and role', async () => {
    const req = {
      user: { id: 'ceo_dan' },
      body: { prompt: 'Audit financial risks', executiveRole: 'cfo' },
    };
    const next = jest.fn();

    await controller.orchestrate(req, res, next);

    expect(mockAiEngineClient.orchestrateAgent).toHaveBeenCalledWith({
      prompt: 'Audit financial risks',
      userId: 'ceo_dan',
      executiveRole: 'cfo',
    });
    expect(res.statusCode).toBe(200);
    expect(res.jsonData.success).toBe(true);
  });

  describe('CEO approvals', () => {
    const ceo = { userId: 1, username: 'dan', role: 'ceo' };
    const approveBody = {
      approvalId: 'app_1', decision: 'approve', decisionVersion: 2, reason: 'Verified KPI',
    };

    test('getExceptionInbox returns the pending approvals with the version to decide on', async () => {
      const next = jest.fn();

      await controller.getExceptionInbox({ user: ceo }, res, next);

      expect(mockOpenClawService.listApprovals).toHaveBeenCalledWith({ status: 'pending', limit: 20 });
      expect(res.statusCode).toBe(200);
      expect(res.jsonData.count).toBe(1);
      expect(res.jsonData.exceptions).toEqual([{
        id: 'app_1',
        decisionVersion: 2,
        source: 'dan_cskh',
        severity: 'high',
        title: 'refund.request',
        details: { orderId: 7, amount: 900000 },
        status: 'pending',
        createdAt: '2026-07-25T07:00:00.000Z',
        expiresAt: '2026-07-25T09:00:00.000Z',
      }]);
      expect(next).not.toHaveBeenCalled();
    });

    test('getExceptionInbox returns an empty list instead of sample data', async () => {
      mockOpenClawService.listApprovals.mockResolvedValue({ count: 0, items: [] });

      await controller.getExceptionInbox({ user: ceo }, res, jest.fn());

      expect(res.statusCode).toBe(200);
      expect(res.jsonData.exceptions).toEqual([]);
      expect(res.jsonData.count).toBe(0);
    });

    test('getExceptionInbox reports an unreachable OpenClaw instead of an empty list', async () => {
      mockOpenClawService.listApprovals.mockRejectedValue(
        new OpenClawRequestError('connect ECONNREFUSED', { statusCode: 502, code: 'openclaw_unavailable' })
      );

      await controller.getExceptionInbox({ user: ceo }, res, jest.fn());

      expect(res.statusCode).toBe(502);
      expect(res.jsonData).toMatchObject({ success: false, code: 'openclaw_unavailable' });
    });

    test('processApproval forwards the decision, its version and the approver', async () => {
      await controller.processApproval({ user: ceo, body: approveBody }, res, jest.fn());

      expect(mockOpenClawService.decideApproval).toHaveBeenCalledWith('app_1', {
        decision: 'approve',
        decisionVersion: 2,
        actorId: 'ceo',
        actorAccount: 'dan',
        reason: 'Verified KPI',
      });
      expect(res.statusCode).toBe(200);
      expect(res.jsonData.status).toBe('PROCESSED');
      expect(res.jsonData.approvalId).toBe('app_1');
    });

    test('processApproval reports the refusal of OpenClaw instead of PROCESSED', async () => {
      mockOpenClawService.decideApproval.mockRejectedValue(
        new OpenClawRequestError('Approval was already decided', {
          statusCode: 409, code: 'approval_replay_blocked',
        })
      );

      await controller.processApproval({ user: ceo, body: approveBody }, res, jest.fn());

      expect(res.statusCode).toBe(409);
      expect(res.jsonData).toEqual({
        success: false,
        ok: false,
        error: 'Approval was already decided',
        code: 'approval_replay_blocked',
      });
    });

    test.each([
      ['decision is missing', { reason: 'No decision given' }, 'INVALID_PAYLOAD'],
      ['decision is not approve or reject', { ...approveBody, decision: 'APPROVED' }, 'INVALID_DECISION'],
      ['decisionVersion is missing', { ...approveBody, decisionVersion: undefined }, 'INVALID_DECISION_VERSION'],
      ['decisionVersion is not an integer', { ...approveBody, decisionVersion: '2' }, 'INVALID_DECISION_VERSION'],
    ])('processApproval returns badRequest when %s', async (_case, body, code) => {
      await controller.processApproval({ user: ceo, body }, res, jest.fn());

      expect(res.statusCode).toBe(400);
      expect(res.jsonData.code).toBe(code);
      expect(mockOpenClawService.decideApproval).not.toHaveBeenCalled();
    });

    test('unexpected errors still go to the error handler', async () => {
      const failure = new TypeError('unexpected');
      const next = jest.fn();
      mockOpenClawService.decideApproval.mockRejectedValue(failure);

      await controller.processApproval({ user: ceo, body: approveBody }, res, next);

      expect(next).toHaveBeenCalledWith(failure);
      expect(res.jsonData).toBeNull();
    });
  });

  test('updateUserAccess validates Discord ID and updates role + allowedAgents', async () => {
    const mockUserRepo = {
      findByUsername: jest.fn().mockResolvedValue({
        id: 2,
        username: 'member1',
        role: 'user',
        discord_id: null,
        allowed_agents: [],
      }),
      findByDiscordId: jest.fn().mockResolvedValue(null),
      updateAccess: jest.fn().mockResolvedValue(undefined),
      findAll: jest.fn().mockResolvedValue([
        {
          id: 2,
          username: 'member1',
          role: 'ceo',
          discord_id: '1383017673843015730',
          allowed_agents: ['dan_rnd'],
        },
      ]),
    };

    const govController = new CeoController({
      dailyBriefService: mockDailyBriefService,
      aiEngineClient: mockAiEngineClient,
      openClawService: mockOpenClawService,
      userRepo: mockUserRepo,
    });

    const req = {
      user: { username: 'admin' },
      params: { username: 'member1' },
      body: {
        role: 'ceo',
        discordId: '1383017673843015730',
        allowedAgents: ['dan_rnd'],
      },
    };
    const next = jest.fn();

    await govController.updateUserAccess(req, res, next);

    expect(res.statusCode).toBe(200);
    expect(mockUserRepo.updateAccess).toHaveBeenCalledWith('member1', {
      role: 'ceo',
      discordId: '1383017673843015730',
      allowedAgents: ['dan_rnd'],
    });
  });

  test('updateUserAccess rejects invalid Discord ID format', async () => {
    const mockUserRepo = {
      findByUsername: jest.fn().mockResolvedValue({
        id: 2,
        username: 'member1',
        role: 'user',
        discord_id: null,
        allowed_agents: [],
      }),
    };
    const govController = new CeoController({
      dailyBriefService: mockDailyBriefService,
      aiEngineClient: mockAiEngineClient,
      openClawService: mockOpenClawService,
      userRepo: mockUserRepo,
    });

    const req = {
      user: { username: 'admin' },
      params: { username: 'member1' },
      body: { role: 'ceo', discordId: 'not-a-snowflake' },
    };

    await govController.updateUserAccess(req, res, jest.fn());
    expect(res.statusCode).toBe(400);
  });
});

