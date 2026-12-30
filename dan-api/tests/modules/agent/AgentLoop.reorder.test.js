'use strict';

const AgentLoop = require('@modules/agent/core/AgentLoop');
const PendingConfirmationService = require('@modules/ai/services/PendingConfirmationService');
const OpenClawRequestError = require('@modules/openclaw/errors/OpenClawRequestError');

describe('AgentLoop logistics_reorder', () => {
  const ARGS = { productIds: ['31', '31'], supplierName: 'NCC1', expectedDeliveryDate: '2027-01-05' };
  const CEO = { userId: 'u1', platform: 'web', channelId: 'c1', messageId: 'm1', isCeo: true };
  const DRAFT = {
    status: 'draft_created',
    proposal: {
      evidence: [{ product_id: 31, quantity: 4, security_stock: 10, reorder_quantity: 6, estimated_cost: 210000 }],
      requested_actions: [{ payload: { total_amount: 210000 } }],
    },
    receipt: { resource_id: '16', resource_number: 'PO-DRAFT-1' },
  };

  function setup(args = ARGS) {
    const openClaw = { reorderStock: jest.fn().mockResolvedValue(DRAFT) };
    const provider = {
      chat: jest.fn().mockResolvedValue({ text: '{"capability":"company_erp"}' }),
      chatWithTools: jest.fn()
        .mockResolvedValueOnce({ type: 'tool_calls', toolCalls: [{ id: 't1', name: 'logistics_reorder', args }] })
        .mockResolvedValue({ type: 'text', text: 'Cho tôi ID sản phẩm.' }),
    };
    const loop = new AgentLoop(provider, openClaw, null, null, null, { confirmationService: new PendingConfirmationService() });
    const say = (content, context = CEO) => loop.run([{ role: 'user', content }], 'sys', context);
    const confirm = async (reply) => say(`xác nhận ${/ACT-[A-Z0-9]+/.exec(reply.text)[0]}`, { ...CEO, messageId: 'm2' });
    return { openClaw, provider, say, confirm };
  }

  test('asks for a confirmation first, then runs the agent once', async () => {
    const { openClaw, provider, say, confirm } = setup();

    const asked = await say('kiểm tra và nhập thêm hàng');
    expect(provider.chatWithTools.mock.calls[0][2].allowedToolNames).toContain('logistics_reorder');
    expect(asked.text).toContain('NCC1');
    expect(openClaw.reorderStock).not.toHaveBeenCalled();

    const done = await confirm(asked);
    expect(openClaw.reorderStock).toHaveBeenCalledTimes(1);
    expect(openClaw.reorderStock).toHaveBeenCalledWith({
      requestId: expect.stringMatching(/^dan-confirm:ACT-/), productIds: ['31'], supplierName: 'NCC1', expectedDeliveryDate: '2027-01-05',
    });
    expect(done.text).toContain('PO-DRAFT-1');
    expect(done.text).toContain('đề xuất nhập **6**');
    expect(done.text).toContain('210.000 VND');
  });

  test('accepts the exact wording that the prompt suggests', async () => {
    const { openClaw, say } = setup();

    const asked = await say('nhập hàng');
    const suggestion = /`(đần xác nhận ACT-[A-Z0-9]+)`/.exec(asked.text)[1];
    await say(suggestion, { ...CEO, messageId: 'm2' });

    expect(openClaw.reorderStock).toHaveBeenCalledTimes(1);
  });

  test('says so when nothing needs restock', async () => {
    const { openClaw, say, confirm } = setup();
    openClaw.reorderStock.mockResolvedValue({ status: 'no_shortage', proposal: {}, receipt: null });

    expect((await confirm(await say('nhập hàng'))).text).toContain('không lập bản nháp');
  });

  test('explains that a large total needs an approval', async () => {
    const { openClaw, say, confirm } = setup();
    openClaw.reorderStock.mockRejectedValue(new OpenClawRequestError('Consumed approval is required', { statusCode: 409, code: 'action_approval_required' }));

    const { text } = await confirm(await say('nhập hàng'));
    expect(text).toContain('Chưa lập được bản nháp');
    expect(text).toContain('500.000 VND');
  });

  test('refuses users who do not manage dan_logistics', async () => {
    const { openClaw, say } = setup();

    const { text } = await say('nhập hàng', { ...CEO, isCeo: false, allowedAgentIds: ['dan_cskh'] });
    expect(text).toContain('không có quyền');
    expect(openClaw.reorderStock).not.toHaveBeenCalled();
  });

  test.each([
    ['product ids', { productIds: ['trà sữa'] }],
    ['supplier', { supplierName: '' }],
    ['date', { expectedDeliveryDate: 'tuần sau' }],
  ])('lets the model ask again when the %s is missing', async (_name, change) => {
    const { openClaw, say } = setup({ ...ARGS, ...change });

    const { text } = await say('nhập hàng');
    expect(text).toBe('Cho tôi ID sản phẩm.');
    expect(openClaw.reorderStock).not.toHaveBeenCalled();
  });
});
