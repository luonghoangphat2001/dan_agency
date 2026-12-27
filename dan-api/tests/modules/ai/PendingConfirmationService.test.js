'use strict';

const PendingConfirmationService = require('@modules/ai/services/PendingConfirmationService');

describe('PendingConfirmationService', () => {
  test('enforces all 6 invariants: exists, new message, same user, same channel, within TTL, single-use', () => {
    let now = 1_000_000;
    const svc = new PendingConfirmationService({ ttlMs: 120_000, now: () => now });

    const { actionId } = svc.createPending({
      userId: 'ceo-1',
      channelId: 'thread-1',
      triggerMessageId: 'msg-100',
      toolName: 'agent_lifecycle_control',
      args: { agentId: 'dan_ops', toState: 'PAUSED', reason: 'test' },
      summary: 'Pause dan_ops',
    });

    // Wrong user
    expect(svc.consume({ actionId, userId: 'other-user', channelId: 'thread-1', messageId: 'msg-101' }))
      .toEqual({ ok: false, code: 'confirmation_wrong_user' });

    // Wrong channel
    expect(svc.consume({ actionId, userId: 'ceo-1', channelId: 'thread-2', messageId: 'msg-101' }))
      .toEqual({ ok: false, code: 'confirmation_wrong_channel' });

    // Same message ID (not a NEW message)
    expect(svc.consume({ actionId, userId: 'ceo-1', channelId: 'thread-1', messageId: 'msg-100' }))
      .toEqual({ ok: false, code: 'confirmation_requires_new_message' });

    // Valid new message
    const first = svc.consume({ actionId, userId: 'ceo-1', channelId: 'thread-1', messageId: 'msg-102' });
    expect(first.ok).toBe(true);
    expect(first.entry.toolName).toBe('agent_lifecycle_control');

    // Replay / second use must fail
    expect(svc.consume({ actionId, userId: 'ceo-1', channelId: 'thread-1', messageId: 'msg-103' }))
      .toEqual({ ok: false, code: 'confirmation_already_used' });
  });

  test('rejects expired confirmation after TTL', () => {
    let now = 1_000_000;
    const svc = new PendingConfirmationService({ ttlMs: 120_000, now: () => now });

    const { actionId } = svc.createPending({
      userId: 'ceo-1',
      channelId: 'ch-1',
      triggerMessageId: 'msg-1',
      toolName: 'agent_task_assign',
      args: { targetAgentId: 'dan_rnd', title: 'T', instructions: 'I' },
      summary: 'Assign task',
    });

    now += 120_001;
    expect(svc.consume({ actionId, userId: 'ceo-1', channelId: 'ch-1', messageId: 'msg-2' }))
      .toEqual({ ok: false, code: 'confirmation_expired' });
  });
});
