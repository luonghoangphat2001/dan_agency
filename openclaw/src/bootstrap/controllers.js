/**
 * @fileoverview container - Provides container functionality.
 */
'use strict';

const env = require('@config');
const mysqlPoolFactory = require('@database/mysql-pool');
const TransactionManager = require('@database/transaction-manager');
const metricsRegistry = require('@utils/metrics-registry');
const { buildCapabilityRegistry } = require('@modules/agent/services/capabilities/capability-builder');

// Repositories (5 Core Data Access)
const ApprovalRepository = require('@modules/approval/repositories/ApprovalRepository');
const WorkflowRepository = require('@modules/workflow/repositories/WorkflowRepository');
const OperatorRepository = require('@modules/operator/repositories/OperatorRepository');
const CeoRepository = require('@modules/ceo/repositories/CeoRepository');
const AgentRepository = require('@modules/agent/repositories/AgentRepository');
const DashboardReadRepository = require('@modules/reporting/repositories/DashboardReadRepository');

// Services
const SearchService = require('@modules/web/services/search/search.service');
const CrawlService = require('@modules/web/services/crawl/crawl.service');
const AutomateService = require('@modules/web/services/automate/automate.service');
const FetchService = require('@modules/web/services/fetch/fetch.service');
const ApprovalDecisionService = require('@modules/approval/services/decisions/approval-decision.service');
const ApprovalAggregateService = require('@modules/approval/services/decisions/approval-aggregate.service');
const ApprovalInboxService = require('@modules/approval/services/decisions/approval-inbox.service');
const IntakeService = require('@modules/operator/services/event/intake.service');
const OperatorControlService = require('@modules/operator/services/control/operator-control.service');
const ReplayService = require('@modules/operator/services/event/replay.service');
const CommandDispatcherService = require('@modules/ceo/services/command/command-dispatcher.service');
const ExceptionInboxService = require('@modules/ceo/services/exception/exception-inbox.service');
const ReadModelService = require('@modules/reporting/services/dashboard/read-model.service');
const SsotClient = require('@modules/platform/notification/adapter/ssot.client');
const ResilientSsotClient = require('@modules/platform/notification/adapter/resilient-ssot.client');
const SsotReadAdapter = require('@modules/platform/notification/adapter/ssot-read.adapter');
const SsotWriteAdapter = require('@modules/platform/notification/adapter/ssot-write.adapter');
const LogisticsReorderService = require('@modules/agent/services/agents/logistics/logistics-reorder.service');
const OpsOrderService = require('@modules/agent/services/agents/ops/ops-order.service');
const createOpsReadAdapter = require('@modules/agent/services/agents/ops/ops-read.adapter');
const DecisionJournalPolicy = require('@modules/ceo/policy/decision-journal.policy');
const agentRegistry = require('@modules/agent/services/agents/agent-registry');

// Controllers
const WebController = require('@modules/web/controllers/WebController');
const ApprovalController = require('@modules/approval/controllers/ApprovalController');
const CeoController = require('@modules/ceo/controllers/CeoController');
const OperatorController = require('@modules/operator/controllers/OperatorController');
const DashboardController = require('@modules/reporting/controllers/DashboardController');
const LogisticsController = require('@modules/agent/controllers/LogisticsController');
const OpsController = require('@modules/agent/controllers/OpsController');
const WorkspaceController = require('@modules/workspace/controllers/WorkspaceController');
const CeoPlannerController = require('@modules/ceo/controllers/CeoPlannerController');
const WorkspaceService = require('@modules/workspace/services/WorkspaceService');
const {
  CeoStrategicPlannerService,
  AutonomousPlanExecutorService,
  DynamicRePlannerService,
  MarketIntelligenceSynthesizerService,
  ExecutiveBriefingService,
  GoalArbitrationService,
  AutonomyGovernanceService,
  EpisodicLearningService,
} = require('@modules/ceo/services/planner');


/**
 * Creates and wires all OOP Controllers with their dependencies (SOLID DI).
 *
 * @param {Object} options
 * @returns {Object} map of initialized controllers
 */
