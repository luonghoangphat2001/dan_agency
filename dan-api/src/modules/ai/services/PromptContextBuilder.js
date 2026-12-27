'use strict';

const Database = require('@shared/database/Database');
const InsightRepository = require('@modules/ai/repositories/InsightRepository');
const AgentBriefService = require('@modules/agent/briefs/AgentBriefService');
const localization = require('@lang');

/**
 * Builder responsible for assembling conversation history, orchestration skill,
 * bound agent brief, and recalled user memories into an agent-ready prompt context.
 */
class PromptContextBuilder {
  /** @type {import('@modules/ai/repositories/ConversationRepository')} */
  #conversationRepo;
  /** @type {import('@modules/ai/repositories/InsightRepository')|null} */
  #insightRepo;
  /** @type {import('@modules/agent/skills/SkillService')} */
  #skillService;
  /** @type {AgentBriefService} */
  #briefService;

  /**
   * @param {{ conversationRepo: import('@modules/ai/repositories/ConversationRepository'), insightRepo?: import('@modules/ai/repositories/InsightRepository')|null, skillService: import('@modules/agent/skills/SkillService'), briefService?: AgentBriefService }} deps
   */
  constructor({ conversationRepo, insightRepo = null, skillService, briefService = null }) {
    this.#conversationRepo = conversationRepo;
    this.#insightRepo = insightRepo;
    this.#skillService = skillService;
    this.#briefService = briefService || new AgentBriefService();
  }

  /**
   * Load recent channel history and append the latest user message.
   * @param {string} channelId
   * @param {string} userContent
   * @param {number} [limit=10]
   * @returns {Promise<Array<{ role: string, content: string }>>}
   */
  async buildMessages(channelId, userContent, limit = 10) {
    const history = await this.#conversationRepo.findByChannel(channelId, limit);
    return [
      ...history.map((h) => ({ role: h.role, content: h.content })),
      { role: 'user', content: userContent },
    ];
  }

  /**
   * Assemble enhanced system prompt with orchestration skill, bound agent brief,
   * and user long-term memory.
   * @param {{ baseSystemPrompt: string, userId: string, platform?: string|null, boundAgent?: object|null }} params
   * @returns {Promise<{ systemPrompt: string, insightRepo: import('@modules/ai/repositories/InsightRepository')|null }>}
   */
  async buildAgentSystemPrompt({ baseSystemPrompt, userId, platform = null, boundAgent = null }) {
    let prompt = baseSystemPrompt;

    const orchestrationSkill = this.#skillService.getSkill('openclaw-orchestration');
    if (orchestrationSkill?.content) {
      prompt += '\n\n' + orchestrationSkill.content;
    }

    if (boundAgent?.agentId) {
      const briefBlock = this.#briefService.formatForPrompt(boundAgent.agentId);
      if (briefBlock) {
        prompt += '\n\n' + briefBlock;
      }
    }

    let resolvedRepo = this.#insightRepo;
    try {
      if (!resolvedRepo) {
        const db = await Database.getInstance();
        resolvedRepo = new InsightRepository(db);
      }
      const mems = await resolvedRepo.findByUser(userId, platform || 'unknown');
      if (mems && mems.length > 0) {
        const memStr = mems.map((m) => `- ${m.mem_key}: ${m.mem_value}`).join('\n');
        const header = localization.t('agent.system.user_memory_header');
        prompt += `\n\n${header}\n${memStr}`;
      }
    } catch (_) { /* memory lookup does not block main flow */ }

    return { systemPrompt: prompt, insightRepo: resolvedRepo };
  }
}

module.exports = PromptContextBuilder;
