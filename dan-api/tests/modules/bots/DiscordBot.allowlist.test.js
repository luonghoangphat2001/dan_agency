'use strict';

const DiscordBot = require('@modules/bots/adapters/DiscordBot');

describe('DiscordBot.isAllowedMessage (Test Bot + Thread parentId + Anti-Loop)', () => {
  const baseEnv = {
    DISCORD_ALLOW_TEST_BOT: 'true',
    DISCORD_TEST_BOT_IDS: 'bot-ceo-1,bot-non-ceo-2',
    DISCORD_TEST_CHANNEL_ID: '1539311654674763878',
  };

  test('always blocks self-messages (anti-loop)', () => {
    const msg = { author: { id: 'dan-bot', bot: true }, channelId: '1539311654674763878' };
    expect(DiscordBot.isAllowedMessage(msg, 'dan-bot', baseEnv)).toBe(false);
  });

  test('blocks test bot when DISCORD_ALLOW_TEST_BOT is false (default OFF)', () => {
    const msg = { author: { id: 'bot-ceo-1', bot: true }, channelId: '1539311654674763878' };
    expect(DiscordBot.isAllowedMessage(msg, 'dan-bot', { ...baseEnv, DISCORD_ALLOW_TEST_BOT: 'false' })).toBe(false);
  });

  test('allows allowlisted test bot in main channel AND child thread (parentId)', () => {
    const inMain = { author: { id: 'bot-ceo-1', bot: true }, channelId: '1539311654674763878', channel: {} };
    const inThread = { author: { id: 'bot-non-ceo-2', bot: true }, channelId: 'thread-999', channel: { parentId: '1539311654674763878' } };
    const otherChannel = { author: { id: 'bot-ceo-1', bot: true }, channelId: 'other-ch', channel: { parentId: 'other-parent' } };

    expect(DiscordBot.isAllowedMessage(inMain, 'dan-bot', baseEnv)).toBe(true);
    expect(DiscordBot.isAllowedMessage(inThread, 'dan-bot', baseEnv)).toBe(true);
    expect(DiscordBot.isAllowedMessage(otherChannel, 'dan-bot', baseEnv)).toBe(false);
  });

  test('always allows normal human users', () => {
    const human = { author: { id: '1383017673843015730', bot: false }, channelId: 'any-channel' };
    expect(DiscordBot.isAllowedMessage(human, 'dan-bot', { DISCORD_ALLOW_TEST_BOT: 'false' })).toBe(true);
  });
});
