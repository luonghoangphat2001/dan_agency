'use strict';

const OperatorAuthorizer = require('@modules/ai/services/OperatorAuthorizer');
const AgentControlExecutor = require('@modules/agent/executors/AgentControlExecutor');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const AgentId = require('@modules/agent/enums/agent-id.enum');
const UserRole = require('@modules/auth/enums/user-role.enum');

describe('OperatorAuthorizer (CEO & per-agent Discord permissions)', () => {
  test('grants CEO access to Discord ID linked to a CEO account in UserRepository', async () => {
    const configRepo = {
      get: jest.fn().mockReturnValue(''),
      refreshIfNeeded: jest.fn().mockResolvedValue(undefined),
    };
    const userRepo = {
      findByDiscordId: jest.fn().mockResolvedValue({
        username: 'boss',
        role: UserRole.CEO,
        discord_id: '1383017673843015730',
        allowed_agents: [],
      }),
    };

    const authorizer = new OperatorAuthorizer(configRepo, {}, userRepo);
    const access = await authorizer.resolveAccess('1383017673843015730', 'discord', { boundAgentId: AgentId.CFO });

    expect(access).toEqual({
      isCeo: true,
      authorizedOperator: true,
      allowedAgentIds: ['*'],
      userRole: UserRole.CEO,
      username: 'boss',
    });
    expect(await authorizer.isCeoUser('1383017673843015730', 'discord')).toBe(true);
  });

  test('grants per-agent coordinator access only for assigned agents', async () => {
    const configRepo = {
      get: jest.fn().mockReturnValue(''),
      refreshIfNeeded: jest.fn().mockResolvedValue(undefined),
    };
    const userRepo = {
      findByDiscordId: jest.fn().mockResolvedValue({
        username: 'lead_rnd',
        role: UserRole.USER,
        discord_id: '1383017673843015731',
        allowed_agents: [AgentId.RND, AgentId.OPS],
      }),
    };

    const authorizer = new OperatorAuthorizer(configRepo, {}, userRepo);

    const rndAccess = await authorizer.resolveAccess('1383017673843015731', 'discord', { boundAgentId: AgentId.RND });
    expect(rndAccess.isCeo).toBe(false);
    expect(rndAccess.authorizedOperator).toBe(true);
    expect(rndAccess.allowedAgentIds).toEqual([AgentId.RND, AgentId.OPS]);

    const cfoAccess = await authorizer.resolveAccess('1383017673843015731', 'discord', { boundAgentId: AgentId.CFO });
    expect(cfoAccess.isCeo).toBe(false);
    expect(cfoAccess.authorizedOperator).toBe(false);
    expect(cfoAccess.allowedAgentIds).toEqual([AgentId.RND, AgentId.OPS]);
  });

  test('denies unlinked Discord user without CEO config ID', async () => {
    const configRepo = { get: jest.fn().mockReturnValue(''), refreshIfNeeded: jest.fn().mockResolvedValue(undefined) };
    const userRepo = { findByDiscordId: jest.fn().mockResolvedValue(null) };
    const authorizer = new OperatorAuthorizer(configRepo, {}, userRepo);

    const access = await authorizer.resolveAccess('999999999999999999', 'discord', { boundAgentId: AgentId.RND });
    expect(access.isCeo).toBe(false);
    expect(access.authorizedOperator).toBe(false);
    expect(access.allowedAgentIds).toEqual([]);
  });

  test('grants CEO access to authenticated web user with CEO role in UserRepository', async () => {
    const configRepo = { get: jest.fn().mockReturnValue('') };
    const userRepo = {
      findById: jest.fn().mockResolvedValue({
        id: 1,
        username: 'ADMIN',
        role: UserRole.CEO,
        allowed_agents: [],
      }),
    };
    const authorizer = new OperatorAuthorizer(configRepo, {}, userRepo);

    const access = await authorizer.resolveAccess('1', 'web', { username: 'ADMIN' });
    expect(access).toEqual({
      isCeo: true,
      authorizedOperator: true,
      allowedAgentIds: ['*'],
      userRole: UserRole.CEO,
      username: 'ADMIN',
    });
  });

  test('denies non-CEO web user without allowed_agents', async () => {
    const configRepo = { get: jest.fn().mockReturnValue('') };
    const userRepo = {
      findById: jest.fn().mockResolvedValue({
        id: 4,
        username: 'ngan',
        role: UserRole.ADMIN,
        allowed_agents: [],
      }),
    };
    const authorizer = new OperatorAuthorizer(configRepo, {}, userRepo);

    const access = await authorizer.resolveAccess('4', 'web', { username: 'ngan' });
    expect(access.isCeo).toBe(false);
    expect(access.authorizedOperator).toBe(false);
    expect(access.allowedAgentIds).toEqual([]);
  });
});

describe('AgentControlExecutor scoped agent authorization', () => {
  const buildExecutor = () => {
    const openClawService = {
      getDashboardAgents: jest.fn().mockResolvedValue({
        agents: [
          { agentId: AgentId.RND, department: 'R&D', lifecycleStatus: 'ACTIVE', stateVersion: 1 },
          { agentId: AgentId.CFO, department: 'CFO', lifecycleStatus: 'ACTIVE', stateVersion: 1 },
        ],
      }),
    };
    const confirmationService = {
      createPending: jest.fn().mockReturnValue({ actionId: 'ACT-1234', expiresAt: Date.now() + 120000 }),
    };
    const confirmationHandler = {
      summarizePendingAction: jest.fn().mockReturnValue('Assign task'),
    };
    return new AgentControlExecutor({ openClawService, confirmationService, confirmationHandler });
  };

  test('allows member to assign task to their permitted agent and blocks other agents', async () => {
    const executor = buildExecutor();
    const memberCtx = {
      userId: '1383017673843015731',
      channelId: 'ch-rnd',
      boundAgentId: AgentId.RND,
      isCeo: false,
      authorizedOperator: true,
      allowedAgentIds: [AgentId.RND],
    };

    const allowedRes = await executor.execute(
      AiToolName.AGENT_TASK_ASSIGN,
      { targetAgentId: AgentId.RND, title: 'Research competitor', instructions: 'Compare pricing' },
      memberCtx
    );
    expect(allowedRes.ok).toBe(true);
    expect(allowedRes.pendingConfirmation).toBe(true);

    const deniedRaw = await executor.execute(
      AiToolName.AGENT_TASK_ASSIGN,
      { targetAgentId: AgentId.CFO, title: 'Approve budget', instructions: 'Transfer funds' },
      memberCtx
    );
    expect(JSON.parse(deniedRaw).code).toBe('permission_denied');
  });

  test('filters AGENT_STATUS to only permitted agents for non-CEO coordinators', async () => {
    const executor = buildExecutor();
    const memberCtx = {
      userId: '1383017673843015731',
      channelId: 'ch-rnd',
      boundAgentId: AgentId.RND,
      isCeo: false,
      authorizedOperator: true,
      allowedAgentIds: [AgentId.RND],
    };

    const res = await executor.execute(AiToolName.AGENT_STATUS, {}, memberCtx);
    expect(res.ok).toBe(true);
    expect(res.agents.map((a) => a.agentId)).toEqual([AgentId.RND]);
  });
});
