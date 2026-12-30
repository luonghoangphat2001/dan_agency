'use strict';

const http = require('http');
const express = require('express');
const axios = require('axios');
const config = require('@config/config');
const createApiRouter = require('@routes/api');
const { errorHandler } = require('@middleware/error.middleware');
const LogisticsController = require('@modules/agent/controllers/LogisticsController');
const LogisticsReorderService = require('@modules/agent/services/agents/logistics/logistics-reorder.service');
const SsotReadAdapter = require('@modules/platform/notification/adapter/ssot-read.adapter');
const SsotWriteAdapter = require('@modules/platform/notification/adapter/ssot-write.adapter');
const SsotClient = require('@modules/platform/notification/adapter/ssot.client');

/**
 * Drives the real router, agent, policies and SSOT client. Only the ecommerce backend is simulated.
 */
describe('POST /orchestrator/v1/agents/logistics/reorder', () => {
  const REQUEST = {
    requestId: 'dan-confirm:ACT-1', productIds: ['2', '1'], supplierName: 'NCC1', expectedDeliveryDate: '2027-01-05',
  };
  let server;
  let client;
  let backend;
  let products;
  let lifecycleState;

  const posts = () => backend.request.mock.calls.map(([call]) => call).filter(({ method }) => method === 'POST');
  const start = async (controller) => {
    const app = express();
    app.use(express.json());
    app.use('/', createApiRouter({ logistics: controller }));
    app.use(errorHandler);
    server = http.createServer(app);
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    const api = axios.create({
      baseURL: `http://127.0.0.1:${server.address().port}/orchestrator/v1`,
      headers: { Authorization: `Bearer ${config.apiSecret}` },
      timeout: 2000,
      validateStatus: () => true,
    });
    client = (body, options) => api.post('/agents/logistics/reorder', body, options);
  };

  beforeEach(async () => {
    lifecycleState = 'ACTIVE';
    products = {
      1: { product_id: 1, qty: 4, security_stock: 10, unit_cost: 25000 },
      2: { product_id: 2, qty: 10, security_stock: 8, unit_cost: null },
    };
    backend = {
      request: jest.fn(async ({ method, url, headers }) => {
        if (method === 'POST') {
          return {
            data: {
              action_id: 'purchase_order_draft:7', idempotency_key: headers['Idempotency-Key'], status: 'completed',
              resource_type: 'purchase_order_draft', resource_id: '7', resource_version: '1', executed_at: '2026-12-30T00:00:00Z',
            },
          };
        }
        const product = products[url.split('/').pop()];
        if (product) return { data: { data: product } };
        throw Object.assign(new Error('not found'), { response: { status: 404, data: { message: 'Product not found.' } } });
      }),
    };
    const ssot = new SsotClient({
      httpClient: backend, config: { baseUrl: 'http://ecommerce.invalid', agentCode: 'test', agentToken: 'test' },
    });
    await start(new LogisticsController(new LogisticsReorderService({
      readAdapter: new SsotReadAdapter({ client: ssot }),
      writeAdapter: new SsotWriteAdapter({ client: ssot }),
      agentRepository: { getLifecycleState: async () => lifecycleState },
    })));
  });

  afterEach(async () => {
    await new Promise((resolve) => { server.close(resolve); });
  });

  test('drafts an order for the shortages only', async () => {
    const response = await client(REQUEST);

    expect(response.status).toBe(200);
    expect(response.data).toMatchObject({
      status: 'draft_created',
      proposal: { agent_id: 'dan_logistics', recommendations: [{ product_id: 1, reorder_quantity: 6 }] },
      receipt: { resource_id: '7' },
    });
    expect(posts()).toHaveLength(1);
    expect(posts()[0]).toMatchObject({
      url: 'http://ecommerce.invalid/api/v1/storefront/agents/purchase-orders/drafts',
      data: { supplier_name: 'NCC1', total_amount: 150000, expected_delivery_date: '2027-01-05' },
    });
  });

  test('the key follows the request, not the order of the products', async () => {
    await client(REQUEST);
    await client({ ...REQUEST, productIds: ['1', '2', '2'] });
    await client({ ...REQUEST, requestId: 'dan-confirm:ACT-2' });

    const [first, again, other] = posts().map(({ headers }) => headers['Idempotency-Key']);
    expect(again).toBe(first);
    expect(other).not.toBe(first);
  });

  test('sends nothing when the stock is sufficient', async () => {
    products[1].qty = 10;

    const response = await client(REQUEST);

    expect(response.data).toMatchObject({ status: 'no_shortage', receipt: null });
    expect(posts()).toHaveLength(0);
  });

  test('refuses a total that needs an approval', async () => {
    products[1].unit_cost = 100000;

    const response = await client(REQUEST);

    expect(response.status).toBe(409);
    expect(response.data.details.code).toBe('action_approval_required');
    expect(posts()).toHaveLength(0);
  });

  test('does not run while the agent is paused', async () => {
    lifecycleState = 'PAUSED';

    const response = await client(REQUEST);

    expect(response.status).toBe(409);
    expect(response.data.details.code).toBe('agent_not_active');
    expect(backend.request).not.toHaveBeenCalled();
  });

  test('tells the caller about an unknown product but hides a rejected token as a gateway error', async () => {
    const missing = await client({ ...REQUEST, productIds: ['99'] });
    expect(missing.status).toBe(404);
    expect(missing.data.details.code).toBe('ssot_resource_not_found');

    backend.request.mockRejectedValue(Object.assign(new Error('no'), { response: { status: 401, data: {} } }));
    const rejected = await client(REQUEST);
    expect(rejected.status).toBe(502);
    expect(rejected.data.details.code).toBe('ssot_authentication_failed');
  });

  test.each([
    ['no products', { productIds: [] }],
    ['a product name', { productIds: ['trà sữa'] }],
    ['a date that does not exist', { expectedDeliveryDate: '2027-02-30' }],
    ['no supplier', { supplierName: ' ' }],
    ['no request id', { requestId: undefined }],
  ])('rejects a request with %s', async (_name, change) => {
    const response = await client({ ...REQUEST, ...change });

    expect(response.status).toBe(400);
    expect(backend.request).not.toHaveBeenCalled();
  });

  test('needs the service credentials', async () => {
    const response = await client(REQUEST, { headers: { Authorization: '' } });
    expect([401, 403]).toContain(response.status);
  });

  test('answers 503 when the backend is not configured', async () => {
    await new Promise((resolve) => { server.close(resolve); });
    await start(new LogisticsController(null));

    const response = await client(REQUEST);
    expect(response.status).toBe(503);
    expect(response.data.details.code).toBe('ssot_not_configured');
  });
});
