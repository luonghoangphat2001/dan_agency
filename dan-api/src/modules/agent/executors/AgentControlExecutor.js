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

  #canControlAgent(targetAgentId, context) {
    if (!context) return false;
    if (context.isCeo) return true;
    const allowed = Array.isArray(context.allowedAgentIds) ? context.allowedAgentIds : null;
    if (allowed && allowed.length > 0) {
      if (allowed.includes('*')) return true;
      return Boolean(targetAgentId && allowed.includes(String(targetAgentId)));
    }
    return Boolean(context.authorizedOperator);
  }

  #hasAnyAgentPermission(context) {
    if (!context) return false;
    if (context.isCeo || context.authorizedOperator) return true;
    return Array.isArray(context.allowedAgentIds) && context.allowedAgentIds.length > 0;
  }

  #deny(message = 'Agent control is restricted to authorized CEO or agent coordinators.') {
    return JSON.stringify({
      ok: false,
      code: 'permission_denied',
      message,
    });
  }

  async execute(toolName, args, context) {
    if (!this.#hasAnyAgentPermission(context)) {
      return this.#deny();
    }

    if (toolName === AiToolName.AGENT_STATUS) {
      const requestedAgentId = args?.agentId || context?.boundAgentId || null;
      if (requestedAgentId && !this.#canControlAgent(requestedAgentId, context)) {
        return this.#deny(`You do not have permission to inspect agent '${requestedAgentId}'.`);
      }
      const res = await this.#openClaw.getDashboardAgents();
      const agents = Array.isArray(res?.agents) ? res.agents : [];
      const allowedList = Array.isArray(context?.allowedAgentIds) && !context?.isCeo && !context.allowedAgentIds.includes('*')
        ? context.allowedAgentIds
        : null;
      const scoped = allowedList
        ? agents.filter((a) => allowedList.includes(a.agentId))
        : agents;
      const filtered = args?.agentId ? scoped.filter((a) => a.agentId === args.agentId) : scoped;
      return { ok: true, count: filtered.length, agents: filtered };
    }

    if (toolName === AiToolName.AGENT_ANALYSIS_REQUEST) {
      if (!context?.isCeo && !this.#canControlAgent(context?.boundAgentId, context)) {
        return this.#deny('Strategic analysis request requires CEO or bound agent coordinator privileges.');
      }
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
      const normalizedArgs = this.#normalizeMutatingArgs(toolName, args, context);
      const targetAgentId = toolName === AiToolName.AGENT_WORKFLOW_CONTROL
        ? (context?.boundAgentId || null)
        : (normalizedArgs.targetAgentId || normalizedArgs.agentId || context?.boundAgentId || null);

      if (!this.#canControlAgent(targetAgentId, context)) {
        return this.#deny(`You do not have permission to control agent '${targetAgentId || 'unknown'}'.`);
      }

      const summary = this.#confirmationHandler.summarizePendingAction(toolName, normalizedArgs);
      const { actionId, expiresAt } = this.#confirmationService.createPending({
        userId: context.userId,
        channelId: context.channelId,
        triggerMessageId: context.messageId || null,
        toolName,
        args: normalizedArgs,
        summary,
      });
      return { ok: true, pendingConfirmation: true, actionId, expiresAt, summary };
    }

    throw new Error(`Unsupported agent control tool: ${toolName}`);
  }

  #normalizeMutatingArgs(toolName, args = {}, context = null) {
    const safeArgs = { ...(args || {}) };
    const fallbackPrompt = String(context?.latestPrompt || '').trim();
    const fallbackAgentId = context?.boundAgentId || 'dan_ops';

    if (toolName === AiToolName.AGENT_TASK_ASSIGN) {
      safeArgs.targetAgentId = String(safeArgs.targetAgentId || safeArgs.agentId || fallbackAgentId).trim();
      const rawTitle = String(safeArgs.title || '').trim();
      safeArgs.title = rawTitle.length >= 3 ? rawTitle.slice(0, 120) : (fallbackPrompt.slice(0, 120) || 'Nhiệm vụ từ CEO');
      const rawInstr = String(safeArgs.instructions || safeArgs.description || '').trim();
      safeArgs.instructions = rawInstr.length >= 3 ? rawInstr : (fallbackPrompt || safeArgs.title);
      if (safeArgs.priority !== undefined) {
        const p = Number(safeArgs.priority);
        safeArgs.priority = Number.isFinite(p) ? Math.min(100, Math.max(1, Math.round(p))) : 50;
      }
    } else if (toolName === AiToolName.AGENT_GOAL_CREATE) {
      safeArgs.agentId = String(safeArgs.agentId || safeArgs.targetAgentId || fallbackAgentId).trim();
      const rawTitle = String(safeArgs.title || '').trim();
      safeArgs.title = rawTitle.length >= 3 ? rawTitle.slice(0, 120) : (fallbackPrompt.slice(0, 120) || 'Mục tiêu KPI từ CEO');
      safeArgs.metric = String(safeArgs.metric || 'completion_rate').trim();
      safeArgs.targetValue = Number.isFinite(Number(safeArgs.targetValue)) ? Number(safeArgs.targetValue) : 100;
      safeArgs.horizon = String(safeArgs.horizon || 'month').trim();
    }

    return safeArgs;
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
