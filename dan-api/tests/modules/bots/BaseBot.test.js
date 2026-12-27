'use strict';

const BaseBot = require('@modules/bots/adapters/BaseBot');

describe('Bot reply transport contract', () => {
  let errorLog;
  beforeEach(() => { errorLog = jest.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { errorLog.mockRestore(); });

  test('passes a nonempty string to the Discord transport', async () => {
    const reply = jest.fn().mockResolvedValue(undefined);
    await new BaseBot({})._replyWithThinking({
      run: async () => '  Search summary with sources  ', reply,
    });
    expect(reply).toHaveBeenCalledWith('Search summary with sources');
  });

  test.each([null, '', '  ', { type: 'text', text: null }])(
    'rejects invalid AI output %p before it reaches the transport', async (result) => {
      const reply = jest.fn().mockResolvedValue(undefined);
      await new BaseBot({})._replyWithThinking({
        run: async () => result, reply, errorReply: () => 'Reply unavailable',
      });
      expect(reply).toHaveBeenCalledTimes(1);
      expect(reply).toHaveBeenCalledWith('Reply unavailable');
    },
  );
});
