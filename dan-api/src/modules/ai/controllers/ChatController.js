'use strict';

const crypto = require('crypto');
const ApiResponse = require('@utils/ApiResponse');

/**
 * Handles AI chat requests from the web dashboard via the full AgentLoop (with RBAC & tools).
 */
class ChatController {
  /** @type {import('../services/AIService')} */
  #aiService;
  /** @type {import('@modules/openclaw/services/OpenClawService')|null} */
  #openClawService;

  /**
   * @param {import('../services/AIService')} aiService
   * @param {import('@modules/openclaw/services/OpenClawService')|null} [openClawService=null]
   */
  constructor(aiService, openClawService = null) {
    this.#aiService = aiService;
    this.#openClawService = openClawService;
    this.handle = this.handle.bind(this);
  }

  async handle(req, res) {
    const { message, model, channelId: requestedChannelId } = req.body || {};
    if (!message || typeof message !== 'string' || !message.trim()) {
      return ApiResponse.badRequest(res, 'No message', 'MISSING_MESSAGE');
    }

    const userId = String(req.user?.userId || req.user?.id || 'web_user');
    const username = req.user?.username || 'Web User';
    const channelId = requestedChannelId ? String(requestedChannelId) : `web_${userId}`;
    const messageId = `web_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const selectedModel = model && model !== 'auto' ? model : null;

    try {
      const response = typeof this.#aiService.agentChat === 'function'
        ? await this.#aiService.agentChat({
          channelId,
          messageId,
          userId,
          username,
          prompt: message.trim(),
          platform: 'web',
          openClawService: this.#openClawService,
          model: selectedModel,
        })
        : await this.#aiService.chatOnce(
          [{ role: 'user', content: message.trim() }],
          selectedModel
        );
      return ApiResponse.success(res, { response, model: selectedModel || 'default' });
    } catch (err) {
      console.error('[ChatController] chat failed:', err);
      return ApiResponse.serverError(res, err.message, 'CHAT_EXECUTION_ERROR');
    }
  }
}

module.exports = ChatController;
