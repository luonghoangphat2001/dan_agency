'use strict';

const UserRole = require('@modules/auth/enums/user-role.enum');

const ALLOWED_OPERATOR_PLATFORMS = Object.freeze(['discord', 'telegram']);

/**
 * Policy class responsible for checking whether a user is an authorized
 * CEO operator or an authorized per-agent coordinator (via DB users table,
 * configRepo CEO IDs, or env-gated test bot scope).
 */
class OperatorAuthorizer {
  /** @type {import('@modules/system/repositories/ConfigRepository')|null} */
  #configRepo;
  /** @type {Record<string, string|undefined>} */
  #env;
  /** @type {import('@modules/auth/repositories/UserRepository')|null} */
  #userRepo;

  /**
   * @param {import('@modules/system/repositories/ConfigRepository')|null} configRepo
   * @param {Record<string, string|undefined>} [env=process.env]
   * @param {import('@modules/auth/repositories/UserRepository')|null} [userRepo=null]
   */
  constructor(configRepo = null, env = process.env, userRepo = null) {
    this.#configRepo = configRepo;
    this.#env = env;
    this.#userRepo = userRepo;
  }

  /**
   * Check whether userId on platform has CEO operator privileges (sync config/env check).
   * @param {string} userId
   * @param {string|null} platform
   * @param {{ channelId?: string|null, parentChannelId?: string|null }} [scope={}]
   * @returns {boolean}
   */
  isAuthorized(userId, platform, { channelId = null, parentChannelId = null } = {}) {
    if (!ALLOWED_OPERATOR_PLATFORMS.includes(platform)) return false;

    const envKey = platform === 'discord' ? 'CEO_DISCORD_USER_IDS' : 'CEO_TELEGRAM_USER_IDS';
    const raw = this.#configRepo?.get(`ceo_${platform}_user_ids`) || this.#env[envKey] || '';
    const configuredIds = String(raw)
      .split(/[\s,]+/)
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
        .split(/[\s,]+/)
        .map((value) => value.trim())
        .filter(Boolean);
      if (inTestScope && testCeoIds.includes(String(userId))) {
        return true;
      }
    }

    return false;
  }

  /**
   * Resolve full chat operator access for a platform user, including:
   * - CEO access (configRepo/env CEO IDs OR linked user account with role='ceo')
   * - Per-agent coordinator access (linked user account with allowed_agents)
   * - Web dashboard authenticated user access (via DB users table)
   *
   * @param {string} userId
   * @param {string|null} platform
   * @param {{ channelId?: string|null, parentChannelId?: string|null, boundAgentId?: string|null, username?: string|null }} [scope={}]
   * @returns {Promise<{ isCeo: boolean, authorizedOperator: boolean, allowedAgentIds: string[], userRole: string|null, username: string|null }>}
   */
  async resolveAccess(userId, platform, { channelId = null, parentChannelId = null, boundAgentId = null, username = null } = {}) {
    if (platform === 'web') {
      return this.#resolveWebUserAccess(userId, { boundAgentId, username });
    }

    if (!ALLOWED_OPERATOR_PLATFORMS.includes(platform)) {
      return { isCeo: false, authorizedOperator: false, allowedAgentIds: [], userRole: null, username: null };
    }

    if (this.#configRepo && typeof this.#configRepo.refreshIfNeeded === 'function') {
      try {
        await this.#configRepo.refreshIfNeeded();
      } catch (_) {
        // fallback to cached config
      }
    }

    if (this.isAuthorized(userId, platform, { channelId, parentChannelId })) {
      return {
        isCeo: true,
        authorizedOperator: true,
        allowedAgentIds: ['*'],
        userRole: UserRole.CEO,
        username: null,
      };
    }

    if (platform === 'discord' && this.#userRepo && typeof this.#userRepo.findByDiscordId === 'function') {
      try {
        const linkedUser = await this.#userRepo.findByDiscordId(userId);
        if (linkedUser) {
          return this.#formatLinkedUserAccess(linkedUser, boundAgentId);
        }
      } catch (err) {
        console.warn('[OperatorAuthorizer] UserRepository lookup failed:', err.message);
      }
    }

    return {
      isCeo: false,
      authorizedOperator: false,
      allowedAgentIds: [],
      userRole: null,
      username: null,
    };
  }

  /**
   * Resolve access for an authenticated web dashboard user via UserRepository.
   * @param {string} userId
   * @param {{ boundAgentId?: string|null, username?: string|null }} [scope={}]
   */
  async #resolveWebUserAccess(userId, { boundAgentId = null, username = null } = {}) {
    if (!this.#userRepo) {
      return { isCeo: false, authorizedOperator: false, allowedAgentIds: [], userRole: null, username: null };
    }

    try {
      let linkedUser = null;
      if (typeof this.#userRepo.findById === 'function') {
        linkedUser = await this.#userRepo.findById(userId);
      }
      if (!linkedUser && username && typeof this.#userRepo.findByUsername === 'function') {
        const byUsername = await this.#userRepo.findByUsername(username);
        if (byUsername && !byUsername.deleted_at) {
          linkedUser = byUsername;
        }
      }
      if (linkedUser) {
        return this.#formatLinkedUserAccess(linkedUser, boundAgentId);
      }
    } catch (err) {
      console.warn('[OperatorAuthorizer] Web UserRepository lookup failed:', err.message);
    }

    return { isCeo: false, authorizedOperator: false, allowedAgentIds: [], userRole: null, username: null };
  }

  /**
   * Map a UserRepository row into normalized operator access permissions.
   * @param {object} linkedUser
   * @param {string|null} boundAgentId
   */
  #formatLinkedUserAccess(linkedUser, boundAgentId = null) {
    if (linkedUser.role === UserRole.CEO) {
      return {
        isCeo: true,
        authorizedOperator: true,
        allowedAgentIds: ['*'],
        userRole: linkedUser.role,
        username: linkedUser.username,
      };
    }

    const allowedAgentIds = Array.isArray(linkedUser.allowed_agents) ? [...linkedUser.allowed_agents] : [];
    if (allowedAgentIds.length > 0) {
      const canCoordinateBound = Boolean(boundAgentId && allowedAgentIds.includes(boundAgentId));
      return {
        isCeo: false,
        authorizedOperator: canCoordinateBound,
        allowedAgentIds,
        userRole: linkedUser.role,
        username: linkedUser.username,
      };
    }

    return {
      isCeo: false,
      authorizedOperator: false,
      allowedAgentIds: [],
      userRole: linkedUser.role || null,
      username: linkedUser.username || null,
    };
  }

  /**
   * Async check for whether a user has full CEO privileges on a platform.
   * @param {string} userId
   * @param {string|null} platform
   * @param {{ channelId?: string|null, parentChannelId?: string|null }} [scope={}]
   * @returns {Promise<boolean>}
   */
  async isCeoUser(userId, platform, scope = {}) {
    const access = await this.resolveAccess(userId, platform, scope);
    return access.isCeo;
  }
}

module.exports = OperatorAuthorizer;
