'use strict';

const AgentRegistry = require('@modules/agent/core/AgentRegistry');

/**
 * Resolves a Discord channel (or child thread via parentId) to its bound DomainAgent
 * via AgentRegistry (Open/Closed Principle — zero hardcoded agent switch).
 */
class AgentChannelRouter {
  /** @type {import('@modules/system/repositories/ConfigRepository')|null} */
  #configRepo;
  /** @type {Record<string, string|undefined>} */
  #env;
  /** @type {AgentRegistry} */
  #agentRegistry;

  constructor({ configRepo = null, env = process.env, agentRegistry = null } = {}) {
    this.#configRepo = configRepo;
    this.#env = env;
    this.#agentRegistry = agentRegistry || new AgentRegistry();
  }

  /**
   * Returns the configured Discord channel ID for a specific agent, or null if unset.
   * @param {string} agentId
   * @returns {string|null}
   */
  getChannelIdForAgent(agentId) {
    const agent = this.#agentRegistry.get(agentId);
    if (!agent) return null;
    return agent.resolveChannelId({ configRepo: this.#configRepo, env: this.#env });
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

    for (const agent of this.#agentRegistry.list()) {
      const configuredId = agent.resolveChannelId({ configRepo: this.#configRepo, env: this.#env });
      if (!configuredId) continue;
      if (ch === configuredId || (parent && parent === configuredId)) {
        return {
          ...agent.spec,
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
    for (const agent of this.#agentRegistry.list()) {
      const channelId = agent.resolveChannelId({ configRepo: this.#configRepo, env: this.#env });
      if (channelId) {
        list.push({ ...agent.spec, channelId });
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
