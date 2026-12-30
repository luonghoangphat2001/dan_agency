'use strict';

const http = require('http');
const express = require('express');
const axios = require('axios');
const createApiRouter = require('@routes/api');
const configureErrorHandlers = require('@bootstrap/express/errors');
const AgentController = require('@modules/agent/controllers/AgentController');
const OpenClawController = require('@modules/openclaw/controllers/OpenClawController');
const OpenClawRequestError = require('@modules/openclaw/errors/OpenClawRequestError');
const TokenService = require('@modules/auth/services/TokenService');

const unusedHandler = (_req, res) => res.status(501).end();

/** The router needs a handler for every route; the test only cares about the given controllers. */
const controllersWith = (controllers) => new Proxy(controllers, {
  get: (target, name) => target[name] || new Proxy({}, { get: () => unusedHandler }),
});

const login = (user) => ({ headers: { Authorization: `Bearer ${TokenService.generateToken(user)}` } });

/**
 * Drives the real router, login middleware and error handlers over HTTP, because a rejected
 * handler that never reaches the error handlers only shows up as a request without a response.
 */
describe('/api', () => {
  let server;
  let client;

  const start = async (controllers) => {
    const app = express();
    app.use(express.json());
    app.use('/api', createApiRouter(controllersWith(controllers)));
    configureErrorHandlers(app);
    server = http.createServer(app);
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    client = axios.create({
      baseURL: `http://127.0.0.1:${server.address().port}/api`,
      timeout: 1000,
      validateStatus: () => true,
    });
  };

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await new Promise((resolve) => { server.close(resolve); });
  });

  describe('a request that fails', () => {
    test('gets the reason when OpenClaw is down', async () => {
      const service = {
        getOverview: jest.fn().mockRejectedValue(new OpenClawRequestError('connect ECONNREFUSED', { statusCode: 502 })),
      };
      await start({ openclaw: new OpenClawController(service) });

      const response = await client.get('/openclaw/overview', login({ userId: 1, username: 'dan', role: 'admin' }));

      expect(response.status).toBe(502);
      expect(response.data).toMatchObject({ ok: false, error: 'connect ECONNREFUSED' });
    });

    test('gets a 500 without the details of an unexpected error', async () => {
      await start({ auth: { login: async () => { throw new Error('Unknown column password_hash'); }, logout: unusedHandler, getMe: unusedHandler } });

      const response = await client.post('/login', { username: 'dan' });

      expect(response.status).toBe(500);
      expect(response.data).toMatchObject({ ok: false, error: 'Internal server error' });
    });
  });

  describe('/agent', () => {
    let agentService;

    beforeEach(async () => {
      agentService = {
        chat: jest.fn().mockResolvedValue({ answer: 'ok' }),
        getRunTrace: jest.fn(),
        getToolRegistry: jest.fn(),
      };
      await start({ agent: new AgentController(agentService) });
    });

    test.each([
      ['post', '/agent/chat'],
      ['get', '/agent/tools'],
      ['get', '/agent/runs/1'],
    ])('%s %s needs a login', async (method, path) => {
      const response = await client.request({ method, url: path, data: { prompt: 'xin chào' } });

      expect(response.status).toBe(401);
      expect(agentService.chat).not.toHaveBeenCalled();
      expect(agentService.getToolRegistry).not.toHaveBeenCalled();
      expect(agentService.getRunTrace).not.toHaveBeenCalled();
    });

    test('chat runs as the logged-in account, whatever the caller claims to be', async () => {
      const { headers } = login({ userId: 7, username: 'lan', role: 'user' });

      const response = await client.post('/agent/chat', { prompt: 'xin chào' }, { headers: { ...headers, 'x-user-id': '1' } });

      expect(response.status).toBe(200);
      expect(agentService.chat).toHaveBeenCalledWith(expect.objectContaining({ userId: '7', username: 'lan' }));
    });
  });
});
