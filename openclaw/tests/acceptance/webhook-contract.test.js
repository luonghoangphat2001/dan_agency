'use strict';

/**
 * INT-06: webhook direction from the Laravel dashboard (DispatchWebhookJob) to openclaw.
 * Uses the real router, middleware, validator and signature policy. No network, no database.
 * These cases document the current faulty behaviour (defect D-21); update them when it is fixed.
 */
const crypto = require('crypto');

const SECRET = 'test-signing-key';
process.env.API_SECRET = SECRET;

const createApiRouter = require('@routes/api');
const WebhookVerificationMiddleware = require('@middleware/webhook-verification.middleware');
const SignaturePolicy = require('@shared/policy/signature.policy');
const EventIntakeValidation = require('@validations/event-intake.validation');

const EVENTS_PATH = '/orchestrator/v1/events';

const laravelBody = {
  webhook_id: '1',
  event: 'order.updated',
  timestamp: '2026-12-30T10:00:00+07:00',
  data: { id: 1, status: 'processing' },
  changes: { status: 'processing' },
};

const buildRequest = (body, headers = {}) => ({
  body,
  rawBody: Buffer.from(JSON.stringify(body)),
  headers,
  get: (name) => headers[name.toLowerCase()],
});

const buildResponse = () => {
  const res = { statusCode: 200, body: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  return res;
};

const laravelHeaders = (body) => ({
  'x-hub-signature': crypto.createHmac('sha256', SECRET).update(JSON.stringify(body)).digest('hex'),
});

describe('INT-06 webhook from dashboard to openclaw', () => {
  test('documents: the route throws for every event because the router injects the wrong dependency name', async () => {
    const router = createApiRouter({ eventIntake: { ingest: jest.fn() } });
    const layer = router.stack.find((item) => item.route && item.route.path === EVENTS_PATH);
    const [verification] = layer.route.stack;
    const next = jest.fn();

    await expect(verification.handle(buildRequest(laravelBody, laravelHeaders(laravelBody)), buildResponse(), next))
      .rejects.toThrow(/reading 'verify'/);
    expect(next).not.toHaveBeenCalled();
  });

  test('documents: with the wiring corrected, the headers sent by Laravel are still refused', async () => {
    const middleware = new WebhookVerificationMiddleware({
      signatureService: new SignaturePolicy({ keys: { 'default-key': SECRET } }),
      eventRepository: { findByDeliveryId: async () => null, findByEventId: async () => null },
    });
    const res = buildResponse();
    const next = jest.fn();

    await middleware.handle(buildRequest(laravelBody, laravelHeaders(laravelBody)), res, next);

    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('documents: the body sent by Laravel lacks fields required by the openclaw event schema', () => {
    const verified = { signature: 'v1=checked', deliveryId: 'delivery-1', keyId: 'default-key' };
    const request = { ...buildRequest(laravelBody), webhookVerification: { valid: true, ...verified } };
    const validate = EventIntakeValidation.validate || EventIntakeValidation.prototype.validate;

    let problem = null;
    try {
      validate.call(EventIntakeValidation, request);
    } catch (error) {
      problem = error;
    }

    expect(problem?.details?.missing).toEqual(['event_id', 'schema_version']);
  });

  test('documents: the validator is a class, so Express cannot call it as a middleware function', () => {
    expect(() => EventIntakeValidation(buildRequest(laravelBody), buildResponse(), jest.fn())).toThrow(/without 'new'/);
  });
});
