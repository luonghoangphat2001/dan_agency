'use strict';

const http = require('http');
const express = require('express');
const axios = require('axios');
const config = require('@config/config');
const createApiRouter = require('@routes/api');
const { errorHandler } = require('@middleware/error.middleware');
const OpsController = require('@modules/agent/controllers/OpsController');
const OpsOrderService = require('@modules/agent/services/agents/ops/ops-order.service');
const createOpsReadAdapter = require('@modules/agent/services/agents/ops/ops-read.adapter');
const SsotClient = require('@modules/platform/notification/adapter/ssot.client');
const TokenService = require('@modules/platform/auth/token.service');

describe('GET /orchestrator/v1/agents/ops/orders/:orderId', () => {
  let server;
  let backend;
  let client;
  let state;
  let responseData;

  beforeEach(async () => {
    state = 'ACTIVE';
    responseData = { data: { id: 1, status: 'pending', status_updated_at: null } };
    backend = { request: jest.fn(async () => ({ data: responseData })) };
    const ssot = new SsotClient({
      httpClient: backend,
      config: { baseUrl: 'http://ecommerce.invalid', agentCode: 'dan_ops', agentToken: 'ops-token' },
    });
    const orderService = new OpsOrderService({
      readAdapter: createOpsReadAdapter(ssot),
      agentRepository: { getLifecycleState: async () => state },
    });
    const app = express();
    app.use(createApiRouter({ ops: new OpsController(orderService) }));
    app.use(errorHandler);
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    client = axios.create({
      baseURL: `http://127.0.0.1:${server.address().port}/orchestrator/v1/agents/ops/orders`,
      headers: { Authorization: `Bearer ${config.apiSecret}` },
      validateStatus: () => true,
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  test('analyzes the order using only a backend GET', async () => {
    const response = await client.get('/1');
    expect(response.status).toBe(200);
    expect(response.data.proposal).toMatchObject({
      agent_id: 'dan_ops',
      evidence: [{ status: 'pending', overdue: null }],
      requested_actions: [],
    });
    expect(response.data.receipt).toBeNull();
    expect(backend.request).toHaveBeenCalledTimes(1);
    expect(backend.request.mock.calls[0][0]).toMatchObject({
      method: 'GET',
      url: 'http://ecommerce.invalid/api/v1/storefront/agents/orders/1',
      headers: { 'X-Agent-Code': 'dan_ops' },
    });
  });

  test('rejects unauthorized callers, invalid IDs and inactive agents', async () => {
    expect((await client.get('/1', { headers: { Authorization: '' } })).status).toBe(401);
    const userToken = TokenService.generateToken({ userId: 'user', role: 'user' });
    expect((await client.get('/1', { headers: { Authorization: `Bearer ${userToken}` } })).status).toBe(403);
    expect((await client.get('/abc')).status).toBe(400);
    state = 'PAUSED';
    expect((await client.get('/1')).status).toBe(409);
    expect(backend.request).not.toHaveBeenCalled();
  });

  test('does not interpret approval or a mismatched order as an order', async () => {
    responseData = { status: 'pending_approval' };
    expect((await client.get('/1')).status).toBe(502);
    responseData = { data: { id: 2, status: 'pending' } };
    expect((await client.get('/1')).status).toBe(502);
  });

  test('propagates a missing order and does not expose backend authentication failures', async () => {
    backend.request.mockRejectedValueOnce({ response: { status: 404 } });
    expect((await client.get('/1')).status).toBe(404);
    backend.request.mockRejectedValueOnce({ response: { status: 403 } });
    expect((await client.get('/1')).status).toBe(502);
  });

  test('reports missing ops configuration explicitly', async () => {
    await expect(new OpsController(null).analyzeOrder({ params: { orderId: '1' } }, {}))
      .rejects.toMatchObject({ statusCode: 503, details: { code: 'ssot_not_configured' } });
  });

  test('the ops adapter enables only order.read among planned actions', async () => {
    const adapter = createOpsReadAdapter({ request: jest.fn() });
    await expect(adapter.listOrders()).rejects.toMatchObject({
      statusCode: 503,
      details: { action: 'order.list', code: 'ssot_action_unavailable' },
    });
  });
});
