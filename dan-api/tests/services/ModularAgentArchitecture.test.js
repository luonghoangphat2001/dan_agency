'use strict';

const AiToolName = require('@enums/ai-tool-name.enum');
const GoalHorizon = require('@enums/goal-horizon.enum');
const BaseDomainExecutor = require('@services/agent/core/BaseDomainExecutor');
const ToolDispatcher = require('@services/agent/core/ToolDispatcher');
const OperatorAuthorizer = require('@services/ai/OperatorAuthorizer');
const ProviderFallbackRunner = require('@services/ai/ProviderFallbackRunner');

class DummyExecutor extends BaseDomainExecutor {
  getSupportedTools() {
    return Object.freeze(['dummy_tool']);
  }

  async execute(_toolName, args) {
    return { ok: true, echoed: args.value };
  }

  format(_toolName, data) {
    return `Echo: ${data.echoed}`;
  }
}

describe('Modular SOLID Architecture (ai & agent)', () => {
  test('enums are frozen and expose canonical tool & horizon constants', () => {
    expect(Object.isFrozen(AiToolName)).toBe(true);
    expect(Object.isFrozen(GoalHorizon)).toBe(true);
    expect(AiToolName.COMPANY_INVENTORY).toBe('company_inventory');
    expect(GoalHorizon.ALIAS_MAP.monthly).toBe(GoalHorizon.MONTH);
  });

  test('BaseDomainExecutor enforces abstract OOP interface contract', () => {
    expect(() => new BaseDomainExecutor()).toThrow(TypeError);
    expect(() => new ToolDispatcher().register({})).toThrow(TypeError);
  });

  test('ToolDispatcher executes and formats via OCP-registered executor and blocks permission_denied', async () => {
    const dispatcher = new ToolDispatcher([new DummyExecutor()]);
    const out = await dispatcher.execute('dummy_tool', { value: 42 }, null);
    expect(out).toEqual({ ok: true, echoed: 42 });

    const formatted = dispatcher.formatCompleted([{ name: 'dummy_tool', content: out }], ['dummy_tool']);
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
