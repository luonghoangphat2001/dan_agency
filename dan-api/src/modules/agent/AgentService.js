'use strict';

const ToolRegistry = require('@modules/agent/core/ToolRegistry');
const ReActEngine = require('@modules/agent/core/ReActEngine');
const AgentMemoryService = require('@modules/agent/memory/AgentMemoryService');
const MySQLQueryTool = require('@modules/agent/tools/MySQLQueryTool');
const ExcelReaderTool = require('@modules/agent/tools/ExcelReaderTool');
const DiscordNotifyTool = require('@modules/agent/tools/DiscordNotifyTool');
const TelegramNotifyTool = require('@modules/agent/tools/TelegramNotifyTool');
const WebSearchTool = require('@modules/agent/tools/WebSearchTool');
const WebCrawlTool = require('@modules/agent/tools/WebCrawlTool');
const WorkspaceSandboxService = require('@modules/agent/sandbox/WorkspaceSandboxService');
const WorkspaceFileTool = require('@modules/agent/tools/WorkspaceFileTool');
const WorkspaceCommandTool = require('@modules/agent/tools/WorkspaceCommandTool');
const SkillService = require('@modules/agent/skills/SkillService');
const SkillLoaderTool = require('@modules/agent/tools/SkillLoaderTool');
const SaveMemoryTool = require('@modules/agent/tools/SaveMemoryTool');
const RecallMemoryTool = require('@modules/agent/tools/RecallMemoryTool');
const OpenClawScraperTool = require('@modules/agent/tools/OpenClawScraperTool');
const ExecutiveReportTool = require('@modules/agent/tools/ExecutiveReportTool');
const SystemHealthTool = require('@modules/agent/tools/SystemHealthTool');
const localization = require('@lang');

/**
 * Top-level Agent Service providing complete ReAct AI Agent capabilities.
 */
class AgentService {
  /** @type {ToolRegistry} */
  #toolRegistry;
  /** @type {AgentMemoryService} */
  #memoryService;
  /** @type {import('@modules/agent/repositories/AgentStateRepository')} */
  #stateRepository;
  /** @type {import('@modules/ai/services/AIService')} */
  #aiService;
  /** @type {import('@modules/openclaw/services/OpenClawService')|null} */
  #openClawService;
  /** @type {import('@modules/notification/services/DiscordNotificationService')|null} */
  #discordNotifyService;
  /** @type {WorkspaceSandboxService} */
  #workspaceSandboxService;
  /** @type {SkillService} */
  #skillService;

