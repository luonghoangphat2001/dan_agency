/**
 * @fileoverview api - Express router mounting REST API endpoints for OpenClaw.
 * Follows SOLID principles: Single Responsibility per sub-router, Clean Architecture, and zero || chaining.
 * @module routes/api
 */
'use strict';

const { Router } = require('express');
const authMiddleware = require('@middleware/auth.middleware');
const { asyncHandler } = require('@middleware/error.middleware');
const WebhookVerificationMiddleware = require('@middleware/webhook-verification.middleware');
const SignaturePolicy = require('@shared/policy/signature.policy');
const validateSearch = require('@validations/search.validation');
const validateFetch = require('@validations/fetch.validation');
const validateCrawl = require('@validations/crawl.validation');
const validateAutomate = require('@validations/automate.validation');
const validateEventIntake = require('@validations/event-intake.validation');
const validateLogisticsReorder = require('@validations/logistics-reorder.validation');
const env = require('@config');
const { getSwaggerHtml, getOpenApiSpec } = require('@docs/swaggerUi');

/**
 * Resolves controller dependency safely without || chaining.
 * @param {object} controllers
 * @param {string[]} candidateKeys
 * @returns {object|null}
 */
function resolveController(controllers, candidateKeys) {
  if (!controllers) {
    return null;
  }
  for (const key of candidateKeys) {
    if (controllers[key]) {
      return controllers[key];
    }
  }
  return null;
}

/**
 * Builds and mounts all OpenClaw API routes grouped cleanly by domain.
 * @param {object} [controllers={}]
 * @returns {import('express').Router}
 */
