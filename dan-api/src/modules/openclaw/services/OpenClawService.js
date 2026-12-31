'use strict';

const axios = require('axios');
const localization = require('@lang');
const OpenClawRequestError = require('@modules/openclaw/errors/OpenClawRequestError');

/** The caller did nothing wrong: OpenClaw is down, misconfigured or failing. */
const OPENCLAW_UNAVAILABLE = Object.freeze({ statusCode: 502, code: 'openclaw_unavailable' });

/**
 * HTTP client wrapper for the OpenClaw microservice.
 * All endpoints require Bearer token authentication.
 */
class OpenClawService {
  /** @type {string} */
  #baseUrl;
  /** @type {string} */
  #secret;
  /** @type {number} */
  #timeout;
  #httpClient;

  /**
   * @param {string} baseUrl    e.g. "http://localhost:4000"
   * @param {string} secret     value of OPENCLAW_SECRET env var
   * @param {number} timeoutMs  default 30000
   */
  constructor(baseUrl, secret, timeoutMs = 30000, httpClient = axios) {
    this.#baseUrl  = baseUrl;
    this.#secret   = secret;
    this.#timeout  = timeoutMs;
    this.#httpClient = httpClient;
  }

  /**
   * Google Custom Search.
   * @param {string} query
   * @param {number} [num=5]
   * @returns {Promise<{ results: Array<{ title: string, link: string, snippet: string }> }>}
   */
  async search(query, num = 5) {
    const t0   = Date.now();
    const data = await this.#post('/search', { query, num });
    const time = Date.now() - t0;
    console.log(`[OpenClaw] search | query="${query.slice(0, 60)}" num=${num} results=${(data.results || []).length} time=${time}ms`);
    return data;
  }

  /**
   * Playwright headless crawl.
   * @param {string} url
   * @param {string|null} [selector=null]
   * @returns {Promise<{ title: string, text: string, url: string, httpStatus: number }>}
   */
  async crawl(url, selector = null) {
    const t0   = Date.now();
    const data = await this.#post('/crawl', { url, selector });
    const time = Date.now() - t0;
    console.log(`[OpenClaw] crawl | url="${url}" chars=${(data.text || '').length} time=${time}ms`);
    return data;
  }

  /**
   * Proxy an HTTP request.
   * @param {string} url
   * @param {string} [method='GET']
   * @param {object} [headers={}]
   * @param {*} [body=null]
   * @returns {Promise<{ status: number, data: any }>}
   */
  async fetch(url, method = 'GET', headers = {}, body = null) {
    return this.#post('/fetch', { url, method, headers, body });
  }

  /**
   * Playwright browser automation.
   * @param {string} url
   * @param {Array} steps
   * @returns {Promise<{ success: boolean, screenshot: string|null }>}
   */
  async automate(url, steps) {
    return this.#post('/automate', { url, steps });
  }

  /**
   * Lists the approvals that wait for a CEO decision.
   * @param {{ status: string, limit: number }} query
   * @returns {Promise<{ count: number, items: Array<object> }>}
   */
  async listApprovals({ status, limit }) {
    const query = new URLSearchParams({ status, limit: String(limit) });
    return this.#get(`/orchestrator/v1/approvals?${query.toString()}`);
  }

