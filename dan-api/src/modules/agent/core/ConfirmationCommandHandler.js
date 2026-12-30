'use strict';

const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const GoalHorizon = require('@modules/agent/enums/goal-horizon.enum');
const {
  ERP_WRITE_TOOL_RESOURCE,
  canAccessErpResource,
} = require('@modules/agent/enums/erp-scope.enum');

// The prompt tells users to write "đần xác nhận …". Bots strip that name, the web chat does not.
const CONFIRM_COMMAND_REGEX = /^(?:đần\s+)?(?:xác\s*nhận|xac\s*nhan|confirm)\s+(ACT-[A-Z0-9]{4,12})\b/i;
const CANCEL_COMMAND_REGEX = /^(?:đần\s+)?(?:hủy|huy|cancel)\s+(ACT-[A-Z0-9]{4,12})\b/i;

const ERP_ACTION_LABEL = Object.freeze({
  create: 'Tạo mới',
  update: 'Cập nhật',
  delete: '⚠️ XÓA',
});

const ERP_RESOURCE_LABEL = Object.freeze({
  products: 'sản phẩm',
  categories: 'danh mục sản phẩm',
  customers: 'khách hàng',
  orders: 'đơn hàng',
});

/** Refusals of dan_logistics that the user can act on. */
const REORDER_REFUSALS = Object.freeze({
  action_approval_required: 'tổng tiền từ 500.000 VND trở lên phải được CEO duyệt trước, nên chưa lập bản nháp',
  unit_cost_missing: 'có sản phẩm thiếu hàng nhưng chưa nhập giá vốn, nên không tính được tổng tiền',
  agent_not_active: 'agent `dan_logistics` đang không hoạt động',
  ssot_resource_not_found: 'có ID sản phẩm không tồn tại',
});

/**
 * Deterministic 2-step confirmation & cancellation handler (Command Pattern).
 * Intercepts "xác nhận ACT-XXXXXX" / "hủy ACT-XXXXXX" without LLM involvement
 * and executes confirmed mutating OpenClaw agent commands.
 */
class ConfirmationCommandHandler {
  /** @type {import('@modules/openclaw/services/OpenClawService')} */
  #openClaw;
  /** @type {import('@modules/ai/services/PendingConfirmationService')} */
  #confirmationService;

  /**
   * @param {{ openClawService: import('@modules/openclaw/services/OpenClawService'), confirmationService: import('@modules/ai/services/PendingConfirmationService') }} deps
   */
  constructor({ openClawService, confirmationService }) {
    this.#openClaw = openClawService;
    this.#confirmationService = confirmationService;
  }

  /**
   * Format a human-readable Vietnamese summary of a pending mutating command.
   * @param {string} toolName
   * @param {object} [args={}]
   * @returns {string}
   */
  summarizePendingAction(toolName, args = {}) {
    switch (toolName) {
      case AiToolName.AGENT_LIFECYCLE_CONTROL:
        return `Đổi trạng thái agent \`${args.agentId}\` sang **${args.toState}** (Lý do: ${args.reason})`;
      case AiToolName.AGENT_TASK_ASSIGN:
        return `Giao việc "${args.title}" cho agent \`${args.targetAgentId}\` (Ưu tiên: ${args.priority ?? 50})`;
      case AiToolName.AGENT_GOAL_CREATE:
        return `Tạo mục tiêu "${args.title}" cho agent \`${args.agentId}\` (${args.horizon}, KPI: ${args.metric}=${args.targetValue})`;
      case AiToolName.AGENT_WORKFLOW_CONTROL:
        return `${args.action === 'pause' ? 'Tạm dừng' : 'Tiếp tục'} workflow \`${args.workflowId}\` (Lý do: ${args.reason})`;
      case AiToolName.COMPANY_PRODUCT_MANAGE:
      case AiToolName.COMPANY_CATEGORY_MANAGE:
      case AiToolName.COMPANY_CUSTOMER_MANAGE:
      case AiToolName.COMPANY_ORDER_MANAGE: {
        const resource = ERP_WRITE_TOOL_RESOURCE[toolName];
        const actLabel = ERP_ACTION_LABEL[args.action] || args.action;
        const resLabel = ERP_RESOURCE_LABEL[resource] || resource;
        const target = args.id ? ` \`${args.id}\`` : '';
        const detail = this.#formatErpSummaryDetail(resource, args.action, args.payload || {});
        return `${actLabel} ${resLabel}${target}${detail ? ` (${detail})` : ''}`;
      }
      case AiToolName.LOGISTICS_REORDER:
        return `Kiểm tra tồn kho sản phẩm ${args.productIds.join(', ')} và lập bản nháp đơn nhập từ **${args.supplierName}** cho phần thiếu (giao ${args.expectedDeliveryDate})`;
      default:
        return `${toolName}(${JSON.stringify(args)})`;
    }
  }

