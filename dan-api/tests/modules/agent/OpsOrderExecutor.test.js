'use strict';

const OpsOrderExecutor = require('@modules/agent/executors/OpsOrderExecutor');
const AgentLoop = require('@modules/agent/core/AgentLoop');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const ToolRegistry = require('@modules/ai/services/ToolRegistry');

describe('ops order analysis', () => {
  const proposal = {
    summary: 'Không thể xác định SLA của đơn 1',
    evidence: [{ source_ref: 'order:1', status: 'pending', overdue: null }],
  };
  let openClaw;
  let executor;

  beforeEach(() => {
    openClaw = { analyzeOpsOrder: jest.fn().mockResolvedValue({ proposal, receipt: null }) };
    executor = new OpsOrderExecutor(openClaw);
  });

  test('limits order reads to ops or CEO and rejects invalid IDs', async () => {
    const denied = await executor.execute(AiToolName.OPS_ORDER_ANALYZE, { orderId: '1' }, {
      boundAgentId: 'dan_cskh', allowedAgentIds: ['dan_cskh'], authorizedOperator: true,
    });
    expect(JSON.parse(denied).code).toBe('permission_denied');
    await expect(executor.execute(AiToolName.OPS_ORDER_ANALYZE, { orderId: '1/other' }, {
      boundAgentId: 'dan_ops', allowedAgentIds: ['dan_ops'],
    })).rejects.toThrow('Invalid order id');
    expect(openClaw.analyzeOpsOrder).not.toHaveBeenCalled();
    const wrongChannel = await executor.execute(AiToolName.OPS_ORDER_ANALYZE, { orderId: '1' }, {
      boundAgentId: 'dan_cskh', isCeo: true,
    });
    expect(JSON.parse(wrongChannel).code).toBe('permission_denied');
    await executor.execute(AiToolName.OPS_ORDER_ANALYZE, { orderId: '1' }, {
      boundAgentId: 'dan_ops', allowedAgentIds: ['dan_ops'],
    });
    expect(openClaw.analyzeOpsOrder).toHaveBeenCalledWith('1');
  });

  test('agent loop returns the deterministic analysis without inventing an SLA', async () => {
    const provider = {
      chat: jest.fn().mockResolvedValue({ text: '{"capability":"company_erp"}' }),
      chatWithTools: jest.fn().mockResolvedValue({
        type: 'tool_calls',
        toolCalls: [{ id: 'tool_1', name: AiToolName.OPS_ORDER_ANALYZE, args: { orderId: '1' } }],
        tokensIn: 1,
        tokensOut: 1,
      }),
    };
    const result = await new AgentLoop(provider, openClaw).run(
      [{ role: 'user', content: 'Kiểm tra SLA đơn ID 1' }],
      'system',
      { boundAgentId: 'dan_ops', allowedAgentIds: ['dan_ops'], forcedAllowedToolNames: [AiToolName.OPS_ORDER_ANALYZE] },
    );
    expect(provider.chatWithTools).toHaveBeenCalledTimes(1);
    expect(result.text).toContain(proposal.summary);
    expect(result.text).toContain('pending');
    expect(openClaw.analyzeOpsOrder).toHaveBeenCalledWith('1');
  });

  test.each([
    ['Gemini', (tools) => tools.map((tool) => tool.name)],
    ['Claude', (tools) => tools.map((tool) => tool.name)],
    ['ChatGPT', (tools) => tools.map((tool) => tool.function.name)],
  ])('exposes the ops tool to %s only when explicitly selected', (provider, names) => {
    const build = ToolRegistry[`for${provider}`].bind(ToolRegistry);
    expect(names(build())).not.toContain(AiToolName.OPS_ORDER_ANALYZE);
    expect(names(build([AiToolName.OPS_ORDER_ANALYZE]))).toContain(AiToolName.OPS_ORDER_ANALYZE);
    expect(names(build())).toContain(AiToolName.LOGISTICS_REORDER);
  });
});
