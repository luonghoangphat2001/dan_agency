'use strict';

jest.mock('openai', () => jest.fn());
const OpenAI = require('openai');
const OpenAICompatibleProvider = require('@modules/ai/providers/OpenAICompatibleProvider');
const AiResponseFormat = require('@modules/ai/enums/ai-response-format.enum');

describe('OpenAI-compatible structured routing', () => {
  let create;
  let provider;

  beforeEach(() => {
    create = jest.fn().mockResolvedValue({
      choices: [{ message: { content: '{"capability":"none"}' } }],
      usage: {},
    });
    OpenAI.mockImplementation(() => ({ chat: { completions: { create } } }));
    provider = new OpenAICompatibleProvider('test-key', 'test-model', 'http://example.test/v1');
  });

  test('requests structured JSON only for an explicitly structured call', async () => {
    await provider.chat([{ role: 'user', content: 'Explain a sorting algorithm' }],
      'Classify as JSON', { responseFormat: AiResponseFormat.JSON_OBJECT });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      response_format: { type: 'json_object' },
    }));
  });

  test('leaves ordinary chat responses unconstrained', async () => {
    await provider.chat([{ role: 'user', content: 'Hello' }], 'Be helpful');
    expect(create.mock.calls[0][0]).not.toHaveProperty('response_format');
  });

  test('serializes a structured routing object into JSON text', async () => {
    create.mockResolvedValue({ choices: [{ message: { content: { capability: 'none' } } }] });
    const result = await provider.chat([], 'JSON only', { responseFormat: AiResponseFormat.JSON_OBJECT });
    expect(JSON.parse(result.text)).toEqual({ capability: 'none' });
  });

  test('converts content blocks into text that Discord can send', async () => {
    create.mockResolvedValue({ choices: [{ message: {
      content: [{ type: 'text', text: 'Search summary' }, { type: 'text', text: { value: 'Source details' } }],
    } }] });
    await expect(provider.chatWithTools([], 'Summarize', { allowedToolNames: [] }))
      .resolves.toMatchObject({ type: 'text', text: 'Search summary\nSource details' });
  });

  test('rejects missing output instead of returning a message object', async () => {
    create.mockResolvedValue({ choices: [{ message: { content: null } }] });
    await expect(provider.chatWithTools([], 'Summarize', { allowedToolNames: [] }))
      .rejects.toThrow();
  });

  test('preserves an explicit model refusal as text', async () => {
    create.mockResolvedValue({ choices: [{ message: { content: null, refusal: 'I cannot help with that request.' } }] });
    await expect(provider.chat([], 'Be helpful')).resolves.toMatchObject({
      text: 'I cannot help with that request.',
    });
    expect(create).toHaveBeenCalledTimes(1);
  });

  test('uses short-chat reasoning settings without altering agent tool calls', async () => {
    provider = new OpenAICompatibleProvider('test-key', 'test-model', 'http://example.test/v1',
      'NVIDIA NIM', {}, { chat_template_kwargs: { enable_thinking: false } });
    await provider.chat([], 'Explain briefly');
    expect(create.mock.calls[0][0].chat_template_kwargs).toEqual({ enable_thinking: false });
    await provider.chatWithTools([], 'Answer', { allowedToolNames: [] });
    expect(create.mock.calls[1][0]).not.toHaveProperty('chat_template_kwargs');
  });
});
