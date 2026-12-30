'use strict';

const defaultDailyBriefService = require('@modules/agent/DailyBriefService');
const defaultAiEngineClient = require('@modules/ai/services/AIEngineClient');
const ApiResponse = require('@utils/ApiResponse');
const UserRole = require('@modules/auth/enums/user-role.enum');
const AgentId = require('@modules/agent/enums/agent-id.enum');
const AgentRegistry = require('@modules/agent/core/AgentRegistry');
const ApprovalDecision = require('@modules/openclaw/enums/approval-decision.enum');
const OpenClawRequestError = require('@modules/openclaw/errors/OpenClawRequestError');

const EXCEPTION_INBOX_LIMIT = 20;
const DISCORD_SNOWFLAKE_REGEX = /^\d{15,22}$/;

const DOMAIN_CONFIG_KEYS = Object.freeze({
  ecommerceApiUrl: { key: 'domain_ecommerce_api', fallback: () => process.env.ECOMMERCE_API_URL || 'https://ecm.playerhub.io.vn' },
  ecommerceDashboardUrl: { key: 'domain_ecommerce_dashboard', fallback: () => process.env.COMPANY_DASHBOARD_BASE_URL || 'https://ecm.playerhub.io.vn/dashboard' },
  openClawUrl: { key: 'domain_openclaw', fallback: () => process.env.OPENCLAW_PUBLIC_URL || 'https://openclaw.playerhub.io.vn' },
  managerUrl: { key: 'domain_manager', fallback: () => process.env.MANAGER_PUBLIC_URL || 'https://aichat.playerhub.io.vn' },
  apiUrl: { key: 'domain_api', fallback: () => process.env.API_PUBLIC_URL || 'https://api.playerhub.io.vn' },
  learningUrl: { key: 'domain_learning', fallback: () => process.env.LEARNING_PUBLIC_URL || 'https://aichat.playerhub.io.vn' },
});

function isValidHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

class CeoController {
  #dailyBriefService;
  #aiEngineClient;
  #openClawService;
  #configRepo;
  #userRepo;

  /**
   * @param {{ dailyBriefService?: any, aiEngineClient?: any, openClawService?: any, configRepo?: any, userRepo?: any }} [deps]
   */
  constructor({
    dailyBriefService = defaultDailyBriefService,
    aiEngineClient = defaultAiEngineClient,
    openClawService = null,
    configRepo = null,
    userRepo = null,
  } = {}) {
    this.#dailyBriefService = dailyBriefService;
    this.#aiEngineClient = aiEngineClient;
    this.#openClawService = openClawService;
    this.#configRepo = configRepo;
    this.#userRepo = userRepo;

    this.getDailyBrief = this.getDailyBrief.bind(this);
    this.orchestrate = this.orchestrate.bind(this);
    this.getExceptionInbox = this.getExceptionInbox.bind(this);
    this.processApproval = this.processApproval.bind(this);
    this.getGovernance = this.getGovernance.bind(this);
    this.updateDomains = this.updateDomains.bind(this);
    this.updateUserRole = this.updateUserRole.bind(this);
    this.updateUserAccess = this.updateUserAccess.bind(this);
    this.updateActors = this.updateActors.bind(this);
  }

