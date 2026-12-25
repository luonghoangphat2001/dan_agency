'use strict';

const AgentLoop = require('@services/ai/AgentLoop');
const PendingConfirmationService = require('@services/ai/PendingConfirmationService');
const PiiToken = require('@enums/pii-token.enum');

describe('AgentLoop 5-Agent Control, 2-Step Confirmation, PII Redaction & Trace', () => {
  test('requires 2-step confirmation on NEW message for mutating agent commands and executes OpenClaw only after confirm', async () => {
    const confirmationService = new PendingConfirmationService();
    const stateRepo = {
      createRun: jest.fn().mockResolvedValue(),
      recordStep: jest.fn().mockResolvedValue(),
      completeRun: jest.fn().mockResolvedValue(),
    };
    const openClaw = {
      executeCeoCommand: jest.fn().mockResolvedValue({
        receipt: { requestId: 'cmd_123', status: 'queued', result: { workflowId: 'wf_456', assignedAgentId: 'dan_rnd' } },
      }),
    };
    const provider = {
      chat: jest.fn().mockResolvedValue({ text: '{"capability":"agent_control"}' }),
      chatWithTools: jest.fn().mockResolvedValue({
        type: 'tool_calls',
        toolCalls: [{
          id: 'tc1',
          name: 'agent_task_assign',
          args: { targetAgentId: 'dan_rnd', title: 'Phan tich SKU bia', instructions: 'Kiem tra top 5 SKU' },
        }],
        tokensIn: 50,
        tokensOut: 20,
      }),
    };

    const loop = new AgentLoop(provider, openClaw, null, null, null, { confirmationService, stateRepo });
    const ctx1 = { userId: '1383017673843015730', platform: 'discord', channelId: 'ch-1', messageId: 'm-1', authorizedOperator: true };

    // Step 1: Ask Dan to assign task -> must NOT call OpenClaw yet, must return ACT-XXXXXX
    const res1 = await loop.run([{ role: 'user', content: 'giao viec cho dan_rnd phan tich SKU bia' }], 'sys', ctx1);
    expect(openClaw.executeCeoCommand).not.toHaveBeenCalled();
    const match = /ACT-[A-Z0-9]+/.exec(res1.text);
    expect(match).not.toBeNull();
    expect(stateRepo.createRun).toHaveBeenCalledTimes(1);
    expect(stateRepo.recordStep).toHaveBeenCalledTimes(1);

    // Step 2: Confirm with NEW message -> must execute OpenClaw agent.task.assign
    const ctx2 = { ...ctx1, messageId: 'm-2' };
    const res2 = await loop.run([{ role: 'user', content: `xác nhận ${match[0]}` }], 'sys', ctx2);
    expect(openClaw.executeCeoCommand).toHaveBeenCalledWith('agent.task.assign', expect.objectContaining({
      actorId: '1383017673843015730',
      payload: expect.objectContaining({ targetAgentId: 'dan_rnd', title: 'Phan tich SKU bia' }),
    }));
    expect(res2.text).toContain('wf_456');
  });

  test('blocks non-CEO from mutating agent control commands', async () => {
    const openClaw = { executeCeoCommand: jest.fn(), controlDashboardAgent: jest.fn() };
    const provider = {
      chat: jest.fn().mockResolvedValue({ text: '{"capability":"agent_control"}' }),
      chatWithTools: jest.fn()
        .mockResolvedValueOnce({
          type: 'tool_calls',
          toolCalls: [{ id: 'tc1', name: 'agent_lifecycle_control', args: { agentId: 'dan_ops', toState: 'PAUSED', reason: 'hack' } }],
        })
        .mockResolvedValueOnce({ type: 'text', text: 'Bạn không có quyền CEO.' }),
    };

    const loop = new AgentLoop(provider, openClaw);
    const res = await loop.run(
      [{ role: 'user', content: 'tam dung dan_ops' }],
      'sys',
      { userId: 'non-ceo-999', platform: 'discord', channelId: 'ch-1', messageId: 'm-1', authorizedOperator: false }
    );
    expect(openClaw.controlDashboardAgent).not.toHaveBeenCalled();
    expect(res.text).toContain('không có quyền');
  });

  test('redacts PII from tool results before sending back to external LLM provider', async () => {
    const openClaw = {
      search: jest.fn().mockResolvedValue({
        results: [{ title: 'KH', snippet: 'Email a@b.com phone 0912345678', customer_name: 'Nguyen Van A', net_salary: 25000000 }],
      }),
    };
    const provider = {
      chat: jest.fn().mockResolvedValue({ text: '{"capability":"web_search"}' }),
      chatWithTools: jest.fn()
        .mockResolvedValueOnce({
          type: 'tool_calls',
          toolCalls: [{ id: 'tc1', name: 'web_search', args: { query: 'test' } }],
        })
        .mockResolvedValueOnce({ type: 'text', text: 'Da tong hop an toan.' }),
    };

    const loop = new AgentLoop(provider, openClaw);
    await loop.run([{ role: 'user', content: 'tim kiem test' }], 'sys', { userId: 'u1', platform: 'discord', channelId: 'c1' });

    const secondCallMessages = provider.chatWithTools.mock.calls[1][0];
    const toolResultTurn = secondCallMessages.find((m) => m.role === 'tool_result');
    const serialized = JSON.stringify(toolResultTurn);
    expect(serialized).not.toContain('a@b.com');
    expect(serialized).not.toContain('0912345678');
    expect(serialized).not.toContain('Nguyen Van A');
    expect(serialized).not.toContain('25000000');
    expect(serialized).toContain(PiiToken.NAME);
    expect(serialized).toContain(PiiToken.SALARY);
  });
});
