'use strict';

const crypto = require('crypto');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');

const MUTATING_AGENT_TOOLS = Object.freeze([
  AiToolName.AGENT_LIFECYCLE_CONTROL,
  AiToolName.AGENT_TASK_ASSIGN,
  AiToolName.AGENT_GOAL_CREATE,
  AiToolName.AGENT_WORKFLOW_CONTROL,
]);

const SUPPORTED_TOOLS = Object.freeze([
  AiToolName.AGENT_STATUS,
  AiToolName.AGENT_ANALYSIS_REQUEST,
  ...MUTATING_AGENT_TOOLS,
]);

/**
 * Cohesive domain executor for OpenClaw 5-agent control tools (`agent_*`).
 * Owns CEO RBAC, 2-step confirmation staging, execution, and reply formatting.
 */
class AgentControlExecutor extends ActionExecutor {
  /** @type {import('@modules/openclaw/services/OpenClawService')} */
  #openClaw;
  /** @type {import('@modules/ai/services/PendingConfirmationService')} */
  #confirmationService;
  /** @type {import('@modules/agent/core/ConfirmationCommandHandler')} */
  #confirmationHandler;

  constructor({ openClawService, confirmationService, confirmationHandler }) {
    super();
    this.#openClaw = openClawService;
    this.#confirmationService = confirmationService;
    this.#confirmationHandler = confirmationHandler;
  }

  getSupportedActions() {
    return SUPPORTED_TOOLS;
  }

  async execute(toolName, args, context) {
    if (!context?.authorizedOperator) {
      return JSON.stringify({
        ok: false,
        code: 'permission_denied',
        message: 'Agent control is restricted to authorized CEO operators.',
      });
    }

    if (toolName === AiToolName.AGENT_STATUS) {
      const res = await this.#openClaw.getDashboardAgents();
      const agents = Array.isArray(res?.agents) ? res.agents : [];
      const filtered = args?.agentId ? agents.filter((a) => a.agentId === args.agentId) : agents;
      return { ok: true, count: filtered.length, agents: filtered };
    }

    if (toolName === AiToolName.AGENT_ANALYSIS_REQUEST) {
      const idempotencyKey = `dan-chat:${context.messageId || crypto.randomUUID()}`;
      return this.#openClaw.executeCeoCommand('analysis.request', {
        actorId: String(context.userId),
        idempotencyKey,
        payload: {
          question: String(args.question || '').trim(),
          ...(args.scope ? { scope: String(args.scope).trim() } : {}),
        },
      });
    }

    if (MUTATING_AGENT_TOOLS.includes(toolName)) {
      const summary = this.#confirmationHandler.summarizePendingAction(toolName, args);
      const { actionId, expiresAt } = this.#confirmationService.createPending({
        userId: context.userId,
        channelId: context.channelId,
        triggerMessageId: context.messageId || null,
        toolName,
        args,
        summary,
      });
      return { ok: true, pendingConfirmation: true, actionId, expiresAt, summary };
    }

    throw new Error(`Unsupported agent control tool: ${toolName}`);
  }

  format(toolName, data) {
    if (toolName === AiToolName.AGENT_STATUS) {
      const agents = data.agents || [];
      if (!agents.length) return '🤖 Không tìm thấy agent nào trong OpenClaw.';
      const lines = agents.map((a) =>
        `• \`${a.agentId}\` (${a.department}) — Trạng thái: **${a.lifecycleStatus}** (v${a.stateVersion}) | Hoạt động: ${a.activityStatus} | Workflows: ${a.workflowCount ?? 0}`
      );
      return `🤖 **Trạng thái 5 Agent OpenClaw (${agents.length})**\n\n${lines.join('\n')}`;
    }

    if (toolName === AiToolName.AGENT_ANALYSIS_REQUEST) {
      return '📊 **Đã gửi yêu cầu phân tích chiến lược cho hệ thống.**';
    }

    return null;
  }
}

module.exports = AgentControlExecutor;