  #formatErpSummaryDetail(resource, action, payload) {
    if (action === 'delete') {
      return payload.reason ? `Lý do: ${payload.reason}` : 'Xóa mềm khỏi hệ thống';
    }
    const parts = [];
    if (payload.name) parts.push(`Tên: ${payload.name}`);
    if (payload.sku) parts.push(`SKU: ${payload.sku}`);
    if (payload.price !== undefined) parts.push(`Giá: ${Number(payload.price).toLocaleString('vi-VN')} VND`);
    if (payload.qty !== undefined) parts.push(`SL: ${payload.qty}`);
    if (payload.email) parts.push(`Email: ${payload.email}`);
    if (payload.phone) parts.push(`SĐT: ${payload.phone}`);
    if (payload.status) parts.push(`Trạng thái: ${payload.status}`);
    if (Array.isArray(payload.items) && payload.items.length) {
      parts.push(`${payload.items.length} sản phẩm`);
    }
    return parts.join(', ');
  }

  /**
   * Attempt to intercept a confirmation or cancellation command.
   * Returns null if the message is not a confirmation/cancellation command.
   * @param {string} latestPrompt
   * @param {object|null} context
   * @param {import('@modules/agent/core/AgentRunTracer')|null} tracer
   * @returns {Promise<string|null>}
   */
  async tryHandle(latestPrompt, context, tracer = null) {
    const trimmed = String(latestPrompt || '').trim();
    const cancelMatch = CANCEL_COMMAND_REGEX.exec(trimmed);
    if (cancelMatch) {
      return this.#handleCancel(cancelMatch[1], context);
    }

    const confirmMatch = CONFIRM_COMMAND_REGEX.exec(trimmed);
    if (!confirmMatch) return null;

    return this.#handleConfirm(confirmMatch[1], context, tracer);
  }

  #hasConfirmPermission(context) {
    if (!context) return false;
    if (context.isCeo || context.authorizedOperator) return true;
    return Array.isArray(context.allowedAgentIds) && context.allowedAgentIds.length > 0;
  }

  #handleCancel(actionId, context) {
    if (!this.#hasConfirmPermission(context)) {
      return '❌ Chỉ CEO hoặc thành viên được ủy quyền điều phối agent mới có quyền hủy lệnh.';
    }
    const res = this.#confirmationService.cancel({
      actionId,
      userId: context.userId,
      channelId: context.channelId,
    });
    return res.ok
      ? `🛑 Đã hủy lệnh chờ xác nhận \`${actionId.toUpperCase()}\`.`
      : `❌ Không thể hủy \`${actionId.toUpperCase()}\` (${res.code}).`;
  }

  async #handleConfirm(actionId, context, tracer) {
    if (!this.#hasConfirmPermission(context)) {
      return '❌ Chỉ CEO hoặc thành viên được ủy quyền điều phối agent mới có quyền xác nhận lệnh.';
    }

    const check = this.#confirmationService.consume({
      actionId,
      userId: context.userId,
      channelId: context.channelId,
      messageId: context.messageId || null,
    });
    if (!check.ok) {
      return `❌ Xác nhận thất bại cho \`${actionId.toUpperCase()}\`: \`${check.code}\`.`;
    }

    const { entry } = check;
    const tStep = Date.now();
    try {
      const result = await this.#executeConfirmedAction(entry, context);
      await tracer?.recordStep({
        toolName: `${entry.toolName}:confirmed`,
        toolInput: entry.args,
        toolOutput: result,
        durationMs: Date.now() - tStep,
      });
      return result.replyText;
    } catch (err) {
      await tracer?.recordStep({
        toolName: `${entry.toolName}:confirmed_error`,
        toolInput: entry.args,
        toolOutput: { ok: false, error: err.message },
        durationMs: Date.now() - tStep,
      });
      return `❌ Thực thi lệnh \`${entry.toolName}\` thất bại: ${err.message}`;
    }
  }

  async #executeReorder(args, requestId) {
    let result;
    try {
      result = await this.#openClaw.reorderStock({ requestId, ...args });
    } catch (err) {
      const reason = REORDER_REFUSALS[err.code];
      if (!reason) throw err;
      return { ok: false, code: err.code, replyText: `❌ Chưa lập được bản nháp đơn nhập: ${reason}.` };
    }

    if (result.status === 'no_shortage') {
      return {
        ok: true,
        data: result,
        replyText: '✅ Các sản phẩm đã chọn đều đạt mức tồn an toàn, không cần nhập thêm nên không lập bản nháp.',
      };
    }

    const money = (value) => `${Number(value).toLocaleString('vi-VN')} VND`;
    const lines = result.proposal.evidence.map((item) =>
      `• Sản phẩm \`${item.product_id}\`: tồn ${item.quantity}, mức an toàn ${item.security_stock}, đề xuất nhập **${item.reorder_quantity}** (${money(item.estimated_cost)})`
    );
    const total = result.proposal.requested_actions[0].payload.total_amount;
    const number = result.receipt.resource_number || result.receipt.resource_id;
    return {
      ok: true,
      data: result,
      replyText: `✅ Đã lập bản nháp đơn nhập \`${number}\` từ **${args.supplierName}**.\n${lines.join('\n')}\nTổng dự kiến: **${money(total)}**. Bản nháp chưa phải đơn đặt hàng, cần người kiểm tra trên Dashboard.`,
    };
  }

  async #executeConfirmedAction(entry, context) {
    const { toolName, args, actionId } = entry;
    const actorId = String(context.userId);
    const idempotencyKey = `dan-confirm:${actionId}`;

    if (toolName === AiToolName.AGENT_LIFECYCLE_CONTROL) {
      const agentsRes = await this.#openClaw.getDashboardAgents();
      const target = (agentsRes?.agents || []).find((a) => a.agentId === args.agentId);
      if (!target) {
        return { ok: false, replyText: `❌ Không tìm thấy agent \`${args.agentId}\` trên OpenClaw.` };
      }
      if (String(target.lifecycleStatus || '').toUpperCase() === String(args.toState || '').toUpperCase()) {
        return {
          ok: true,
          alreadyInState: true,
          data: target,
          replyText: `✅ Agent \`${args.agentId}\` hiện đã ở trạng thái **${args.toState}**.`,
        };
      }
      const res = await this.#openClaw.controlDashboardAgent(args.agentId, {
        toState: args.toState,
        expectedVersion: target.stateVersion,
        actorId,
        reason: args.reason,
      });
      return {
        ok: true,
        data: res,
        replyText: `✅ Đã chuyển agent \`${args.agentId}\` sang trạng thái **${args.toState}**.`,
      };
    }

    if (toolName === AiToolName.AGENT_TASK_ASSIGN) {
      const res = await this.#openClaw.executeCeoCommand('agent.task.assign', {
        actorId,
        idempotencyKey,
        payload: {
          targetAgentId: args.targetAgentId,
          title: args.title,
          instructions: args.instructions,
          ...(args.priority !== undefined ? { priority: Number(args.priority) } : {}),
        },
      });
      return {
        ok: true,
        data: res,
        replyText: `✅ Đã giao việc **"${args.title}"** cho \`${args.targetAgentId}\`.`,
      };
    }

    if (toolName === AiToolName.AGENT_GOAL_CREATE) {
      const normalizedHorizon = GoalHorizon.ALIAS_MAP[String(args.horizon || '').toLowerCase()] || GoalHorizon.MONTH;
      const nowIso = new Date().toISOString();
      const deadlineIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
      const res = await this.#openClaw.executeCeoCommand('goal.create', {
        actorId,
        idempotencyKey,
        payload: {
          horizon: normalizedHorizon,
          title: args.title,
          ownerType: 'agent',
          ownerId: args.agentId,
          target: { metric: args.metric, value: args.targetValue },
          startsAt: nowIso,
          deadlineAt: deadlineIso,
        },
      });
      return {
        ok: true,
        data: res,
        replyText: `✅ Đã tạo mục tiêu **"${args.title}"** cho \`${args.agentId}\`.`,
      };
    }

    if (toolName === AiToolName.AGENT_WORKFLOW_CONTROL) {
      const detail = await this.#openClaw.getDashboardWorkflowDetail(args.workflowId);
      const expectedVersion = detail?.workflow?.state_version || detail?.state_version || 1;
      const commandName = args.action === 'pause' ? 'workflow.pause' : 'workflow.resume';
      const res = await this.#openClaw.executeCeoCommand(commandName, {
        actorId,
        idempotencyKey,
        payload: {
          workflowId: args.workflowId,
          expectedVersion,
          reason: args.reason,
        },
      });
      return {
        ok: true,
        data: res,
        replyText: `✅ Đã ${args.action === 'pause' ? 'tạm dừng' : 'tiếp tục'} quy trình theo yêu cầu.`,
      };
    }

    if (ERP_WRITE_TOOL_RESOURCE[toolName]) {
      const resource = ERP_WRITE_TOOL_RESOURCE[toolName];
      if (!canAccessErpResource(context, resource)) {
        return {
          ok: false,
          replyText: `🔒 Bạn không có quyền thực thi thay đổi trên tài nguyên \`${resource}\`.`,
        };
      }
      const res = await this.#openClaw.mutateCompanyResource(resource, args.action, {
        id: args.id || null,
        payload: args.payload || {},
        idempotencyKey,
      });
      const item = res?.data || res || {};
      const actLabel = ERP_ACTION_LABEL[args.action] || args.action;
      const resLabel = ERP_RESOURCE_LABEL[resource] || resource;
      const ref = item.number || item.sku || item.slug || item.email || item.id || args.id || '';
      const namePart = item.name ? ` **${item.name}**` : '';
      const totalPart = resource === 'orders' && item.total !== undefined
        ? ` — Tổng: **${Number(item.total).toLocaleString('vi-VN')} ${item.currency || 'VND'}**`
        : '';
      return {
        ok: true,
        data: res,
        replyText: `✅ ${actLabel} ${resLabel}${namePart}${ref ? ` (\`${ref}\`)` : ''}${totalPart} thành công.`,
      };
    }

    if (toolName === AiToolName.LOGISTICS_REORDER) {
      return this.#executeReorder(args, idempotencyKey);
    }

    return { ok: false, replyText: `❌ Không hỗ trợ thực thi công cụ \`${toolName}\`.` };
  }
}

module.exports = ConfirmationCommandHandler;