  async decideApproval(approvalId, {
    decision,
    decisionVersion,
    actorId,
    actorAccount,
    reason = null,
  }) {
    if (!approvalId) throw new TypeError('approvalId is required');
    return this.#post(
      `/orchestrator/v1/approvals/${encodeURIComponent(approvalId)}/decision`,
      { decision, decisionVersion, actorId, actorAccount, reason }
    );
  }

  async executeCeoCommand(commandName, {
    actorId,
    idempotencyKey,
    payload,
  }) {
    if (!commandName || !idempotencyKey) {
      throw new TypeError('commandName and idempotencyKey are required');
    }
    return this.#post(
      `/orchestrator/v1/commands/${encodeURIComponent(commandName)}`,
      { actorId, idempotencyKey, payload }
    );
  }

  /**
   * Runs dan_logistics: drafts a purchase order for the products below their security stock.
   * @param {{ requestId: string, productIds: string[], supplierName: string, expectedDeliveryDate: string }} request
   */
  async reorderStock({ requestId, productIds, supplierName, expectedDeliveryDate }) {
    return this.#post('/orchestrator/v1/agents/logistics/reorder', {
      requestId, productIds, supplierName, expectedDeliveryDate,
    });
  }

  async analyzeOpsOrder(orderId) {
    if (!/^[1-9]\d{0,18}$/.test(String(orderId))) {
      throw new TypeError('Invalid order id');
    }
    return this.#get(`/orchestrator/v1/agents/ops/orders/${encodeURIComponent(String(orderId))}`);
  }

  async getDashboardOverview() {
    return this.#get('/orchestrator/v1/dashboard/overview');
  }

  async getCompanyDashboardStatus() {
    const response = await this.getDashboardOverview();
    const integration = response.overview?.companyDashboard;
    if (!integration) {
      throw new Error(localization.t('agent.errors.company_dashboard_status_missing'));
    }
    return integration;
  }

  async updateRuntimeConfig(payload) {
    return this.#post('/orchestrator/v1/dashboard/runtime-config', payload);
  }

  async getCompanyResource(resource, params = {}) {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params || {})) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        query.set(k === 'perPage' ? 'per_page' : k, String(v).trim());
      }
    }
    const qs = query.toString();
    return this.#get(`/orchestrator/v1/dashboard/company/${encodeURIComponent(resource)}${qs ? `?${qs}` : ''}`);
  }

  /**
   * Mutate (create, update, delete) a company ERP resource via OpenClaw.
   * @param {'products'|'categories'|'customers'|'orders'} resource
   * @param {'create'|'update'|'delete'} action
   * @param {{ id?: string|number|null, payload?: object, idempotencyKey?: string|null }} [options={}]
   */
  async mutateCompanyResource(resource, action, { id = null, payload = {}, idempotencyKey = null } = {}) {
    const methodMap = { create: 'post', update: 'put', delete: 'delete' };
    const httpMethod = methodMap[action];
    if (!httpMethod) {
      throw new TypeError(`Unsupported company mutation action: ${action}`);
    }
    const path = action === 'create'
      ? `/orchestrator/v1/dashboard/company/${encodeURIComponent(resource)}`
      : `/orchestrator/v1/dashboard/company/${encodeURIComponent(resource)}/${encodeURIComponent(String(id))}`;

    const headers = {};
    if (idempotencyKey) {
      headers['Idempotency-Key'] = String(idempotencyKey);
    }
    return this.#request(httpMethod, path, payload, headers);
  }

  async getDashboardAgents() {
    return this.#get('/orchestrator/v1/dashboard/agents');
  }

  async controlDashboardAgent(agentId, command) {
    if (!agentId) throw new TypeError('agentId is required');
    return this.#post(
      `/orchestrator/v1/dashboard/agents/${encodeURIComponent(agentId)}/control`,
      command,
    );
  }

  async getDashboardWorkflows({
    limit = 50,
    offset = 0,
    agentId = '',
    state = '',
    search = '',
  } = {}) {
    const query = new URLSearchParams({
      limit: String(limit),
      offset: String(offset),
    });
    if (agentId) query.set('agentId', agentId);
    if (state) query.set('state', state);
    if (search) query.set('search', search);
    return this.#get(`/orchestrator/v1/dashboard/workflows?${query.toString()}`);
  }

  async getDashboardWorkflowDetail(workflowId) {
    if (!workflowId) throw new TypeError('workflowId is required');
    return this.#get(
      `/orchestrator/v1/dashboard/workflows/${encodeURIComponent(workflowId)}`,
    );
  }

  /**
   * Reads a file in OpenClaw workspace sandbox.
   * @param {string} relativePath
   * @param {string} [encoding='utf8']
   */
  async workspaceReadFile(relativePath, encoding = 'utf8') {
    return this.#post('/orchestrator/v1/workspace/read', { path: relativePath, encoding });
  }

  /**
   * Writes content to a file in OpenClaw workspace sandbox.
   * @param {string} relativePath
   * @param {string} content
   * @param {string} [encoding='utf8']
   */
  async workspaceWriteFile(relativePath, content, encoding = 'utf8') {
    return this.#post('/orchestrator/v1/workspace/write', { path: relativePath, content, encoding });
  }

  /**
   * Lists files in OpenClaw workspace sandbox directory.
   * @param {string} [relativePath='']
   */
  async workspaceListFiles(relativePath = '') {
    return this.#post('/orchestrator/v1/workspace/list', { path: relativePath });
  }

  /**
   * Deletes a file in OpenClaw workspace sandbox.
   * @param {string} relativePath
   */
  async workspaceDeleteFile(relativePath) {
    return this.#post('/orchestrator/v1/workspace/delete', { path: relativePath });
  }

  /**
   * Executes a safe bash command in OpenClaw workspace sandbox.
   * @param {string} command
   * @param {object} [options={}]
   */
  async workspaceExecuteCommand(command, { timeoutMs = 15000, environmentVariables = {} } = {}) {
    return this.#post('/orchestrator/v1/workspace/command', { command, timeoutMs, environmentVariables });
  }

  async #get(path) {
    return this.#request('get', path);
  }

  /**
   * @param {string} path
   * @param {object} body
   */
  async #post(path, body) {
    return this.#request('post', path, body);
  }

  async #request(httpMethod, path, body = undefined, extraHeaders = {}) {
    const method = path.slice(1);
    try {
      const config = {
        headers: { Authorization: `Bearer ${this.#secret}`, ...extraHeaders },
        timeout: this.#timeout,
      };
      let resp;
      if (httpMethod === 'get') {
        resp = await this.#httpClient.get(`${this.#baseUrl}${path}`, config);
      } else if (httpMethod === 'put') {
        resp = await this.#httpClient.put(`${this.#baseUrl}${path}`, body, config);
      } else if (httpMethod === 'delete') {
        resp = await this.#httpClient.delete(`${this.#baseUrl}${path}`, { ...config, data: body });
      } else {
        resp = await this.#httpClient.post(`${this.#baseUrl}${path}`, body, config);
      }
      return resp.data;
    } catch (err) {
      // axios error response
      if (err.response) {
        const status = err.response.status;
        if (status === 401 || status === 403) {
          console.error(`[OpenClaw] auth failed (${status}) | OPENCLAW_SECRET không khớp — kiểm tra cấu hình env của OpenClaw`, err.response.data || err.message);
          throw new OpenClawRequestError('OpenClaw auth failed (403)', OPENCLAW_UNAVAILABLE);
        }
        const msg = err.response.data?.error || err.message;
        console.error(`[OpenClaw] error | method=${method} status=${status} err="${msg}"`, err.response.data || err.message);
        if (status >= 500) {
          throw new OpenClawRequestError(msg, OPENCLAW_UNAVAILABLE);
        }
        throw new OpenClawRequestError(msg, {
          statusCode: status,
          code: err.response.data?.details?.code,
        });
      }
      // network error (ECONNREFUSED, timeout, etc.)
      console.error(`[OpenClaw] error | method=${method}`, err);
      throw new OpenClawRequestError(err.message, OPENCLAW_UNAVAILABLE);
    }
  }
}

module.exports = OpenClawService;
