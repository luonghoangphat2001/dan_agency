'use strict';

const AIProvider = require('@modules/ai/interfaces/AIProvider');
const FailoverAIProvider = require('@modules/ai/providers/FailoverAIProvider');

class StubProvider extends AIProvider {
  constructor(chatImpl, toolsImpl) {
    super();
    this.chat = jest.fn(chatImpl);
    this.chatWithTools = jest.fn(toolsImpl || chatImpl);
  }
}

describe('FailoverAIProvider (OOP Decorator)', () => {
  test('fails over to backup provider on 429 rate limit in chat()', async () => {
    const primary = new StubProvider(() => Promise.reject(Object.assign(new Error('429 rate limit'), { status: 429 })));
    const backup = new StubProvider(() => Promise.resolve({ text: 'ok from backup', tokensIn: 10, tokensOut: 4 }));

    const decorator = new FailoverAIProvider([primary, backup], 'NVIDIA NIM');
    const res = await decorator.chat([{ role: 'user', content: 'Hi' }], 'sys');

    expect(primary.chat).toHaveBeenCalledTimes(1);
    expect(backup.chat).toHaveBeenCalledTimes(1);
    expect(res.text).toBe('ok from backup');
  });

  test('fails over to backup provider on 429 rate limit in chatWithTools()', async () => {
    const primary = new StubProvider(null, () => Promise.reject(Object.assign(new Error('Too Many Requests'), { status: 429 })));
    const backup = new StubProvider(null, () => Promise.resolve({ type: 'text', text: 'tool ok', tokensIn: 12, tokensOut: 6 }));

    const decorator = new FailoverAIProvider([primary, backup], 'NVIDIA NIM');
    const res = await decorator.chatWithTools([], 'sys', { allowedToolNames: [] });

    expect(primary.chatWithTools).toHaveBeenCalledTimes(1);
    expect(backup.chatWithTools).toHaveBeenCalledTimes(1);
    expect(res.text).toBe('tool ok');
  });

  test('does not swallow non-failover 400 validation errors', async () => {
    const primary = new StubProvider(() => Promise.reject(Object.assign(new Error('Bad Request'), { status: 400 })));
    const backup = new StubProvider(() => Promise.resolve({ text: 'should not run' }));

    const decorator = new FailoverAIProvider([primary, backup], 'NVIDIA NIM');
    await expect(decorator.chat([], 'sys')).rejects.toThrow('Bad Request');
    expect(backup.chat).not.toHaveBeenCalled();
  });
});
