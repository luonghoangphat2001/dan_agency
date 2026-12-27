'use strict';

const AgentChannelConfig = require('@enums/agent-channel-config.enum');

/**
 * Resolves a Discord channel (or child thread via parentId) to its bound Dan domain agent.
 */
class AgentChannelRouter {
  /** @type {import('@models/ConfigRepository')|null} */
  #configRepo;
  /** @type {Record<string, string|undefined>} */
  #env;

  constructor({ configRepo = null, env = process.env } = {}) {
    this.#configRepo = configRepo;
    this.#env = env;
  }

  /**
   * Returns the configured Discord channel ID for a specific agent, or null if unset.
   * @param {string} agentId
   * @returns {string|null}
   */
  getChannelIdForAgent(agentId) {
    const spec = AgentChannelConfig[agentId];
    if (!spec) return null;
    const fromConfig = this.#configRepo?.get(spec.configKey);
    const fromEnv = this.#env[spec.envKey];
    const resolved = String(fromConfig || fromEnv || '').trim();
    return resolved || null;
  }

  /**
   * Resolves a Discord message's channelId / parentId to its bound agent spec.
   * Supports both the main agent channel and any child thread (parentId).
   * @param {string|null} channelId
   * @param {string|null} [parentId=null]
   * @returns {object|null}
   */
  resolve(channelId, parentId = null) {
    const ch = String(channelId || '').trim();
    const parent = String(parentId || '').trim();
    if (!ch && !parent) return null;

    for (const spec of Object.values(AgentChannelConfig)) {
      const configuredId = this.getChannelIdForAgent(spec.agentId);
      if (!configuredId) continue;
      if (ch === configuredId || (parent && parent === configuredId)) {
        return {
          ...spec,
          channelId: configuredId,
        };
      }
    }
    return null;
  }

  /**
   * Lists all configured agent-to-channel bindings.
   * @returns {Array<object>}
   */
  listConfiguredBindings() {
    const list = [];
    for (const spec of Object.values(AgentChannelConfig)) {
      const channelId = this.getChannelIdForAgent(spec.agentId);
      if (channelId) {
        list.push({ ...spec, channelId });
      }
    }
    return list;
  }

  /**
   * Whether messages in dedicated agent channels require the "đần" prefix.
   * Defaults to false so users can chat naturally with each department agent.
   * @returns {boolean}
   */
  requiresPrefixInAgentChannel() {
    const val = this.#configRepo?.get('agent_channel_require_prefix') ?? this.#env.AGENT_CHANNEL_REQUIRE_PREFIX ?? 'false';
    return String(val).toLowerCase() === 'true';
  }
}

module.exports = AgentChannelRouter;
