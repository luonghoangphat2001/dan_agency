'use strict';

const AgentChannelRouter = require('@services/agent/routing/AgentChannelRouter');

describe('AgentChannelRouter (5 dedicated agent channels + child threads)', () => {
  const env = {
    DISCORD_CHANNEL_DAN_RND: '1001',
    DISCORD_CHANNEL_DAN_LOGISTICS: '1002',
    DISCORD_CHANNEL_DAN_CFO: '1003',
    DISCORD_CHANNEL_DAN_OPS: '1004',
    DISCORD_CHANNEL_DAN_CSKH: '1005',
  };

  test('resolves all 5 dedicated channels directly and via child thread parentId', () => {
    const router = new AgentChannelRouter({ env });

    expect(router.resolve('1001')?.agentId).toBe('dan_rnd');
    expect(router.resolve('1002')?.agentId).toBe('dan_logistics');
    expect(router.resolve('1003')?.agentId).toBe('dan_cfo');
    expect(router.resolve('1004')?.agentId).toBe('dan_ops');
    expect(router.resolve('1005')?.agentId).toBe('dan_cskh');

    // Child thread under #ops
    expect(router.resolve('999999', '1004')?.agentId).toBe('dan_ops');
    // Unmapped channel
    expect(router.resolve('777777', '888888')).toBeNull();
  });

  test('enforces strict per-agent tool scoping and prefix-free default in dedicated channels', () => {
    const router = new AgentChannelRouter({ env });
    const logistics = router.resolve('1002');
    expect(logistics.allowedTools).toContain('company_inventory');
    expect(logistics.allowedTools).toContain('company_logistics');
    expect(logistics.allowedTools).not.toContain('company_finance');
    expect(logistics.allowedTools).not.toContain('company_hrm');

    expect(router.requiresPrefixInAgentChannel()).toBe(false);
    expect(new AgentChannelRouter({ env: { ...env, AGENT_CHANNEL_REQUIRE_PREFIX: 'true' } }).requiresPrefixInAgentChannel()).toBe(true);
    expect(router.listConfiguredBindings()).toHaveLength(5);
  });
});
