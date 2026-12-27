'use strict';

const localization = require('@lang');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');

const SUPPORTED_TOOLS = Object.freeze([
  AiToolName.SAVE_MEMORY,
  AiToolName.RECALL_MEMORY,
  AiToolName.DELETE_MEMORY,
]);

/**
 * Cohesive domain executor for long-term user memory tools via InsightRepository.
 */
class MemoryExecutor extends ActionExecutor {
  /** @type {import('@modules/ai/repositories/InsightRepository')|null} */
  #insightRepo;

  constructor(insightRepo = null) {
    super();
    this.#insightRepo = insightRepo;
  }

  getSupportedActions() {
    return SUPPORTED_TOOLS;
  }

  async execute(toolName, args, context) {
    if (!this.#insightRepo || !context) {
      if (toolName === AiToolName.RECALL_MEMORY) return JSON.stringify([]);
      return JSON.stringify({ ok: false, reason: 'memory unavailable' });
    }

    switch (toolName) {
      case AiToolName.SAVE_MEMORY:
        await this.#insightRepo.upsert(
          context.userId,
          context.platform,
          context.channelId,
          args.key,
          args.value,
          args.source || undefined
        );
        return JSON.stringify({ ok: true, message: localization.t('tools.save_memory.saved', { key: args.key }) });
      case AiToolName.RECALL_MEMORY: {
        const mems = await this.#insightRepo.findByUser(context.userId, context.platform);
        return JSON.stringify(mems);
      }
      case AiToolName.DELETE_MEMORY:
        await this.#insightRepo.remove(context.userId, context.platform, args.key);
        return JSON.stringify({ ok: true, deletedKey: args.key });
      default:
        throw new Error(`Unsupported memory tool: ${toolName}`);
    }
  }
}

module.exports = MemoryExecutor;
