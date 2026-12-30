/**
 * @fileoverview DashboardController - Provides dashboard functionality.
 */
'use strict';

const BaseController = require('@shared/interfaces/Controller');

/**
 * DashboardController
 * Manages dashboard logic.
 */
class DashboardController extends BaseController {
  /**
   * constructor - Executes constructor.
   * @param {*} readModelService - Input parameter.
   * @param {*} metricsRegistryOrLifecycle - Input parameter.
   * @param {*} capabilityRegistry - Input parameter.
   * @returns {*} Result of operation.
   */
  constructor(readModelService, metricsRegistryOrLifecycle, capabilityRegistry, lifecycleService = null) {
    super();
    this.readModelService = readModelService;
    if (metricsRegistryOrLifecycle && typeof metricsRegistryOrLifecycle.transition === 'function') {
      this.lifecycleService = metricsRegistryOrLifecycle;
    } else {
      this.metricsRegistry = metricsRegistryOrLifecycle;
      this.capabilityRegistry = capabilityRegistry;
      this.lifecycleService = lifecycleService;
    }
  }

  /**
   * overview - Asynchronously executes overview.
   * @param {import('express').Request} req - Express request object.
   * @param {import('express').Response} res - Express response object.
   * @returns {*} Promise resolving result.
   */
  async overview(req, res) {
    let days = 7;
    if (req.query && req.query.days !== undefined) {
      const parsed = Number(req.query.days);
      if (!Number.isNaN(parsed) && parsed > 0) {
        days = parsed;
      }
    }
    const data = await this.readModelService.getOverview({ days });
    return this.ok(res, { overview: data });
  }

  /**
   * realtime - Asynchronously executes realtime.
   * @param {*} _req - Input parameter.
   * @param {*} res - Input parameter.
   * @returns {*} Promise resolving result.
   */
  async realtime(_req, res) {
    const data = await this.readModelService.getRealtime();
    return this.ok(res, data);
  }

  /**
   * controlAgent - Asynchronously executes control agent.
   * @param {import('express').Request} req - Express request object.
   * @param {import('express').Response} res - Express response object.
   * @returns {*} Promise resolving result.
   */
  async controlAgent(req, res, next) {
    try {
      const service = this.lifecycleService;
      if (!service || typeof service.transition !== 'function') {
        return this.error(res, 503, 'Agent lifecycle service is not configured');
      }
      const result = await service.transition({
        agentId: req.params.agentId,
        toState: req.body?.toState,
        expectedVersion: req.body?.expectedVersion,
        actorId: req.body?.actorId,
        reason: req.body?.reason,
      });
      return this.ok(res, result);
    } catch (error) {
      return next(error);
    }
  }

  /**
   * metrics - Asynchronously executes metrics.
   * @param {*} _req - Input parameter.
   * @param {*} res - Input parameter.
   * @returns {*} Promise resolving result.
   */
  async metrics(_req, res) {
    if (this.metricsRegistry && typeof this.metricsRegistry.formatPrometheus === 'function') {
      res.setHeader('Content-Type', 'text/plain; version=0.0.4');
      return res.send(this.metricsRegistry.formatPrometheus());
    }
    return this.ok(res, { metrics: {} });
  }

  /**
   * getAgents - Asynchronously executes get agents.
   * @param {import('express').Request} _req - Express request object.
   * @param {import('express').Response} res - Express response object.
   * @returns {*} Promise resolving result.
   */
  async getAgents(_req, res) {
    const agents = await this.readModelService.getAgents();
    return this.ok(res, { count: agents.length, agents });
  }

  /**
   * getWorkflows - Asynchronously executes get workflows.
   * @param {import('express').Request} req - Express request object.
   * @param {import('express').Response} res - Express response object.
   * @returns {*} Promise resolving result.
   */
  async getWorkflows(req, res) {
    const data = await this.readModelService.getWorkflows(req.query);
    return this.ok(res, data);
  }

  /**
   * getWorkflowDetail - Asynchronously executes get workflow detail.
   * @param {import('express').Request} req - Express request object.
   * @param {import('express').Response} res - Express response object.
   * @returns {*} Promise resolving result.
   */
  async getWorkflowDetail(req, res) {
    const data = await this.readModelService.getWorkflowDetail(req.params.workflowId);
    if (!data) {
      return this.notFound(res, 'Workflow not found');
    }
    return this.ok(res, data);
  }

  async getCompanyResource(req, res) {
    const resource = String(req.params?.resource || '').trim().toLowerCase();
    const data = await this.readModelService.getCompanyResource(resource, req.query || {});
    return this.ok(res, { data });
  }

  async mutateCompanyResource(req, res) {
    const resource = String(req.params?.resource || '').trim().toLowerCase();
    const id = req.params?.id ? String(req.params.id).trim() : null;
    const method = String(req.method || '').toUpperCase();
    const action = method === 'POST' ? 'create' : (method === 'PUT' ? 'update' : 'delete');
    const idempotencyKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || null;

    try {
      const result = await this.readModelService.mutateCompanyResource(resource, action, {
        id,
        payload: req.body || {},
        idempotencyKey,
      });
      return this.ok(res, result);
    } catch (err) {
      const status = Number(err?.status || err?.statusCode || err?.response?.status || 500);
      const message = err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Company mutation failed';
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        ok: false,
        error: message,
      });
    }
  }

  async updateRuntimeConfig(req, res) {
    if (typeof this.readModelService.updateRuntimeConfig !== 'function') {
      return this.ok(res, { updated: false });
    }
    const result = this.readModelService.updateRuntimeConfig(req.body || {});
    return this.ok(res, { updated: true, config: result });
  }

  /**
   * capabilities - Asynchronously executes capabilities.
   * @param {*} _req - Input parameter.
   * @param {*} res - Input parameter.
   * @returns {*} Promise resolving result.
   */
  async capabilities(_req, res) {
    const list = this.capabilityRegistry ? this.capabilityRegistry.list() : [];
    return this.ok(res, { count: list.length, capabilities: list });
  }
}

module.exports = DashboardController;