  /**
   * Triggers CEO 08:00 AM Daily Briefing generation.
   */
  async getDailyBrief(request, response, nextFunction) {
    try {
      const result = await this.#dailyBriefService.generateDailyBrief({
        userId: request.user?.id || 'ceo',
        sendNotification: request.query.notify === 'true',
      });
      return ApiResponse.success(response, result, 'Daily briefing generated successfully.');
    } catch (error) {
      nextFunction(error);
    }
  }

  /**
   * Triggers 5 Sub-Agent ESR Multi-Agent Orchestration.
   */
  async orchestrate(request, response, nextFunction) {
    try {
      const { prompt, executiveRole } = request.body;
      const result = await this.#aiEngineClient.orchestrateAgent({
        prompt: prompt || 'Executive operational status audit',
        userId: request.user?.id || 'ceo',
        executiveRole: executiveRole || 'ceo',
      });
      return ApiResponse.success(response, result, 'Multi-agent orchestration executed successfully.');
    } catch (error) {
      nextFunction(error);
    }
  }

  /**
   * Fetches Exception Inbox items for CEO approval.
   */
  async getExceptionInbox(_request, response, nextFunction) {
    try {
      const { items } = await this.#openClawService.listApprovals({
        status: 'pending',
        limit: EXCEPTION_INBOX_LIMIT,
      });
      const exceptions = items.map((approval) => ({
        id: approval.approvalId,
        decisionVersion: approval.decisionVersion,
        source: approval.agentId,
        severity: approval.riskLevel,
        title: approval.actionName,
        details: approval.requestSnapshot,
        status: approval.status,
        createdAt: approval.requestedAt,
        expiresAt: approval.expiresAt,
      }));
      return ApiResponse.success(response, { exceptions, count: exceptions.length });
    } catch (error) {
      return this.#respondWithOpenClawError(error, response, nextFunction);
    }
  }

  /**
   * Handles 1-Click Approval/Rejection for CEO.
   * OpenClaw owns the approval, so the request only succeeds once OpenClaw has recorded it.
   */
  async processApproval(request, response, nextFunction) {
    try {
      const { approvalId, decision, decisionVersion, reason } = request.body;
      if (!approvalId || !decision) {
        return ApiResponse.badRequest(response, 'approvalId and decision are required.', 'INVALID_PAYLOAD');
      }
      const allowedDecisions = Object.values(ApprovalDecision);
      if (!allowedDecisions.includes(decision)) {
        return ApiResponse.badRequest(response, `decision must be one of: ${allowedDecisions.join(', ')}.`, 'INVALID_DECISION');
      }
      if (!Number.isInteger(decisionVersion) || decisionVersion < 1) {
        return ApiResponse.badRequest(response, 'decisionVersion must be a positive integer.', 'INVALID_DECISION_VERSION');
      }

      const clawResult = await this.#openClawService.decideApproval(approvalId, {
        decision,
        decisionVersion,
        // OpenClaw authorizes approvers by role name; the account is kept in its audit log.
        actorId: request.user.role,
        actorAccount: request.user.username,
        reason: reason || null,
      });

      return ApiResponse.success(response, {
        approvalId,
        decision,
        reason: reason || null,
        processedAt: new Date().toISOString(),
        status: 'PROCESSED',
        openClaw: clawResult,
        message: `Approval '${approvalId}' set to '${decision}' by ${request.user.username}.`,
      });
    } catch (error) {
      return this.#respondWithOpenClawError(error, response, nextFunction);
    }
  }

  /**
   * Reports why OpenClaw did not carry out a request; anything else is an internal error.
   */
  #respondWithOpenClawError(error, response, nextFunction) {
    if (error instanceof OpenClawRequestError) {
      return ApiResponse.error(response, error.message, error.statusCode, error.code);
    }
    return nextFunction(error);
  }

  #readDomains() {
    const domains = {};
    for (const [field, spec] of Object.entries(DOMAIN_CONFIG_KEYS)) {
      const saved = this.#configRepo?.get(spec.key);
      domains[field] = saved || spec.fallback();
    }
    return domains;
  }

  #readActors() {
    return {
      ceoDiscordUserIds: this.#configRepo?.get('ceo_discord_user_ids') || process.env.CEO_DISCORD_USER_IDS || '',
      ceoTelegramUserIds: this.#configRepo?.get('ceo_telegram_user_ids') || process.env.CEO_TELEGRAM_USER_IDS || '',
      ceoDashboardActorIds: this.#configRepo?.get('ceo_dashboard_actor_ids') || process.env.CEO_DASHBOARD_ACTOR_IDS || 'ceo-dashboard',
    };
  }

  /**
   * GET /api/ceo/governance
   */
  async getGovernance(_request, response, nextFunction) {
    try {
      const domains = this.#readDomains();
      const actors = this.#readActors();
      const users = this.#userRepo ? await this.#userRepo.findAll() : [];
      const availableAgents = new AgentRegistry().list().map((agent) => ({
        agentId: agent.agentId,
        displayName: agent.spec.displayName,
        badge: agent.spec.badge,
      }));

      let integration = null;
      if (this.#openClawService && typeof this.#openClawService.getDashboardOverview === 'function') {
        try {
          const { overview } = await this.#openClawService.getDashboardOverview();
          integration = {
            openclawStatus: overview?.status || 'OFFLINE',
            productionEnabled: Boolean(overview?.productionEnabled),
            companyDashboard: overview?.companyDashboard || null,
          };
        } catch (err) {
          integration = { openclawStatus: 'OFFLINE', error: err.message };
        }
      }

      return ApiResponse.success(response, { domains, actors, users, availableAgents, integration });
    } catch (error) {
      nextFunction(error);
    }
  }

  /**
   * PUT /api/ceo/governance/domains
   */
  async updateDomains(request, response, nextFunction) {
    try {
      const body = request.body || {};
      const updated = {};

      for (const [field, spec] of Object.entries(DOMAIN_CONFIG_KEYS)) {
        if (body[field] === undefined) continue;
        const val = String(body[field]).trim().replace(/\/+$/, '');
        if (!isValidHttpUrl(val)) {
          return ApiResponse.badRequest(response, `Invalid URL for ${field}: ${val}`, 'INVALID_DOMAIN_URL');
        }
        if (this.#configRepo) {
          await this.#configRepo.set(spec.key, val);
        }
        updated[field] = val;
      }

      let openClawSync = null;
      if (
        (updated.ecommerceApiUrl || updated.ecommerceDashboardUrl) &&
        this.#openClawService &&
        typeof this.#openClawService.updateRuntimeConfig === 'function'
      ) {
        try {
          openClawSync = await this.#openClawService.updateRuntimeConfig({
            ecommerceApiUrl: updated.ecommerceApiUrl,
            companyDashboardUrl: updated.ecommerceDashboardUrl,
          });
        } catch (err) {
          openClawSync = { updated: false, error: err.message };
        }
      }

      return ApiResponse.success(response, {
        domains: this.#readDomains(),
        openClawSync,
      }, 'Domain settings updated successfully.');
    } catch (error) {
      nextFunction(error);
    }
  }

  /**
   * PUT /api/ceo/governance/users/:username/role
   */
  async updateUserRole(request, response, nextFunction) {
    try {
      const { username } = request.params;
      const { role } = request.body || {};
      const allowedRoles = Object.values(UserRole);

      if (!allowedRoles.includes(role)) {
        return ApiResponse.badRequest(response, `Role must be one of: ${allowedRoles.join(', ')}`, 'INVALID_ROLE');
      }
      if (!this.#userRepo) {
        return ApiResponse.badRequest(response, 'User repository unavailable.', 'UNAVAILABLE');
      }

      const target = await this.#userRepo.findByUsername(username);
      if (!target) {
        return ApiResponse.notFound(response, `User '${username}' not found.`, 'USER_NOT_FOUND');
      }

      const currentUsername = request.user?.username || request.session?.username;
      if (username === currentUsername && role !== UserRole.CEO && role !== UserRole.ADMIN) {
        return ApiResponse.badRequest(response, 'Không thể tự hạ quyền quản trị của chính mình.', 'SELF_DEMOTION_FORBIDDEN');
      }

      if (target.role === UserRole.CEO && role !== UserRole.CEO) {
        const ceoCount = await this.#userRepo.countByRole(UserRole.CEO);
        if (ceoCount <= 1) {
          return ApiResponse.badRequest(response, 'Hệ thống cần ít nhất 1 tài khoản giữ quyền CEO.', 'LAST_CEO_FORBIDDEN');
        }
      }

      await this.#userRepo.updateRole(username, role);
      const users = await this.#userRepo.findAll();

      return ApiResponse.success(response, { username, role, users }, `Đã cập nhật quyền '${role}' cho '${username}'.`);
    } catch (error) {
      nextFunction(error);
    }
  }

  /**
   * PUT /api/ceo/governance/users/:username/access
   * Updates role, linked Discord User ID, and per-agent orchestration permissions for a user.
   */
  async updateUserAccess(request, response, nextFunction) {
    try {
      const { username } = request.params;
      const body = request.body || {};
      const allowedRoles = Object.values(UserRole);
      const validAgentIds = Object.values(AgentId);

      if (!this.#userRepo) {
        return ApiResponse.badRequest(response, 'User repository unavailable.', 'UNAVAILABLE');
      }

      const target = await this.#userRepo.findByUsername(username);
      if (!target) {
        return ApiResponse.notFound(response, `User '${username}' not found.`, 'USER_NOT_FOUND');
      }

      const nextRole = body.role !== undefined ? body.role : target.role;
      if (!allowedRoles.includes(nextRole)) {
        return ApiResponse.badRequest(response, `Role must be one of: ${allowedRoles.join(', ')}`, 'INVALID_ROLE');
      }

      const currentUsername = request.user?.username || request.session?.username;
      if (username === currentUsername && nextRole !== UserRole.CEO && nextRole !== UserRole.ADMIN) {
        return ApiResponse.badRequest(response, 'Không thể tự hạ quyền quản trị của chính mình.', 'SELF_DEMOTION_FORBIDDEN');
      }

      if (target.role === UserRole.CEO && nextRole !== UserRole.CEO) {
        const ceoCount = await this.#userRepo.countByRole(UserRole.CEO);
        if (ceoCount <= 1) {
          return ApiResponse.badRequest(response, 'Hệ thống cần ít nhất 1 tài khoản giữ quyền CEO.', 'LAST_CEO_FORBIDDEN');
        }
      }

      let cleanDiscordId;
      if (body.discordId !== undefined) {
        const rawDiscordId = String(body.discordId || '').trim();
        if (rawDiscordId && !DISCORD_SNOWFLAKE_REGEX.test(rawDiscordId)) {
          return ApiResponse.badRequest(
            response,
            'Discord User ID phải là chuỗi số từ 15–22 chữ số.',
            'INVALID_DISCORD_ID'
          );
        }
        if (rawDiscordId && typeof this.#userRepo.findByDiscordId === 'function') {
          const owner = await this.#userRepo.findByDiscordId(rawDiscordId);
          if (owner && owner.username !== username) {
            return ApiResponse.badRequest(
              response,
              `Discord ID '${rawDiscordId}' đã được gắn cho tài khoản '${owner.username}'.`,
              'DISCORD_ID_IN_USE'
            );
          }
        }
        cleanDiscordId = rawDiscordId || null;
      }

      let cleanAllowedAgents;
      if (body.allowedAgents !== undefined) {
        if (!Array.isArray(body.allowedAgents)) {
          return ApiResponse.badRequest(response, 'allowedAgents must be an array of agent IDs.', 'INVALID_ALLOWED_AGENTS');
        }
        const invalidAgents = body.allowedAgents.filter((id) => !validAgentIds.includes(id));
        if (invalidAgents.length > 0) {
          return ApiResponse.badRequest(
            response,
            `Invalid agent IDs: ${invalidAgents.join(', ')}`,
            'INVALID_ALLOWED_AGENTS'
          );
        }
        cleanAllowedAgents = [...new Set(body.allowedAgents)];
      }

      await this.#userRepo.updateAccess(username, {
        role: nextRole,
        ...(cleanDiscordId !== undefined ? { discordId: cleanDiscordId } : {}),
        ...(cleanAllowedAgents !== undefined ? { allowedAgents: cleanAllowedAgents } : {}),
      });

      const users = await this.#userRepo.findAll();
      return ApiResponse.success(
        response,
        {
          username,
          role: nextRole,
          discordId: cleanDiscordId !== undefined ? cleanDiscordId : target.discord_id,
          allowedAgents: cleanAllowedAgents !== undefined ? cleanAllowedAgents : (target.allowed_agents || []),
          users,
        },
        `Đã cập nhật quyền truy cập Discord & Agent cho '${username}'.`
      );
    } catch (error) {
      nextFunction(error);
    }
  }

  /**
   * PUT /api/ceo/governance/actors
   */
  async updateActors(request, response, nextFunction) {
    try {
      const body = request.body || {};
      const normalizeList = (val) => String(val || '')
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .join(',');

      if (this.#configRepo) {
        if (body.ceoDiscordUserIds !== undefined) {
          await this.#configRepo.set('ceo_discord_user_ids', normalizeList(body.ceoDiscordUserIds));
        }
        if (body.ceoTelegramUserIds !== undefined) {
          await this.#configRepo.set('ceo_telegram_user_ids', normalizeList(body.ceoTelegramUserIds));
        }
        if (body.ceoDashboardActorIds !== undefined) {
          await this.#configRepo.set('ceo_dashboard_actor_ids', normalizeList(body.ceoDashboardActorIds));
        }
      }

      return ApiResponse.success(response, { actors: this.#readActors() }, 'CEO actor permissions updated.');
    } catch (error) {
      nextFunction(error);
    }
  }
}

module.exports = CeoController;