function createControllers({
  config = env,
  pool = mysqlPoolFactory.create(config.orchestratorDatabase),
} = {}) {
  // 1. Database & Repositories
  const transactionManager = new TransactionManager(pool);
  const approvalRepository = new ApprovalRepository(pool);
  const workflowRepository = new WorkflowRepository(pool);
  const operatorRepository = new OperatorRepository(pool);
  const ceoRepository = new CeoRepository(pool);
  const agentRepository = new AgentRepository(pool);
  const dashboardReadRepository = new DashboardReadRepository(pool);

  // 2. Services
  const searchService = new SearchService(config.serperApiKey);
  const crawlService = new CrawlService(config.crawl4aiBaseUrl);
  const automateService = new AutomateService(config.stagehand);
  const fetchService = new FetchService();

  const decisionJournalService = new DecisionJournalPolicy({ repository: operatorRepository });
  const approvalDecisionService = new ApprovalDecisionService({
    transactionManager,
    approvalRepositoryFactory: (conn) => new ApprovalRepository(conn),
    auditRepositoryFactory: (conn) => new OperatorRepository(conn),
    allowedApproverIds: ['ceo', 'cfo', 'coo', 'system', 'operator', 'admin'],
    decisionJournalFactory: (conn) => new DecisionJournalPolicy({ repository: new OperatorRepository(conn) }),
    approvalRepository,
    auditRepository: operatorRepository,
    decisionJournalService,
  });
  const bulkApprovalService = new ApprovalAggregateService({ approvalRepository });
  const approvalInboxService = new ApprovalInboxService({ approvalRepository });

  const eventIntakeService = new IntakeService({
    eventRepository: operatorRepository,
    workflowRepository,
    auditRepository: operatorRepository,
  });

  const operatorControlService = new OperatorControlService({
    transactionManager,
    repositoryFactory: (conn) => new OperatorRepository(conn),
    auditRepositoryFactory: (conn) => new OperatorRepository(conn),
    allowedOperatorIds: ['operator', 'ceo', 'admin', 'system'],
    statusRepository: dashboardReadRepository,
    productionEnabled: config.orchestratorProductionEnabled,
  });
  const eventReplayService = new ReplayService({
    eventRepository: operatorRepository,
    simulator: {
      simulate: async (params) => ({
        scenarioId: `sim_${Date.now()}`,
        mode: 'dry_run',
        writesAllowed: false,
        simulatedAt: new Date().toISOString(),
        ...params,
      }),
    },
    allowedOperatorIds: ['operator', 'ceo', 'admin', 'system'],
    productionEnabled: Boolean(config.orchestratorProductionEnabled),
    workflowRepository,
    auditRepository: operatorRepository,
  });

  const ceoCommandDispatcher = new CommandDispatcherService({
    handlers: {
      'goal.create': async (payload) => {
        const crypto = require('crypto');
        return workflowRepository.createGoal({
          goalId: payload.goalId || `goal_${crypto.randomUUID()}`,
          parentGoalId: payload.parentGoalId || null,
          horizon: payload.horizon,
          title: payload.title,
          description: payload.description || null,
          ownerType: payload.ownerType,
          ownerId: payload.ownerId,
          target: payload.target,
          progress: payload.progress ?? 0,
          status: payload.status || 'active',
          startsAt: new Date(payload.startsAt),
          deadlineAt: new Date(payload.deadlineAt),
          version: payload.version ?? 1,
        });
      },
      'portfolio.priority.change': async (payload) => {
        if (typeof workflowRepository.updatePriority === 'function') {
          return workflowRepository.updatePriority(payload.workflowId, payload.priority);
        }
        return { updated: true, ...payload };
      },
      'workflow.control': async (payload) => {
        if (payload.commandName === 'workflow.pause') {
          return operatorControlService.pause(payload.workflowId, payload.reason, payload.actorId);
        }
        return operatorControlService.resume(payload.workflowId, payload.reason, payload.actorId);
      },
      'approval.decide': async (payload) => approvalDecisionService.decide(payload),
      'analysis.request': async (payload) => ({ question: payload.question, status: 'completed' }),
      'agent.task.assign': async (payload) => {
        const crypto = require('crypto');
        const workflowId = `wf_${crypto.randomUUID()}`;
        const correlationId = `corr_${crypto.randomUUID()}`;
        const created = await workflowRepository.createWorkflow({
          workflowId,
          eventId: null,
          correlationId,
          workflowType: 'ceo_assigned_task',
          state: 'queued',
          assignedAgentId: payload.targetAgentId,
          riskLevel: 'medium',
          priority: payload.priority ?? 50,
          policyVersion: '1.0.0',
          inputContext: {
            title: payload.title,
            instructions: payload.instructions,
            actorId: payload.actorId,
          },
        });
        return {
          workflowId: created?.workflow_id || workflowId,
          correlationId: created?.correlation_id || correlationId,
          assignedAgentId: payload.targetAgentId,
          title: payload.title,
          status: 'queued',
        };
      },
    },
    allowedActorIds: [
      'ceo',
      'admin',
      'system',
      ...String(process.env.CEO_DISCORD_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
      ...String(process.env.CEO_DASHBOARD_ACTOR_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
      ...String(process.env.DISCORD_TEST_CEO_BOT_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
    ],
    requestRepository: ceoRepository,
    goalRepository: workflowRepository,
    operatorControlRepository: operatorRepository,
    approvalRepository,
    auditRepository: operatorRepository,
    ceoCommandRepository: ceoRepository,
    decisionJournalService,
  });

  const ceoExceptionInboxService = new ExceptionInboxService({
    ceoExceptionRepository: ceoRepository,
  });

  const ssotClient = config.ecommerceApi?.baseUrl && config.ecommerceApi?.agentToken
    ? new SsotClient({ config: config.ecommerceApi })
    : null;
  const agentSsotClient = ssotClient ? new ResilientSsotClient({ client: ssotClient }) : null;
  const logisticsReorderService = agentSsotClient
    ? new LogisticsReorderService({
      readAdapter: new SsotReadAdapter({ client: agentSsotClient }),
      writeAdapter: new SsotWriteAdapter({ client: agentSsotClient }),
      agentRepository,
    })
    : null;
  const opsClient = config.ecommerceApi?.baseUrl && config.ecommerceApi?.opsAgentCode && config.ecommerceApi?.opsAgentToken
    ? new ResilientSsotClient({
      client: new SsotClient({
        config: {
          baseUrl: config.ecommerceApi.baseUrl,
          agentCode: config.ecommerceApi.opsAgentCode,
          agentToken: config.ecommerceApi.opsAgentToken,
        },
      }),
    })
    : null;
  const opsOrderService = opsClient
    ? new OpsOrderService({ readAdapter: createOpsReadAdapter(opsClient), agentRepository })
    : null;

  const dashboardReadModelService = new ReadModelService({
    dashboardRepository: dashboardReadRepository,
    metricsRegistry,
    agentRegistry,
    productionEnabled: config.orchestratorProductionEnabled,
    companyDashboardUrl: config.companyDashboardUrl,
    ssotClient,
  });

  const capabilityRegistry = buildCapabilityRegistry();

  const LifecycleService = require('@modules/agent/services/lifecycle/lifecycle.service');
  const allowedLifecycleActors = [
    'ceo',
    'admin',
    'system',
    ...String(process.env.CEO_DISCORD_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
    ...String(process.env.CEO_DASHBOARD_ACTOR_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
    ...String(process.env.DISCORD_TEST_CEO_BOT_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
  ];
  const agentLifecycleService = new LifecycleService({
    transactionManager,
    repositoryFactory: (conn) => new AgentRepository(conn),
    auditRepositoryFactory: (conn) => new OperatorRepository(conn),
    agentRegistry,
    allowedActorIds: allowedLifecycleActors,
  });

  // 3. Controllers
  const webController = new WebController({ searchService, crawlService, automateService, fetchService });
  const approvalController = new ApprovalController(approvalDecisionService, bulkApprovalService, approvalInboxService);
  const ceoController = new CeoController(ceoCommandDispatcher, ceoExceptionInboxService);
  const operatorController = new OperatorController(eventIntakeService, operatorControlService, eventReplayService);
  const dashboardController = new DashboardController(dashboardReadModelService, metricsRegistry, capabilityRegistry, agentLifecycleService);
  const logisticsController = new LogisticsController(logisticsReorderService);
  const workspaceController = new WorkspaceController(new WorkspaceService());
  const ceoPlannerController = new CeoPlannerController({
    plannerService: new CeoStrategicPlannerService(),
    executorService: new AutonomousPlanExecutorService(),
    replannerService: new DynamicRePlannerService(),
    marketIntelService: new MarketIntelligenceSynthesizerService(),
    briefingService: new ExecutiveBriefingService(),
    arbitrationService: new GoalArbitrationService(),
    governanceService: new AutonomyGovernanceService(),
    learningService: new EpisodicLearningService(),
  });

  return {
    web: webController,
    search: webController,
    crawl: webController,
    automate: webController,
    fetch: webController,
    approval: approvalController,
    operator: operatorController,
    eventIntake: operatorController,
    operatorControl: operatorController,
    ceo: ceoController,
    ceoCommand: ceoController,
    ceoException: ceoController,
    ceoPlanner: ceoPlannerController,
    dashboard: dashboardController,
    metrics: dashboardController,
    capability: dashboardController,
    logistics: logisticsController,
    ops: new OpsController(opsOrderService),
    workspace: workspaceController,
  };
}

module.exports = {
  createControllers,
};
