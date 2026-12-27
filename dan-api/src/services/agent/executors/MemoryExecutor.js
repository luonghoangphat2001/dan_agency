'use strict';

const localization = require('@lang');
const AiToolName = require('@enums/ai-tool-name.enum');
const BaseDomainExecutor = require('@services/agent/core/BaseDomainExecutor');

const SUPPORTED_TOOLS = Object.freeze([
  AiToolName.SAVE_MEMORY,
  AiToolName.RECALL_MEMORY,
  AiToolName.DELETE_MEMORY,
]);

/**
 * Cohesive domain executor for long-term user memory tools via InsightRepository.
 */
class MemoryExecutor extends BaseDomainExecutor {
  /** @type {import('@models/InsightRepository')|null} */
  #insightRepo;

  constructor(insightRepo = null) {
    super();
    this.#insightRepo = insightRepo;
  }

  getSupportedTools() {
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
