'use strict';

const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const GoalHorizon = require('@modules/agent/enums/goal-horizon.enum');
const AgentId = require('@modules/agent/enums/agent-id.enum');
const DomainAgent = require('@modules/agent/interfaces/DomainAgent');
const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');
const AgentRegistry = require('@modules/agent/core/AgentRegistry');
const ActionDispatcher = require('@modules/agent/core/ActionDispatcher');
const OperatorAuthorizer = require('@modules/ai/services/OperatorAuthorizer');
const ProviderFallbackRunner = require('@modules/ai/providers/ProviderFallbackRunner');

class DummyExecutor extends ActionExecutor {
  getSupportedActions() {
    return Object.freeze(['dummy_action']);
  }

  async execute(_actionName, args) {
    return { ok: true, echoed: args.value };
  }

  format(_actionName, data) {
    return `Echo: ${data.echoed}`;
  }
}

describe('Modular SOLID Architecture (modules/ai & modules/agent)', () => {
  test('enums are frozen and expose canonical constants', () => {
    expect(Object.isFrozen(AiToolName)).toBe(true);
    expect(Object.isFrozen(GoalHorizon)).toBe(true);
    expect(Object.isFrozen(AgentId)).toBe(true);
    expect(AiToolName.COMPANY_INVENTORY).toBe('company_inventory');
    expect(GoalHorizon.ALIAS_MAP.monthly).toBe(GoalHorizon.MONTH);
  });

  test('DomainAgent and ActionExecutor enforce abstract OOP interface contracts', () => {
    expect(() => new DomainAgent({ agentId: 'x' })).toThrow(TypeError);
    expect(() => new ActionExecutor()).toThrow(TypeError);
    expect(() => new ActionDispatcher().register({})).toThrow(TypeError);
    expect(() => new AgentRegistry().register({})).toThrow(TypeError);
  });

  test('AgentRegistry registers all 5 enterprise domain agents from feature folders', () => {
    const registry = new AgentRegistry();
    const ids = registry.list().map((a) => a.agentId).sort();
    expect(ids).toEqual(['dan_cfo', 'dan_cskh', 'dan_logistics', 'dan_ops', 'dan_rnd']);
    expect(registry.get(AgentId.CFO).spec.badge).toContain('CFO');
  });

  test('ActionDispatcher executes and formats via OCP-registered executor and blocks permission_denied', async () => {
    const dispatcher = new ActionDispatcher([new DummyExecutor()]);
    const out = await dispatcher.execute('dummy_action', { value: 42 }, null);
    expect(out).toEqual({ ok: true, echoed: 42 });

    const formatted = dispatcher.formatCompleted([{ name: 'dummy_action', content: out }], ['dummy_action']);
    expect(formatted).toBe('Echo: 42');

    const denied = dispatcher.formatCompleted(
      [{ name: 'company_finance', content: JSON.stringify({ ok: false, code: 'permission_denied' }) }],
      ['company_finance']
    );
    expect(denied).toContain('không có quyền');
  });

  test('OperatorAuthorizer enforces CEO IDs and env-gated Discord test thread scope', () => {
    const configRepo = { get: (k) => (k === 'ceo_discord_user_ids' ? '1383017673843015730' : '') };
    const authorizer = new OperatorAuthorizer(configRepo, {
      DISCORD_ALLOW_TEST_BOT: 'true',
      DISCORD_TEST_CHANNEL_ID: '1539311654674763878',
      DISCORD_TEST_CEO_BOT_IDS: '999999',
    });

    expect(authorizer.isAuthorized('1383017673843015730', 'discord')).toBe(true);
    expect(authorizer.isAuthorized('999999', 'discord', { parentChannelId: '1539311654674763878' })).toBe(true);
    expect(authorizer.isAuthorized('999999', 'discord', { channelId: 'other_channel' })).toBe(false);
    expect(authorizer.isAuthorized('random_user', 'discord')).toBe(false);
  });

  test('ProviderFallbackRunner filters unconfigured optional providers', () => {
    const configRepo = { get: () => null };
    const runner = new ProviderFallbackRunner(configRepo);
    const order = runner.buildOrder('nvidia');
    expect(order[0]).toBe('nvidia');
    expect(order).not.toContain('vllm');
  });
});
