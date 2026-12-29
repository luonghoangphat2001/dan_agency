'use strict';

const SkillService = require('@modules/agent/skills/SkillService');
const ProviderFallbackRunner = require('@modules/ai/providers/ProviderFallbackRunner');
const OperatorAuthorizer = require('@modules/ai/services/OperatorAuthorizer');
const PromptContextBuilder = require('@modules/ai/services/PromptContextBuilder');
const localization = require('@lang');
const { getProviderMeta } = require('@modules/ai/providers/ProviderCatalog');

/**
 * AI business-logic Facade.
 * Coordinates prompt building, provider fallback execution, operator RBAC,
 * and conversation persistence without mixing provider/loop internals.
 */
class AIService {
  /** @type {import('@modules/system/repositories/ConfigRepository')} */
  #configRepo;
  /** @type {import('@modules/ai/repositories/ConversationRepository')} */
  #conversationRepo;
  /** @type {SkillService} */
  #skillService;
  /** @type {ProviderFallbackRunner} */
  #fallbackRunner;
  /** @type {OperatorAuthorizer} */
  #authorizer;
  /** @type {PromptContextBuilder} */
  #contextBuilder;

  /**
   * @param {import('@modules/system/repositories/ConfigRepository')} configRepo
   * @param {import('@modules/ai/repositories/ConversationRepository')} conversationRepo
   * @param {import('@modules/ai/repositories/InsightRepository')|null} [insightRepo=null]
   * @param {SkillService|null} [skillService=null]
   * @param {object} [options={}]
   */
  constructor(
    configRepo,
    conversationRepo,
    insightRepo = null,
    skillService = null,
    { fallbackRunner = null, authorizer = null, contextBuilder = null, userRepo = null } = {}
  ) {
    this.#configRepo = configRepo;
    this.#conversationRepo = conversationRepo;
    this.#skillService = skillService || new SkillService();
    this.#fallbackRunner = fallbackRunner || new ProviderFallbackRunner(configRepo, this.#skillService);
    this.#authorizer = authorizer || new OperatorAuthorizer(configRepo, process.env, userRepo);
    this.#contextBuilder = contextBuilder || new PromptContextBuilder({
      conversationRepo,
      insightRepo,
      skillService: this.#skillService,
    });
  }

  /**
   * Returns the injected SkillService instance.
   * @returns {SkillService}
   */
  getSkillService() {
    return this.#skillService;
  }

  /**
   * Send a message with full channel-history context and persist both turns.
   * @param {{ channelId: string, userId: string, username: string, prompt: string, platform?: string|null }} opts
   * @returns {Promise<string>}
   */
  async chat({ channelId, userId, username, prompt, platform = null }) {
    const { activeModel, systemPrompt } = await this.#resolveBaseConfig(platform);
    const messages = await this.#contextBuilder.buildMessages(channelId, prompt);

    console.log(`[AIService] chat | platform=${platform} model=${activeModel} user=${username}(${userId}) channel=${channelId} prompt="${prompt.slice(0, 80)}${prompt.length > 80 ? '…' : ''}"`);

    const t0 = Date.now();
    const { result, usedProvider } = await this.#fallbackRunner.runChat('chat', activeModel, messages, systemPrompt);
    return this.#persistAndReturn({ channelId, userId, username, prompt, result, usedProvider, elapsedMs: Date.now() - t0, tag: 'done' });
  }

  /**
   * Chat with extra context injected for this turn only (persists original prompt).
   * @param {{ channelId: string, userId: string, username: string, prompt: string, context: string, platform?: string|null }} opts
   * @returns {Promise<string>}
   */
  async chatWithContext({ channelId, userId, username, prompt, context, platform = null }) {
    const { activeModel, systemPrompt } = await this.#resolveBaseConfig(platform);
    const augmentedPrompt = localization.t('agent.system.augmented_prompt', { context, prompt });
    const messages = await this.#contextBuilder.buildMessages(channelId, augmentedPrompt);

    console.log(`[AIService] chatWithContext | platform=${platform} model=${activeModel} user=${username}(${userId}) channel=${channelId} prompt="${prompt.slice(0, 80)}"`);

    const t0 = Date.now();
    const { result, usedProvider } = await this.#fallbackRunner.runChat('chat', activeModel, messages, systemPrompt);
    return this.#persistAndReturn({ channelId, userId, username, prompt, result, usedProvider, elapsedMs: Date.now() - t0, tag: 'done' });
  }

  /**
   * Agent-mode chat: orchestrates tool calls via AgentLoop with provider fallback.
   * @param {object} opts
   * @returns {Promise<string>}
   */
  async agentChat({
    channelId,
    parentChannelId = null,
    messageId = null,
    userId,
    username,
    prompt,
    platform = null,
    openClawService,
    schedulerService = null,
    boundAgent = null,
    model = null,
  }) {
    const { activeModel, systemPrompt: baseSystemPrompt } = await this.#resolveBaseConfig(platform);
    const primaryModel = model && model !== 'auto' ? model : activeModel;
    const messages = await this.#contextBuilder.buildMessages(channelId, prompt);

    console.log(`[AIService] agentChat | platform=${platform} model=${primaryModel} user=${username}(${userId}) channel=${channelId} prompt="${prompt.slice(0, 80)}${prompt.length > 80 ? '…' : ''}"`);

    const { systemPrompt, insightRepo } = await this.#contextBuilder.buildAgentSystemPrompt({
      baseSystemPrompt,
      userId,
      platform,
      boundAgent,
    });

    const access = typeof this.#authorizer.resolveAccess === 'function'
      ? await this.#authorizer.resolveAccess(userId, platform, {
        channelId,
        parentChannelId,
        boundAgentId: boundAgent?.agentId || null,
        username,
      })
      : {
        isCeo: this.#authorizer.isAuthorized(userId, platform, { channelId, parentChannelId }),
        authorizedOperator: this.#authorizer.isAuthorized(userId, platform, { channelId, parentChannelId }),
        allowedAgentIds: [],
        userRole: null,
        username: null,
      };

    const context = {
      userId,
      platform: platform || 'unknown',
      channelId,
      parentChannelId,
      messageId,
      username,
      boundAgentId: boundAgent?.agentId || null,
      forcedAllowedToolNames: Array.isArray(boundAgent?.allowedTools) ? [...boundAgent.allowedTools] : null,
      isCeo: access.isCeo,
      authorizedOperator: access.authorizedOperator,
      allowedAgentIds: access.allowedAgentIds,
      linkedUsername: access.username,
      linkedRole: access.userRole,
    };

    const t0 = Date.now();
    let result;
    let usedProvider;
    try {
      ({ result, usedProvider } = await this.#fallbackRunner.runAgentLoop({
        primaryModel,
        messages,
        systemPrompt,
        openClawService,
        insightRepo,
        context,
        schedulerService,
      }));
    } catch (err) {
      console.error(`[AIService] agentChat error (${primaryModel}):`, err);
      throw new Error(`AI orchestration unavailable: ${err?.message || 'no provider available'}`);
    }

    return this.#persistAndReturn({
      channelId,
      userId,
      username,
      prompt,
      result,
      usedProvider,
      elapsedMs: Date.now() - t0,
      tag: 'agentChat done',
    });
  }

  /**
   * One-shot chat without history or persistence (used by the web dashboard).
   * @param {Array<{role: string, content: string}>} messages
   * @param {string|null} [modelOverride=null]
   * @param {string|null} [platform=null]
   * @returns {Promise<string>}
   */
  async chatOnce(messages, modelOverride = null, platform = null) {
    const { activeModel, systemPrompt } = await this.#resolveBaseConfig(platform);
    const { result } = await this.#fallbackRunner.runChat('chat', modelOverride || activeModel, messages, systemPrompt);
    return result.text ?? result;
  }

  /**
   * Get the currently active model key and its display label.
   * @param {string|null} [platform=null]
   * @returns {{ key: string, label: string }}
   */
  currentModel(platform = null) {
    const configKey = platform ? `${platform}_active_model` : 'active_model';
    const key = this.#configRepo.get(configKey) || 'gemini';
    return { key, label: getProviderMeta(key).label };
  }

  /**
   * Switch the active model and persist it.
   * @param {string} modelKey
   * @param {string|null} [platform=null]
   * @returns {Promise<string>}
   */
  async setModel(modelKey, platform = null) {
    const configKey = platform ? `${platform}_active_model` : 'active_model';
    await this.#configRepo.set(configKey, modelKey);
    const label = this.currentModel(platform).label;
    console.log(`[AIService] model switched | platform=${platform} key=${modelKey} label=${label}`);
    return label;
  }

  /**
   * Get active provider instance for Agent execution.
   * @param {string|null} [model=null]
   * @returns {import('@modules/ai/interfaces/AIProvider')}
   */
  getProvider(model = null) {
    const activeModel = model || this.#configRepo.get('active_model') || 'gemini';
    return this.#fallbackRunner.createProvider(activeModel);
  }

  /**
   * Get current model key.
   * @param {string|null} [platform=null]
   * @returns {string}
   */
  getCurrentModel(platform = null) {
    const configKey = platform ? `${platform}_active_model` : 'active_model';
    return this.#configRepo.get(configKey) || this.#configRepo.get('active_model') || 'gemini';
  }

  async #resolveBaseConfig(platform) {
    await this.#configRepo.refreshIfNeeded();
    const configKey = platform ? `${platform}_active_model` : 'active_model';
    const activeModel = this.#configRepo.get(configKey) || this.#configRepo.get('active_model') || 'gemini';
    const systemPrompt = this.#configRepo.get('system_prompt') || localization.t('agent.system.default_prompt');
    return { activeModel, systemPrompt };
  }

  async #persistAndReturn({ channelId, userId, username, prompt, result, usedProvider, elapsedMs, tag }) {
    const text = result.text ?? result;
    const tokensIn = result.tokensIn ?? 0;
    const tokensOut = result.tokensOut ?? 0;
    const savedModel = this.#fallbackRunner.resolveModelVersion(usedProvider);

    console.log(`[AIService] ${tag} | model=${savedModel} tokens=${tokensIn}in/${tokensOut}out time=${elapsedMs}ms`);

    await this.#conversationRepo.save({ channelId, userId, username, role: 'user', content: prompt, model: savedModel });
    await this.#conversationRepo.save({ channelId, userId: 'bot', username: 'Đần', role: 'assistant', content: text, model: savedModel, tokensIn, tokensOut });
    return text;
  }
}

module.exports = AIService;
