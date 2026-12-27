'use strict';

const crypto = require('crypto');

const DEFAULT_TTL_MS = 120_000;

/**
 * Server-side 2-step confirmation store for mutating 5-agent control commands.
 * Enforces 6 invariants on confirmation:
 * 1. Action ID exists
 * 2. Confirmation comes from a NEW Discord message (messageId !== triggerMessageId)
 * 3. Same userId
 * 4. Same channelId (or thread)
 * 5. Within TTL (default 120s)
 * 6. Single-use (usedAt === null)
 */
class PendingConfirmationService {
  /** @type {Map<string, object>} */
  #store = new Map();
  /** @type {number} */
  #ttlMs;
  /** @type {() => number} */
  #now;

  /**
   * @param {{ ttlMs?: number, now?: () => number }} [options]
   */
  constructor({ ttlMs = DEFAULT_TTL_MS, now = () => Date.now() } = {}) {
    this.#ttlMs = ttlMs;
    this.#now = now;
  }

  /**
   * Registers a pending mutating action awaiting explicit CEO confirmation.
   * @param {{ userId: string, channelId: string, triggerMessageId: string|null, toolName: string, args: object, summary: string }} params
   * @returns {{ actionId: string, expiresAt: number }}
   */
  createPending({ userId, channelId, triggerMessageId = null, toolName, args, summary }) {
    this.#pruneExpired();
    const actionId = `ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const createdAt = this.#now();
    const expiresAt = createdAt + this.#ttlMs;

    this.#store.set(actionId, {
      actionId,
      userId: String(userId),
      channelId: String(channelId),
      triggerMessageId: triggerMessageId ? String(triggerMessageId) : null,
      toolName,
      args,
      summary,
      createdAt,
      expiresAt,
      usedAt: null,
      cancelled: false,
    });

    return { actionId, expiresAt };
  }

  /**
   * Validates all 6 conditions and atomically consumes a pending action.
   * @param {{ actionId: string, userId: string, channelId: string, messageId: string|null }} params
   * @returns {{ ok: true, entry: object } | { ok: false, code: string }}
   */
  consume({ actionId, userId, channelId, messageId }) {
    const key = String(actionId || '').trim().toUpperCase();
    const entry = this.#store.get(key);
    if (!entry) {
      return { ok: false, code: 'confirmation_not_found' };
    }
    if (entry.cancelled || entry.usedAt !== null) {
      return { ok: false, code: 'confirmation_already_used' };
    }
    if (this.#now() >= entry.expiresAt) {
      return { ok: false, code: 'confirmation_expired' };
    }
    if (String(userId) !== entry.userId) {
      return { ok: false, code: 'confirmation_wrong_user' };
    }
    if (String(channelId) !== entry.channelId) {
      return { ok: false, code: 'confirmation_wrong_channel' };
    }
    if (!messageId || (entry.triggerMessageId && String(messageId) === entry.triggerMessageId)) {
      return { ok: false, code: 'confirmation_requires_new_message' };
    }

    entry.usedAt = this.#now();
    return { ok: true, entry };
  }

  /**
   * Cancels a pending action so it can no longer be confirmed.
   * @param {{ actionId: string, userId: string, channelId: string }} params
   * @returns {{ ok: boolean, code?: string }}
   */
  cancel({ actionId, userId, channelId }) {
    const key = String(actionId || '').trim().toUpperCase();
    const entry = this.#store.get(key);
    if (!entry) return { ok: false, code: 'confirmation_not_found' };
    if (String(userId) !== entry.userId) return { ok: false, code: 'confirmation_wrong_user' };
    if (String(channelId) !== entry.channelId) return { ok: false, code: 'confirmation_wrong_channel' };
    if (entry.usedAt !== null || entry.cancelled) return { ok: false, code: 'confirmation_already_used' };

    entry.cancelled = true;
    entry.usedAt = this.#now();
    return { ok: true };
  }

  #pruneExpired() {
    const now = this.#now();
    for (const [id, entry] of this.#store.entries()) {
      if (now >= entry.expiresAt + 60_000) {
        this.#store.delete(id);
      }
    }
  }
}

const defaultInstance = new PendingConfirmationService();

module.exports = PendingConfirmationService;
module.exports.defaultInstance = defaultInstance;
