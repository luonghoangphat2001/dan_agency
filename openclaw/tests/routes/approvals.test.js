'use strict';

const http = require('http');
const express = require('express');
const axios = require('axios');
const config = require('@config/config');
const createApiRouter = require('@routes/api');
const { errorHandler } = require('@middleware/error.middleware');
const ApprovalController = require('@modules/approval/controllers/ApprovalController');
const AppError = require('@utils/errors/app.error');

/**
 * Drives the real router, auth middleware and error middleware over HTTP, because a rejected
 * handler that never reaches the error middleware only shows up as a request without a response.
 */
describe('/orchestrator/v1/approvals', () => {
  let server;
  let client;
  let decisionService;
  let inboxService;

  beforeEach(async () => {
    decisionService = { decide: jest.fn() };
    inboxService = { list: jest.fn() };
    const app = express();
    app.use(express.json());
    app.use('/', createApiRouter({
      approval: new ApprovalController(decisionService, null, inboxService),
    }));
    app.use(errorHandler);
    server = http.createServer(app);
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    client = axios.create({
      baseURL: `http://127.0.0.1:${server.address().port}/orchestrator/v1`,
      headers: { Authorization: `Bearer ${config.apiSecret}` },
      timeout: 2000,
      validateStatus: () => true,
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => { server.close(resolve); });
  });

  test('GET / returns the pending approvals', async () => {
    inboxService.list.mockResolvedValue([{ approvalId: 'apr_1', decisionVersion: 2 }]);

    const response = await client.get('/approvals', { params: { status: 'pending', limit: 20 } });

    expect(response.status).toBe(200);
    expect(response.data).toMatchObject({
      ok: true,
      count: 1,
      items: [{ approvalId: 'apr_1', decisionVersion: 2 }],
    });
    expect(inboxService.list).toHaveBeenCalledWith({ status: 'pending', limit: '20' });
  });

  test('GET / needs the service credentials', async () => {
    const response = await client.get('/approvals', { headers: { Authorization: '' } });

    expect(response.status).toBe(401);
    expect(inboxService.list).not.toHaveBeenCalled();
  });

  test('POST /:approvalId/decision passes the approver role and account on', async () => {
    decisionService.decide.mockResolvedValue({ approval_id: 'apr_1', status: 'consumed' });

    const response = await client.post('/approvals/apr_1/decision', {
      decision: 'approve', decisionVersion: 1, actorId: 'admin', actorAccount: 'dan',
    });

    expect(response.status).toBe(200);
    expect(decisionService.decide).toHaveBeenCalledWith({
      approvalId: 'apr_1', decision: 'approve', decisionVersion: 1, actorId: 'admin', actorAccount: 'dan',
    });
  });

  test('POST /:approvalId/decision answers with the reason when the decision is refused', async () => {
    decisionService.decide.mockRejectedValue(new AppError('Approval was already decided', 409, {
      code: 'approval_replay_blocked',
      currentStatus: 'consumed',
    }));

    const response = await client.post('/approvals/apr_1/decision', {
      decision: 'approve', decisionVersion: 1, actorId: 'ceo',
    });

    expect(response.status).toBe(409);
    expect(response.data).toEqual({
      error: 'Approval was already decided',
      details: { code: 'approval_replay_blocked', currentStatus: 'consumed' },
    });
  });
});