  /**
   * @param {object} serviceParameters
   * @param {import('@modules/ai/services/AIService')} serviceParameters.aiService
   * @param {import('@shared/database/Database')} serviceParameters.database
   * @param {import('@modules/agent/repositories/AgentStateRepository')} serviceParameters.stateRepository
   * @param {import('@modules/ai/repositories/ConversationRepository')} serviceParameters.conversationRepository
   * @param {import('@modules/ai/repositories/InsightRepository')} serviceParameters.insightRepository
   * @param {import('@modules/openclaw/services/OpenClawService')|null} [serviceParameters.openClawService]
   * @param {import('@modules/notification/services/DiscordNotificationService')|null} [serviceParameters.discordNotifyService]
   */
  constructor({
    aiService,
    database = null,
    db = null,
    stateRepository = null,
    stateRepo = null,
    conversationRepository = null,
    conversationRepo = null,
    insightRepository = null,
    insightRepo = null,
    openClawService = null,
    discordNotifyService = null
  }) {
    const resolvedDatabase = database || db;
    const resolvedStateRepo = stateRepository || stateRepo;
    const resolvedConversationRepo = conversationRepository || conversationRepo;
    const resolvedInsightRepo = insightRepository || insightRepo;

    this.#aiService = aiService;
    this.#stateRepository = resolvedStateRepo;
    this.#openClawService = openClawService;
    this.#discordNotifyService = discordNotifyService;

    // 1. Initialize Memory Service
    this.#memoryService = new AgentMemoryService({
      conversationRepository: resolvedConversationRepo,
      insightRepository: resolvedInsightRepo,
      stateRepository: resolvedStateRepo
    });

    // 2. Initialize Workspace Sandbox & Dynamic Skill Services
    this.#workspaceSandboxService = new WorkspaceSandboxService({
      openClawService: this.#openClawService
    });
    this.#skillService = new SkillService();

    // 3. Initialize Tool Registry and register tools
    this.#toolRegistry = new ToolRegistry();
    this.#registerDefaultTools(resolvedDatabase);
  }

  #registerDefaultTools(database) {
    if (database) {
      this.#toolRegistry.register(new MySQLQueryTool(database));
      this.#toolRegistry.register(new SaveMemoryTool(database));
      this.#toolRegistry.register(new RecallMemoryTool(database));
    } else {
      this.#toolRegistry.register(new SaveMemoryTool());
      this.#toolRegistry.register(new RecallMemoryTool());
    }
    this.#toolRegistry.register(new ExcelReaderTool());
    this.#toolRegistry.register(new DiscordNotifyTool(this.#discordNotifyService));
    this.#toolRegistry.register(new TelegramNotifyTool());
    this.#toolRegistry.register(new ExecutiveReportTool());
    this.#toolRegistry.register(new SystemHealthTool());

    // Register Workspace Sandbox Tools
    this.#toolRegistry.register(new WorkspaceFileTool(this.#workspaceSandboxService));
    this.#toolRegistry.register(new WorkspaceCommandTool(this.#workspaceSandboxService));

    // Register Dynamic Skill Loader Tool
    this.#toolRegistry.register(new SkillLoaderTool(this.#skillService));

    this.#toolRegistry.register(new OpenClawScraperTool());

    if (this.#openClawService) {
      this.#toolRegistry.register(new WebSearchTool(this.#openClawService));
      this.#toolRegistry.register(new WebCrawlTool(this.#openClawService));
    }
  }

  /**
   * Registers a custom external tool into the agent.
   * @param {import('./core/BaseTool')} tool
   */
  registerTool(tool) {
    this.#toolRegistry.register(tool);
    return this;
  }

  /**
   * Get the active tool registry
   * @returns {ToolRegistry}
   */
  getToolRegistry() {
    return this.#toolRegistry;
  }

  /**
   * Get the active Workspace Sandbox Service
   * @returns {WorkspaceSandboxService}
   */
  getWorkspaceService() {
    return this.#workspaceSandboxService;
  }

  /**
   * Get the active Skill Service
   * @returns {SkillService}
   */
  getSkillService() {
    return this.#skillService;
  }

  /**
   * Main entry point for interacting with the Autonomous Agent.
   *
   * @param {object} chatParameters
   * @param {string} chatParameters.userId
   * @param {string} [chatParameters.username='User']
   * @param {string} [chatParameters.platform='web']
   * @param {string} [chatParameters.channelId]
   * @param {string} chatParameters.prompt
   * @param {string} [chatParameters.model]
   * @param {Function} [chatParameters.onEvent] - Real-time SSE or WebSocket stream callback
   * @returns {Promise<{ runId: string, answer: string, totalSteps: number, tokensIn: number, tokensOut: number }>}
   */
  async chat({
    userId,
    username = 'User',
    platform = 'web',
    channelId = null,
    prompt,
    model = null,
    onEvent = null
  }) {
    const effectiveChannelId = channelId || `${platform}_${userId}`;

    // 1. Build Memory Context
    const { systemContext, historyMessages } = await this.#memoryService.buildMemoryContext({
      userId,
      platform,
      channelId: effectiveChannelId,
      historyLimit: 6
    });

    // 2. Resolve Active AI Provider via Dynamic Model Routing
    const provider = this.resolveProviderForTask(prompt, model);
    const skillsContext = this.#skillService.formatSkillsForPrompt();
    const systemPrompt = [
      localization.t('agent.system.default_prompt'),
      localization.t('agent.system.tools_preamble'),
      skillsContext,
      systemContext
    ].filter(Boolean).join('\n\n');

    // 3. Initialize ReAct Engine
    const engine = new ReActEngine({
      provider,
      toolRegistry: this.#toolRegistry,
      stateRepository: this.#stateRepository,
      options: { maxSteps: 8 }
    });

    // 4. Execute ReAct Loop
    const result = await engine.run({
      userId,
      platform,
      channelId: effectiveChannelId,
      prompt,
      messages: [...historyMessages, { role: 'user', content: prompt }],
      systemPrompt,
      context: { userId, username, platform, channelId: effectiveChannelId },
      onEvent
    });

    // 5. Persist Chat turns to history
    await this.#memoryService.saveConversationTurn({
      channelId: effectiveChannelId,
      userId,
      username,
      role: 'user',
      content: prompt,
      model: model || this.#aiService.getCurrentModel(),
      tokensIn: 0,
      tokensOut: 0
    });

    await this.#memoryService.saveConversationTurn({
      channelId: effectiveChannelId,
      userId: 'bot',
      username: 'Dan AI Agent',
      role: 'assistant',
      content: result.answer,
      model: model || this.#aiService.getCurrentModel(),
      tokensIn: result.tokensIn,
      tokensOut: result.tokensOut
    });

    return result;
  }

  /**
   * Dynamically routes prompt to optimal model provider based on task complexity.
   * Fast/low-cost model for simple queries vs high-reasoning model for strategic executive tasks.
   * @param {string} prompt
   * @param {string|null} [requestedModel]
   * @returns {import('@modules/ai/interfaces/AIProvider')}
   */
  resolveProviderForTask(prompt, requestedModel = null) {
    if (requestedModel) {
      return this.#aiService.getProvider(requestedModel);
    }
    const lowerPrompt = String(prompt || '').toLowerCase();
    const isExecutiveTask = /báo cáo|chiến lược|phân tích|esr|cfo|r&d|logistics|doanh thu|kpi|okr/.test(lowerPrompt);
    if (isExecutiveTask) {
      return this.#aiService.getProvider('claude') || this.#aiService.getProvider('chatgpt') || this.#aiService.getProvider();
    }
    return this.#aiService.getProvider();
  }

  /**
   * Retrieves step-by-step trace of a run
   * @param {string} runId
   */
  async getRunTrace(runId) {
    return await this.#memoryService.getRunTrace(runId);
  }
}

module.exports = AgentService;