function createApiRouter(controllers = {}) {
  const router = Router();

  // ─── 0. API Documentation (Swagger UI & Spec) ─────────────────────────────
  const docsRouter = Router();
  docsRouter.get('/', (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.send(getSwaggerHtml());
  });
  docsRouter.get('/spec', (_req, res) => {
    res.json(getOpenApiSpec());
  });
  router.use('/docs', docsRouter);
  router.get('/openapi.json', (_req, res) => {
    res.json(getOpenApiSpec());
  });

  // ─── 1. Web Tools Endpoints (Grouped & Root-aliased) ───────────────────────
  const webController = resolveController(controllers, ['web', 'search', 'fetch', 'crawl', 'automate']);
  if (webController) {
    const toolsRouter = Router();
    toolsRouter.post('/search', validateSearch, webController.search.bind(webController));
    toolsRouter.post('/fetch', validateFetch, webController.fetch.bind(webController));
    toolsRouter.post('/crawl', validateCrawl, webController.crawl.bind(webController));
    toolsRouter.post('/automate', validateAutomate, webController.automate.bind(webController));

    // Mount at /tools for modular REST architecture
    router.use('/tools', toolsRouter);

    // Root-level aliases for backward compatibility with existing callers
    router.post('/search', validateSearch, webController.search.bind(webController));
    router.post('/fetch', validateFetch, webController.fetch.bind(webController));
    router.post('/crawl', validateCrawl, webController.crawl.bind(webController));
    router.post('/automate', validateAutomate, webController.automate.bind(webController));
  }

  // ─── 2. Public Webhook Ingestion ──────────────────────────────────────────
  const eventController = resolveController(controllers, ['operator', 'eventIntake']);
  if (eventController) {
    let secret = 'test-secret';
    if (env.apiSecret) {
      secret = env.apiSecret;
    }
    let keys = { 'default-key': secret };
    if (env.ecommerceWebhookKeysJson) {
      try {
        const parsed = JSON.parse(env.ecommerceWebhookKeysJson);
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          keys = parsed;
        }
      } catch (_) {}
    }
    const webhookService = new SignaturePolicy({ keys });
    const webhookMiddleware = new WebhookVerificationMiddleware({ webhookService });

    router.post(
      '/orchestrator/v1/events',
      webhookMiddleware.handle.bind(webhookMiddleware),
      validateEventIntake,
      eventController.ingest.bind(eventController)
    );
  }

  // ─── 3. Authenticated Orchestrator Sub-Routers ─────────────────────────────
  const orchestratorRouter = Router();
  orchestratorRouter.use(authMiddleware);

  // Approvals Router Group
  const approvalController = resolveController(controllers, ['approval']);
  if (approvalController) {
    const approvalsRouter = Router();
    // Express 4 does not forward rejected promises, so rejected decisions need asyncHandler
    // to reach the error middleware instead of leaving the caller without a response.
    approvalsRouter.get('/', asyncHandler((req, res) => approvalController.list(req, res)));
    approvalsRouter.post('/:approvalId/decision', asyncHandler((req, res) => approvalController.decide(req, res)));
    orchestratorRouter.use('/approvals', approvalsRouter);
  }

  // Domain Agents Router Group
  const logisticsController = resolveController(controllers, ['logistics']);
  if (logisticsController) {
    orchestratorRouter.post(
      '/agents/logistics/reorder',
      validateLogisticsReorder,
      asyncHandler((req, res) => logisticsController.reorder(req, res)),
    );
  }
  const opsController = resolveController(controllers, ['ops']);
  if (opsController) {
    orchestratorRouter.get(
      '/agents/ops/orders/:orderId',
      (req, res, next) => {
        const bearer = req.headers.authorization;
        const serviceToken = typeof bearer === 'string' && bearer.startsWith('Bearer ')
          ? bearer.slice(7).trim()
          : '';
        if (!env.apiSecret || (serviceToken !== env.apiSecret && req.headers['x-api-key'] !== env.apiSecret)) {
          return res.status(403).json({ success: false, ok: false, code: 'service_auth_required' });
        }
        return next();
      },
      asyncHandler((req, res) => opsController.analyzeOrder(req, res)),
    );
  }

  // Operator Control Router Group
  const opController = resolveController(controllers, ['operator', 'operatorControl']);
  if (opController) {
    const controlRouter = Router();
    controlRouter.get('/status', opController.getStatus.bind(opController));
    controlRouter.post('/level', opController.setLevel.bind(opController));
    controlRouter.post('/emergency-stop', opController.emergencyStop.bind(opController));
    controlRouter.post('/resume', opController.resume.bind(opController));
    controlRouter.post('/replay', opController.replay.bind(opController));
    orchestratorRouter.use('/control', controlRouter);
  }

  // CEO Commands & Exceptions Router Group
  const ceoController = resolveController(controllers, ['ceo', 'ceoCommand', 'ceoException']);
  if (ceoController) {
    const commandsRouter = Router();
    commandsRouter.post('/:commandName', ceoController.execute.bind(ceoController));
    orchestratorRouter.use('/commands', commandsRouter);

    const exceptionsRouter = Router();
    exceptionsRouter.get('/', ceoController.list.bind(ceoController));
    exceptionsRouter.post('/refresh', ceoController.refresh.bind(ceoController));
    exceptionsRouter.post('/:exceptionId/ack', ceoController.acknowledge.bind(ceoController));
    orchestratorRouter.use('/exceptions', exceptionsRouter);
  }

  // Dashboard Router Group
  const dashboardController = resolveController(controllers, ['dashboard']);
  if (dashboardController) {
    const dashboardRouter = Router();
    dashboardRouter.get('/overview', dashboardController.overview.bind(dashboardController));
    dashboardRouter.get('/realtime', dashboardController.realtime.bind(dashboardController));
    dashboardRouter.get('/agents', dashboardController.getAgents.bind(dashboardController));
    dashboardRouter.post('/agents/:agentId/control', dashboardController.controlAgent.bind(dashboardController));
    dashboardRouter.get('/workflows', dashboardController.getWorkflows.bind(dashboardController));
    dashboardRouter.get('/workflows/:workflowId', dashboardController.getWorkflowDetail.bind(dashboardController));
    dashboardRouter.get('/company/:resource', dashboardController.getCompanyResource.bind(dashboardController));
    dashboardRouter.post('/company/:resource', dashboardController.mutateCompanyResource.bind(dashboardController));
    dashboardRouter.put('/company/:resource/:id', dashboardController.mutateCompanyResource.bind(dashboardController));
    dashboardRouter.delete('/company/:resource/:id', dashboardController.mutateCompanyResource.bind(dashboardController));
    dashboardRouter.post('/runtime-config', dashboardController.updateRuntimeConfig.bind(dashboardController));
    dashboardRouter.get('/metrics', dashboardController.metrics.bind(dashboardController));
    dashboardRouter.get('/capabilities', dashboardController.capabilities.bind(dashboardController));
    orchestratorRouter.use('/dashboard', dashboardRouter);
  }

  // Workspace Sandbox Router Group
  const workspaceController = resolveController(controllers, ['workspace']);
  if (workspaceController) {
    const workspaceRouter = Router();
    workspaceRouter.post('/read', workspaceController.readFile.bind(workspaceController));
    workspaceRouter.post('/write', workspaceController.writeFile.bind(workspaceController));
    workspaceRouter.get('/list', workspaceController.listFiles.bind(workspaceController));
    workspaceRouter.post('/list', workspaceController.listFiles.bind(workspaceController));
    workspaceRouter.post('/delete', workspaceController.deleteFile.bind(workspaceController));
    workspaceRouter.post('/command', workspaceController.executeCommand.bind(workspaceController));
    orchestratorRouter.use('/workspace', workspaceRouter);
  }

  // CEO Strategic Planner & Autonomous Cockpit Router Group
  const plannerController = resolveController(controllers, ['ceoPlanner']);
  if (plannerController) {
    const plannerRouter = Router();
    // Solution 1: Master Plan & OKRs & Simulation & P&L
    plannerRouter.post('/plans', plannerController.createPlan.bind(plannerController));
    plannerRouter.get('/plans/:planId', plannerController.getPlan.bind(plannerController));
    plannerRouter.post('/plans/:planId/simulate-monte-carlo', plannerController.simulateMonteCarlo.bind(plannerController));
    plannerRouter.get('/plans/:planId/projections', plannerController.getProjections.bind(plannerController));
    plannerRouter.post('/plans/:planId/bcg-matrix', plannerController.classifyBcg.bind(plannerController));

    // Solution 2: Deviation Sentinel & Re-planning
    plannerRouter.post('/plans/:planId/deviations', plannerController.checkDeviations.bind(plannerController));
    plannerRouter.post('/plans/:planId/contingency-options', plannerController.requestContingencyOptions.bind(plannerController));
    plannerRouter.post('/plans/:planId/apply-replan', plannerController.applyReplan.bind(plannerController));

    // Solution 3: Actionable Market Intel & Threat Radar
    plannerRouter.post('/market-intel/threat-radar', plannerController.analyzeMarketIntel.bind(plannerController));

    // Solution 4: Goal Arbitration
    plannerRouter.post('/conflicts/arbitrate', plannerController.arbitrateConflict.bind(plannerController));

    // Solution 5: Governance & Multi-Sig & Emergency Veto
    plannerRouter.post('/governance/evaluate', plannerController.evaluateAutonomy.bind(plannerController));
    plannerRouter.post('/governance/multisig/create', plannerController.createMultiSig.bind(plannerController));
    plannerRouter.post('/governance/multisig/sign', plannerController.signMultiSig.bind(plannerController));
    plannerRouter.post('/governance/veto', plannerController.triggerEmergencyVeto.bind(plannerController));
    plannerRouter.post('/governance/lift-veto', plannerController.liftEmergencyVeto.bind(plannerController));

    // Solution 6: Episodic Learning & Caution Multiplier
    plannerRouter.post('/learning/post-mortem', plannerController.recordPostMortem.bind(plannerController));
    plannerRouter.post('/learning/caution-multiplier', plannerController.calculateCaution.bind(plannerController));

    // Executive Briefings & RCA
    plannerRouter.post('/briefing/morning', plannerController.getMorningBrief.bind(plannerController));
    plannerRouter.post('/briefing/rca', plannerController.performRca.bind(plannerController));

    orchestratorRouter.use('/ceo/planner', plannerRouter);
  }

  router.use('/orchestrator/v1', orchestratorRouter);

  return router;
}

module.exports = createApiRouter;
