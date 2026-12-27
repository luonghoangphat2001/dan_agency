'use strict';

const ALLOWED_OPERATOR_PLATFORMS = Object.freeze(['discord', 'telegram']);

/**
 * Policy class responsible for checking whether a user is an authorized
 * CEO operator (supporting both production CEO IDs and env-gated test bot scope).
 */
class OperatorAuthorizer {
  /** @type {import('@modules/system/repositories/ConfigRepository')|null} */
  #configRepo;
  /** @type {Record<string, string|undefined>} */
  #env;

  /**
   * @param {import('@modules/system/repositories/ConfigRepository')|null} configRepo
   * @param {Record<string, string|undefined>} [env=process.env]
   */
  constructor(configRepo = null, env = process.env) {
    this.#configRepo = configRepo;
    this.#env = env;
  }

  /**
   * Check whether userId on platform has CEO operator privileges.
   * @param {string} userId
   * @param {string|null} platform
   * @param {{ channelId?: string|null, parentChannelId?: string|null }} [scope={}]
   * @returns {boolean}
   */
  isAuthorized(userId, platform, { channelId = null, parentChannelId = null } = {}) {
    if (!ALLOWED_OPERATOR_PLATFORMS.includes(platform)) return false;

    const raw = this.#configRepo?.get(`ceo_${platform}_user_ids`) || '';
    const configuredIds = String(raw)
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    if (configuredIds.includes(String(userId))) {
      return true;
    }

    if (
      platform === 'discord'
      && String(this.#env.DISCORD_ALLOW_TEST_BOT || 'false').toLowerCase() === 'true'
    ) {
      const testChannelId = String(this.#env.DISCORD_TEST_CHANNEL_ID || '').trim();
      const inTestScope = testChannelId
        && (String(channelId || '') === testChannelId || String(parentChannelId || '') === testChannelId);
      const testCeoIds = String(this.#env.DISCORD_TEST_CEO_BOT_IDS || '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
      if (inTestScope && testCeoIds.includes(String(userId))) {
        return true;
      }
    }

    return false;
  }
}

module.exports = OperatorAuthorizer;
