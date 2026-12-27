'use strict';

jest.mock('axios', () => ({ create: jest.fn() }));
const axios = require('axios');
axios.create.mockReturnValue({ post: jest.fn() });
const { AIEngineClient } = require('@modules/ai/services/AIEngineClient');

describe('AIEngineClient orchestration contract', () => {
  test('uses the Python request schema and unwraps the standard response', async () => {
    const report = { user_id: 'operator', final_synthesis: 'Executive report' };
    const post = jest.fn().mockResolvedValue({
      data: { status: 'success', data: report },
    });
    axios.create.mockReturnValue({ post });
    const client = new AIEngineClient('http://engine:8000');

    await expect(client.orchestrateAgent({
      prompt: 'Summarize operations', userId: 'operator', executiveRole: 'ceo',
    })).resolves.toEqual(report);

    expect(post).toHaveBeenCalledWith('/api/v1/agent/orchestrate', {
      prompt: 'Summarize operations', user_id: 'operator', executive_role: 'ceo',
    });
  });

  test('propagates an unavailable engine instead of producing a success report', async () => {
    const failure = new Error('Connection refused');
    axios.create.mockReturnValue({ post: jest.fn().mockRejectedValue(failure) });
    const client = new AIEngineClient('http://engine:8000');
    await expect(client.orchestrateAgent({ prompt: 'Report', userId: 'operator' }))
      .rejects.toBe(failure);
  });
});
