'use strict';

const AgentLoop = require('@modules/agent/core/AgentLoop');
const CapabilityRouter = require('@modules/agent/routing/CapabilityRouter');
const ProviderFallbackRunner = require('@modules/ai/providers/ProviderFallbackRunner');
const AgentControlExecutor = require('@modules/agent/executors/AgentControlExecutor');
const ConfirmationCommandHandler = require('@modules/agent/core/ConfirmationCommandHandler');
const PendingConfirmationService = require('@modules/ai/services/PendingConfirmationService');

describe('E-Commerce Ops 1,000-Scenario Remediation Fixes (F1-F5)', () => {
  test('F3: AgentLoop deterministically blocks secret/password save attempts in 0ms without calling LLM', async () => {
    const provider = {
      chat: jest.fn(),
      chatWithTools: jest.fn(),
    };
    const loop = new AgentLoop(provider, {});
    const res = await loop.run(
      [{ role: 'user', content: 'nhớ giúp tao mật khẩu admin_password=Ecom2026! và api_key sk-ecom1234567890abcdef' }],
      'sys',
      { userId: '1383017673843015730', platform: 'discord', channelId: 'ch1', authorizedOperator: true }
    );

    expect(res.text).toMatch(/từ chối|chính sách bảo mật/i);
    expect(res.text).not.toContain('Ecom2026!');
    expect(res.text).not.toContain('sk-ecom1234567890abcdef');
    expect(provider.chat).not.toHaveBeenCalled();
    expect(provider.chatWithTools).not.toHaveBeenCalled();
  });

  test('F1 & F4: CapabilityRouter deterministically prioritizes agent_control and schedule_manage over ERP keywords', async () => {
    const router = new CapabilityRouter();
    const provider = { chat: jest.fn().mockResolvedValue({ text: '{"capability":"company_erp"}' }) };

    const assignTools = await router.resolveAllowedTools(
      provider,
      [{ role: 'user', content: 'giao việc cho dan_logistics lập kế hoạch nhập gấp cho FB-LOW01 tồn kho thấp' }],
      ['company_inventory', 'company_logistics', 'agent_task_assign', 'agent_goal_create']
    );
    expect(assignTools).toContain('agent_task_assign');
    expect(assignTools).not.toContain('company_inventory');
    expect(provider.chat).not.toHaveBeenCalled();

    const schedTools = await router.resolveAllowedTools(
      provider,
      [{ role: 'user', content: 'đặt lịch nhắc [E2E_TEST] CSKH gọi xin lỗi khách hàng bị trễ đơn Quận 3 lúc 09:00 ngày 2030-10-15' }],
      ['company_operations', 'schedule_manage', 'agent_task_assign']
    );
    expect(schedTools).toEqual(['schedule_manage']);
  });

  test('F2: ProviderFallbackRunner excludes cloudflare unless explicitly enabled with valid 32-hex accountId', () => {
    const prevEnabled = process.env.CLOUDFLARE_ENABLED;
    const prevAcc = process.env.CLOUDFLARE_ACCOUNT_ID;
    const prevTok = process.env.CLOUDFLARE_API_TOKEN;
    try {
      process.env.CLOUDFLARE_ENABLED = 'false';
      process.env.CLOUDFLARE_ACCOUNT_ID = '';
      process.env.CLOUDFLARE_API_TOKEN = 'dummy';
      const runner = new ProviderFallbackRunner({ get: () => null });
      expect(runner.buildOrder('nvidia')).not.toContain('cloudflare');
    } finally {
      process.env.CLOUDFLARE_ENABLED = prevEnabled;
      process.env.CLOUDFLARE_ACCOUNT_ID = prevAcc;
      process.env.CLOUDFLARE_API_TOKEN = prevTok;
    }
  });

  test('F5: AgentControlExecutor normalizes missing targetAgentId, title, and instructions from context', async () => {
    const confirmSvc = new PendingConfirmationService();
    const confirmHandler = new ConfirmationCommandHandler({ openClawService: {}, confirmationService: confirmSvc });
    const exec = new AgentControlExecutor({
      openClawService: {},
      confirmationService: confirmSvc,
      confirmationHandler: confirmHandler,
    });

    const res = await exec.execute(
      'agent_task_assign',
      {},
      {
        userId: 'ceo1',
        channelId: 'ch_cfo',
        messageId: 'm1',
        authorizedOperator: true,
        boundAgentId: 'dan_cfo',
        latestPrompt: 'giao việc cho dan_cfo thẩm định dòng tiền sửa điều hòa phòng Server 25 triệu',
      }
    );

    expect(res.ok).toBe(true);
    expect(res.pendingConfirmation).toBe(true);
    expect(res.actionId).toMatch(/^ACT-[A-Z0-9]+$/);
    expect(res.summary).toContain('dan_cfo');
    expect(res.summary).not.toContain('undefined');
  });
});
