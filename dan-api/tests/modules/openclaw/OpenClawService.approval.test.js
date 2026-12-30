'use strict';

const OpenClawService = require('@modules/openclaw/services/OpenClawService');

describe('OpenClawService approval API', () => {
  const createService = (httpClient) => new OpenClawService(
    'https://openclaw.example',
    'openclaw-secret',
    9000,
    httpClient
  );

  test('reads the pending approvals', async () => {
    const httpClient = {
      get: jest.fn().mockResolvedValue({ data: { ok: true, count: 0, items: [] } }),
    };

    await expect(createService(httpClient).listApprovals({ status: 'pending', limit: 20 }))
      .resolves.toEqual({ ok: true, count: 0, items: [] });

    expect(httpClient.get).toHaveBeenCalledWith(
      'https://openclaw.example/orchestrator/v1/approvals?status=pending&limit=20',
      { headers: { Authorization: 'Bearer openclaw-secret' }, timeout: 9000 }
    );
  });

  test.each([
    [
      'keeps the status and code when OpenClaw refuses a decision',
      { response: { status: 409, data: { error: 'Approval was already decided', details: { code: 'approval_replay_blocked' } } } },
      { message: 'Approval was already decided', statusCode: 409, code: 'approval_replay_blocked' },
    ],
    [
      // A 401 must not reach the browser: it would sign the user out of dan-manager.
      'reports a wrong service secret as an OpenClaw problem',
      { response: { status: 401, data: { error: 'Unauthorized' } } },
      { message: 'OpenClaw auth failed (403)', statusCode: 502, code: 'openclaw_unavailable' },
    ],
    [
      'reports an internal OpenClaw error as an OpenClaw problem',
      { response: { status: 500, data: { error: 'boom' } } },
      { message: 'boom', statusCode: 502, code: 'openclaw_unavailable' },
    ],
    [
      'reports an unreachable OpenClaw',
      { message: 'connect ECONNREFUSED', config: { headers: { Authorization: 'Bearer openclaw-secret' } } },
      { message: 'connect ECONNREFUSED', statusCode: 502, code: 'openclaw_unavailable' },
    ],
  ])('%s', async (_case, httpError, expected) => {
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {});
    const httpClient = { post: jest.fn().mockRejectedValue(httpError) };

    const error = await createService(httpClient).decideApproval('apr_1', {
      decision: 'approve', decisionVersion: 1, actorId: 'ceo',
    }).catch((reason) => reason);

    expect(error).toMatchObject({ name: 'OpenClawRequestError', ...expected });
    expect(error.cause).toBeUndefined();
    logged.mockRestore();
  });

  test('posts a versioned CEO decision using the OpenClaw Bearer secret', async () => {
    const httpClient = {
      post: jest.fn().mockResolvedValue({
        data: { ok: true, approval: { status: 'consumed' } },
      }),
    };
    const service = new OpenClawService(
      'https://openclaw.example',
      'openclaw-secret',
      9000,
      httpClient
    );

    await service.decideApproval('apr/1', {
      decision: 'approve',
      decisionVersion: 2,
      actorId: 'ceo-1',
      actorAccount: 'dan',
      reason: 'ok',
    });

    expect(httpClient.post).toHaveBeenCalledWith(
      'https://openclaw.example/orchestrator/v1/approvals/apr%2F1/decision',
      {
        decision: 'approve',
        decisionVersion: 2,
        actorId: 'ceo-1',
        actorAccount: 'dan',
        reason: 'ok',
      },
      {
        headers: { Authorization: 'Bearer openclaw-secret' },
        timeout: 9000,
      }
    );
  });

  test('posts a durable CEO command to its versioned endpoint', async () => {
    const httpClient = {
      post: jest.fn().mockResolvedValue({
        data: { ok: true, receipt: { requestId: 'cmd_1' } },
      }),
    };
    const service = new OpenClawService(
      'https://openclaw.example',
      'openclaw-secret',
      9000,
      httpClient
    );

    await service.executeCeoCommand('analysis.request', {
      actorId: 'ceo-1',
      idempotencyKey: 'discord:1',
      payload: { question: 'Analyze revenue' },
    });

    expect(httpClient.post).toHaveBeenCalledWith(
      'https://openclaw.example/orchestrator/v1/commands/analysis.request',
      {
        actorId: 'ceo-1',
        idempotencyKey: 'discord:1',
        payload: { question: 'Analyze revenue' },
      },
      {
        headers: { Authorization: 'Bearer openclaw-secret' },
        timeout: 9000,
      }
    );
  });
});
