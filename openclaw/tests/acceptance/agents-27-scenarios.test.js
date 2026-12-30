'use strict';

/**
 * Acceptance tests for the 27 scenarios of the five business agents (group test document).
 * Real code: agents, services, SsotWriteAdapter, RiskEvaluator, validators, SsotClient.
 * Simulated: read data and the HTTP layer to the ecommerce backend. No network calls, no real writes.
 * Run: npx jest tests/acceptance
 * To save the actual results as JSON, set the environment variable ACCEPTANCE_OUT=<file path>.
 */
const fs = require('node:fs');
const RndAgent = require('@modules/agent/services/agents/rnd.agent');
const LogisticsAgent = require('@modules/agent/services/agents/logistics.agent');
const CfoAgent = require('@modules/agent/services/agents/cfo.agent');
const OpsAgent = require('@modules/agent/services/agents/ops.agent');
const CskhAgent = require('@modules/agent/services/agents/cskh.agent');
const OperationsService = require('@modules/agent/services/agents/ops/operations.service');
const SsotWriteAdapter = require('@modules/platform/notification/adapter/ssot-write.adapter');
const SsotReadAdapter = require('@modules/platform/notification/adapter/ssot-read.adapter');
const SsotClient = require('@modules/platform/notification/adapter/ssot.client');

const KEY = `idem:v1:test:${'a'.repeat(64)}`;
const NOW = new Date('2026-12-29T10:00:00.000Z');
const actual = {};
const record = (id, value) => { actual[id] = value; };

afterAll(() => {
  if (process.env.ACCEPTANCE_OUT) {
    fs.writeFileSync(process.env.ACCEPTANCE_OUT, JSON.stringify(actual, null, 2));
  }
});

/** Real write adapter; only the HTTP layer is replaced. */
function writeStack(respond) {
  const httpClient = {
    request: jest.fn(async (req) => (respond ? respond(req) : {
      data: {
        action_id: 'act_1',
        idempotency_key: req.headers['Idempotency-Key'],
        status: 'completed',
        resource_type: 'test',
        resource_id: '1',
        resource_version: 'v3',
        executed_at: NOW.toISOString(),
      },
    })),
  };
  const client = new SsotClient({
    httpClient,
    config: { baseUrl: 'http://sandbox.invalid', agentCode: 'test', agentToken: 'test' },
  });
  return { httpClient, writeAdapter: new SsotWriteAdapter({ client, allowPlanned: true }) };
}
const codeOf = async (promise) => {
  try { await promise; return null; } catch (error) { return error.code || error.details?.code || error.message; }
};
const consumed = (actionId) => ({ status: 'consumed', action_id: actionId });

describe('dan_rnd', () => {
  const run = (products) => new RndAgent({
    readAdapter: { listProducts: async () => ({ data: products }) }, clock: () => NOW,
  }).execute({ workflowId: 'wf' });
  const product = (id, cost, sales) => ({ id, name: id, price: 100000, cost, sales_count: sales });

  test('RND-01 slow sales', async () => {
    const p = await run([product('A', 60000, 3)]);
    record('RND-01', { margin_rate: p.evidence[0].margin_rate, signals: p.evidence[0].signals, recommendations: p.recommendations.length, requested_actions: p.requested_actions.length });
    expect(actual['RND-01']).toEqual({ margin_rate: 0.4, signals: ['slow_sales'], recommendations: 1, requested_actions: 0 });
    expect(p.recommendations[0].recommendation).toBe('review_menu_item');
  });
  test('RND-02 low margin', async () => {
    const p = await run([product('B', 85000, 20)]);
    record('RND-02', { margin_rate: p.evidence[0].margin_rate, signals: p.evidence[0].signals, recommend: p.recommendations.map((r) => r.product_id) });
    expect(actual['RND-02']).toEqual({ margin_rate: 0.15, signals: ['low_margin'], recommend: ['B'] });
  });
  test('RND-03 both signals', async () => {
    const p = await run([product('C', 90000, 2)]);
    record('RND-03', { margin_rate: p.evidence[0].margin_rate, signals: p.evidence[0].signals, recommendations: p.recommendations.length });
    expect(actual['RND-03']).toEqual({ margin_rate: 0.1, signals: ['slow_sales', 'low_margin'], recommendations: 1 });
  });
  test('RND-04 exact threshold', async () => {
    const p = await run([product('D', 80000, 6), product('E', 80000, 5)]);
    record('RND-04', { D: p.evidence[0].signals, E: p.evidence[1].signals });
    expect(actual['RND-04']).toEqual({ D: [], E: ['slow_sales'] });
  });
  test('RND-05 nothing to review', async () => {
    const empty = await run([]);
    const good = await run([product('F', 50000, 10), product('G', 80000, 6)]);
    record('RND-05', [empty, good].map((p) => ({ type: p.proposal_type, evidence: p.evidence.length, recommendations: p.recommendations.length, requested_actions: p.requested_actions.length })));
    expect(actual['RND-05']).toEqual([
      { type: 'menu_review', evidence: 0, recommendations: 0, requested_actions: 0 },
      { type: 'menu_review', evidence: 2, recommendations: 0, requested_actions: 0 },
    ]);
  });
});

describe('dan_logistics', () => {
  const run = (items, options = {}, stack = writeStack()) => {
    const agent = new LogisticsAgent({
      readAdapter: { getInventory: async (id) => ({ data: items.find((i) => i.product_id === id) }) },
      writeAdapter: stack.writeAdapter,
      clock: () => NOW,
    });
    return agent.execute({
      workflowId: 'wf', productIds: items.map((i) => i.product_id), supplierName: 'NCC1',
      expectedDeliveryDate: '2027-01-05', actionId: 'act_1', idempotencyKey: KEY,
      grantedPermissions: ['purchase_order_draft.create'], ...options,
    });
  };
  const A = { product_id: 'A', qty: 4, security_stock: 10, unit_cost: 25000 };

  test('LOG-01 below security stock', async () => {
    const stack = writeStack();
    const { proposal, receipt } = await run([A], {}, stack);
    const sent = stack.httpClient.request.mock.calls[0][0];
    record('LOG-01', { reorder: proposal.recommendations[0].reorder_quantity, estimated_cost: proposal.evidence[0].estimated_cost, action: proposal.requested_actions[0].action, http_body: sent.data, receipt: receipt.status });
    expect(actual['LOG-01']).toEqual({ reorder: 6, estimated_cost: 150000, action: 'inventory.purchase_order_draft.create', http_body: { supplier_name: 'NCC1', total_amount: 150000, expected_delivery_date: '2027-01-05' }, receipt: 'completed' });
  });
  test('LOG-02 several products', async () => {
    const { proposal } = await run([A, { product_id: 'B', qty: 2, security_stock: 5, unit_cost: 10000 }, { product_id: 'C', qty: 10, security_stock: 8 }]);
    record('LOG-02', { recommendations: proposal.recommendations.map((r) => [r.product_id, r.reorder_quantity]), evidence: proposal.evidence.map((e) => e.product_id), total: proposal.requested_actions[0].payload.total_amount });
    expect(actual['LOG-02']).toEqual({ recommendations: [['A', 6], ['B', 3]], evidence: ['A', 'B'], total: 180000 });
  });
  test('LOG-03 enough stock', async () => {
    const stack = writeStack();
    const { proposal, receipt } = await run([{ product_id: 'A', qty: 10, security_stock: 10 }, { product_id: 'B', qty: 12, security_stock: 10 }], {}, stack);
    record('LOG-03', { requested_actions: proposal.requested_actions.length, receipt, http_calls: stack.httpClient.request.mock.calls.length });
    expect(actual['LOG-03']).toEqual({ requested_actions: 0, receipt: null, http_calls: 0 });
  });
  test('LOG-04 missing permission or approval', async () => {
    const stack = writeStack();
    const noPermission = await codeOf(run([A], { grantedPermissions: [] }, stack));
    const noApproval = await codeOf(run([{ ...A, unit_cost: 100000 }], {}, stack));
    record('LOG-04', { no_permission: noPermission, over_500k_without_approval: noApproval, http_calls: stack.httpClient.request.mock.calls.length });
    expect(actual['LOG-04']).toEqual({ no_permission: 'action_policy_denied', over_500k_without_approval: 'action_approval_required', http_calls: 0 });
  });
  test('LOG-05 repeated request: only the client side (same key) can be checked', async () => {
    const stack = writeStack();
    await run([A], {}, stack); await run([A], {}, stack);
    const keys = stack.httpClient.request.mock.calls.map(([r]) => r.headers['Idempotency-Key']);
    record('LOG-05', { http_calls: keys.length, same_key: keys[0] === keys[1] });
    expect(actual['LOG-05']).toEqual({ http_calls: 2, same_key: true });
  });
});

describe('dan_cfo', () => {
  const make = (finance, stack = writeStack()) => new CfoAgent({
    readAdapter: {
      getFinanceSummary: async () => ({ data: finance }),
      getOrder: async () => ({ data: { id: 'O01', total: 500000, refunded_amount: 100000 } }),
    },
    writeAdapter: stack.writeAdapter, clock: () => NOW,
  });
  const refund = { workflowId: 'wf', orderId: 'O01', amount: 150000, reason: 'Khách yêu cầu' };
  const reconcile = async (id, recorded) => {
    const p = await make({ expected_revenue: 10000000, recorded_revenue: recorded }).reconcile({ workflowId: 'wf', period: 'month' });
    record(id, { variance: p.evidence[0].variance, balanced: p.evidence[0].balanced, recommendations: p.recommendations.map((r) => r.recommendation), requested_actions: p.requested_actions.length });
  };

  test('CFO-01 balanced reconciliation', async () => {
    await reconcile('CFO-01', 10000000);
    expect(actual['CFO-01']).toEqual({ variance: 0, balanced: true, recommendations: [], requested_actions: 0 });
  });
  test('CFO-02 reconciliation variance', async () => {
    await reconcile('CFO-02', 9500000);
    expect(actual['CFO-02']).toEqual({ variance: -500000, balanced: false, recommendations: ['manual_reconciliation_review'], requested_actions: 0 });
  });
  test('CFO-03 proposal only', async () => {
    const stack = writeStack();
    const { proposal, receipt } = await make({}, stack).refund(refund);
    record('CFO-03', { refundable: proposal.evidence[0].refundable_amount, action: proposal.requested_actions[0].action, approval_required: proposal.requested_actions[0].approval_required, receipt, http_calls: stack.httpClient.request.mock.calls.length });
    expect(actual['CFO-03']).toEqual({ refundable: 400000, action: 'finance.refund.execute', approval_required: true, receipt: null, http_calls: 0 });
  });
  test('CFO-04 invalid amounts', async () => {
    const stack = writeStack();
    const result = {};
    for (const amount of [400001, 0, -1, 1.5]) {
      result[amount] = await codeOf(make({}, stack).refund({ ...refund, amount, execute: true }));
    }
    record('CFO-04', { ...result, http_calls: stack.httpClient.request.mock.calls.length });
    expect(Object.values(result)).toEqual(Array(4).fill('refund_amount_invalid'));
    expect(stack.httpClient.request).not.toHaveBeenCalled();
  });
  test('CFO-05 with and without approval', async () => {
    const stack = writeStack();
    const base = { ...refund, execute: true, actionId: 'act_1', idempotencyKey: KEY };
    const permission = ['refund.execute'];
    const noPermission = await codeOf(make({}, stack).refund({ ...base, grantedPermissions: [], approval: consumed('act_1') }));
    const noApproval = await codeOf(make({}, stack).refund({ ...base, grantedPermissions: permission }));
    const wrongAction = await codeOf(make({}, stack).refund({ ...base, grantedPermissions: permission, approval: consumed('act_other') }));
    const callsBefore = stack.httpClient.request.mock.calls.length;
    const { receipt } = await make({}, stack).refund({ ...base, grantedPermissions: permission, approval: consumed('act_1') });
    record('CFO-05', { no_permission: noPermission, no_approval: noApproval, approval_of_other_action: wrongAction, http_calls_when_denied: callsBefore, approved: receipt.status });
    expect(actual['CFO-05']).toEqual({ no_permission: 'action_policy_denied', no_approval: 'action_approval_required', approval_of_other_action: 'action_approval_required', http_calls_when_denied: 0, approved: 'completed' });
  });
});

describe('dan_ops', () => {
  const run = (order, options = {}, stack = writeStack(), clock = '2026-12-29T10:06:00.000Z') => new OpsAgent({
    readAdapter: { getOrder: async () => ({ data: { id: 1, status_updated_at: NOW.toISOString(), ...order } }) },
    writeAdapter: stack.writeAdapter, clock: () => new Date(clock),
  }).execute({ workflowId: 'wf', orderId: 1, ...options });

  test('OPS-01 SLA exceeded', async () => {
    const { proposal } = await run({ status: 'pending' });
    const e = proposal.evidence[0];
    record('OPS-01', { elapsed: e.elapsed_minutes, threshold: e.threshold_minutes, overdue: e.overdue, recommendations: proposal.recommendations.map((r) => r.recommendation) });
    expect(actual['OPS-01']).toEqual({ elapsed: 6, threshold: 5, overdue: true, recommendations: ['prioritize_order'] });
  });
  test('OPS-02 exact threshold', async () => {
    const { proposal } = await run({ status: 'processing' }, {}, writeStack(), '2026-12-29T10:30:00.000Z');
    const e = proposal.evidence[0];
    record('OPS-02', { elapsed: e.elapsed_minutes, threshold: e.threshold_minutes, overdue: e.overdue, recommendations: proposal.recommendations.length });
    expect(actual['OPS-02']).toEqual({ elapsed: 30, threshold: 30, overdue: false, recommendations: 0 });
  });
  test('OPS-03 proposal only', async () => {
    const stack = writeStack();
    const { proposal, receipt } = await run({ status: 'processing' }, { targetStatus: 'delivering' }, stack);
    record('OPS-03', { type: proposal.proposal_type, action: proposal.requested_actions[0].action, receipt, http_calls: stack.httpClient.request.mock.calls.length });
    expect(actual['OPS-03']).toEqual({ type: 'order_operations', action: 'ops.order_status.update', receipt: null, http_calls: 0 });
  });
  test('OPS-04 invalid transitions', async () => {
    const stack = writeStack();
    const options = (targetStatus) => ({ targetStatus, executeStatusChange: true });
    record('OPS-04', {
      'pending->completed': await codeOf(run({ status: 'pending' }, options('completed'), stack)),
      'cancelled->processing': await codeOf(run({ status: 'cancelled' }, options('processing'), stack)),
      http_calls: stack.httpClient.request.mock.calls.length,
    });
    expect(actual['OPS-04']).toEqual({ 'pending->completed': 'order_status_transition_invalid', 'cancelled->processing': 'order_status_transition_invalid', http_calls: 0 });
  });
  test('OPS-05 version lock: real header, simulated 409 response', async () => {
    const options = { targetStatus: 'delivering', executeStatusChange: true, actionId: 'act_1', idempotencyKey: KEY, grantedPermissions: ['order_status.update'] };
    const ok = writeStack();
    const { receipt } = await run({ status: 'processing', resource_version: 'v2' }, options, ok);
    const stale = writeStack(() => { throw Object.assign(new Error('conflict'), { response: { status: 409, data: {} } }); });
    const conflict = await codeOf(run({ status: 'processing', resource_version: 'v2' }, { ...options, expectedResourceVersion: 'v1' }, stale));
    const denied = await codeOf(run({ status: 'processing' }, { ...options, grantedPermissions: [] }));
    record('OPS-05', { if_match: ok.httpClient.request.mock.calls[0][0].headers['If-Match'], receipt: receipt.status, stale_if_match: stale.httpClient.request.mock.calls[0][0].headers['If-Match'], stale_result: conflict, no_permission: denied });
    expect(actual['OPS-05']).toEqual({ if_match: 'v2', receipt: 'completed', stale_if_match: 'v1', stale_result: 'ssot_version_conflict', no_permission: 'action_policy_denied' });
  });
  test('OPS-06 intermediate status new', async () => {
    const attempt = async (from, to) => (await codeOf(run({ status: from }, { targetStatus: to }))) || 'allowed';
    record('OPS-06', {
      'pending->new': await attempt('pending', 'new'),
      'new->processing': await attempt('new', 'processing'),
      'pending->processing': await attempt('pending', 'processing'),
      'pending->confirmed': await attempt('pending', 'confirmed'),
    });
    expect(Object.values(actual['OPS-06'])).toEqual(['allowed', 'allowed', 'allowed', 'order_status_transition_invalid']);
  });
});

describe('dan_cskh', () => {
  const feedback = [
    { id: 'F01', rating: 5, sentiment: 'positive', customer_name: 'An' },
    { id: 'F02', rating: 2, sentiment: 'neutral', customer_name: 'Bình' },
    { id: 'F03', rating: 4, sentiment: 'negative', customer_name: 'Chi' },
  ];
  const run = (feedbackId, options = {}, stack = writeStack()) => new CskhAgent({
    readAdapter: { listCustomerFeedback: async () => ({ data: feedback }) },
    writeAdapter: stack.writeAdapter, clock: () => NOW,
  }).execute({ workflowId: 'wf', feedbackId, customerId: 'C1', voucherCode: 'SORRY50', voucherExpiry: '2027-01-31T00:00:00Z', ...options });
  const brief = ({ proposal, receipts }) => ({
    actions: proposal.requested_actions.map((a) => a.action),
    voucher: proposal.requested_actions[1]?.payload.amount ?? null,
    confidence: proposal.requested_actions[0].payload.confidence,
    receipts: Object.keys(receipts).length,
  });
  const SEND = 'cskh.response.send'; const ISSUE = 'cskh.voucher.issue';

  test('CSKH-01 good review', async () => {
    record('CSKH-01', brief(await run('F01')));
    expect(actual['CSKH-01']).toEqual({ actions: [SEND], voucher: null, confidence: 0.95, receipts: 0 });
  });
  test('CSKH-02 low rating', async () => {
    const stack = writeStack();
    const result = await run('F02', {}, stack);
    record('CSKH-02', { ...brief(result), type: result.proposal.requested_actions[1].payload.type, http_calls: stack.httpClient.request.mock.calls.length });
    expect(actual['CSKH-02']).toEqual({ actions: [SEND, ISSUE], voucher: 50000, confidence: 0.95, receipts: 0, type: 'fixed', http_calls: 0 });
  });
  test('CSKH-03 negative sentiment', async () => {
    record('CSKH-03', brief(await run('F03')));
    expect(actual['CSKH-03']).toEqual({ actions: [SEND, ISSUE], voucher: 50000, confidence: 0.95, receipts: 0 });
  });
  test('CSKH-04 missing feedback', async () => {
    const stack = writeStack();
    record('CSKH-04', { error: await codeOf(run('F99', { executeResponse: true, executeVoucher: true }, stack)), http_calls: stack.httpClient.request.mock.calls.length });
    expect(actual['CSKH-04']).toEqual({ error: 'customer_feedback_not_found', http_calls: 0 });
  });
  test('CSKH-05 voucher not justified', async () => {
    const stack = writeStack();
    record('CSKH-05', { error: await codeOf(run('F01', { executeVoucher: true }, stack)), http_calls: stack.httpClient.request.mock.calls.length });
    expect(actual['CSKH-05']).toEqual({ error: 'voucher_not_justified', http_calls: 0 });
  });
  test('CSKH-06 execute response and voucher', async () => {
    const execute = { executeResponse: true, executeVoucher: true };
    const action = (permission) => ({ actionId: 'act_1', idempotencyKey: KEY, grantedPermissions: permission });
    const { receipts } = await run('F02', { ...execute, responseAction: action(['cskh_response.send']), voucherAction: action(['voucher.issue']) });
    const stack = writeStack();
    const denied = await codeOf(run('F02', { ...execute, responseAction: action([]), voucherAction: action([]) }, stack));
    record('CSKH-06', { response: receipts.response.status, voucher: receipts.voucher.status, no_permission: denied, http_calls_when_denied: stack.httpClient.request.mock.calls.length });
    expect(actual['CSKH-06']).toEqual({ response: 'completed', voucher: 'completed', no_permission: 'action_policy_denied', http_calls_when_denied: 0 });
  });
});

describe('Extra findings outside the 27 scenarios (documents current behaviour)', () => {
  test('X-01 default configuration blocks reads and writes because every action is still "planned"', async () => {
    const client = { request: jest.fn() };
    record('X-01', {
      read: await codeOf(new SsotReadAdapter({ client }).listProducts({})),
      write: await codeOf(new SsotWriteAdapter({ client }).executeRefund({ order_id: 1, amount: 1, reason: 'test' }, {})),
    });
    expect(actual['X-01']).toEqual({ read: 'ssot_action_unavailable', write: 'ssot_action_unavailable' });
  });
  test('X-02 Laravel orders in status "new" are monitored with a 10-minute SLA', () => {
    const service = new OperationsService();
    const sla = service.analyzeSla({ status: 'new', status_updated_at: '2026-12-29T07:00:00Z' }, NOW);
    record('X-02', { waited_minutes: 180, ...sla });
    expect(actual['X-02']).toMatchObject({ overdue: true, threshold_minutes: 10 });
  });
  test('X-03 response is sent before the voucher is refused', async () => {
    const stack = writeStack();
    const agent = new CskhAgent({ readAdapter: { listCustomerFeedback: async () => ({ data: [{ id: 'F01', rating: 5, sentiment: 'positive' }] }) }, writeAdapter: stack.writeAdapter, clock: () => NOW });
    const error = await codeOf(agent.execute({ workflowId: 'wf', feedbackId: 'F01', executeResponse: true, executeVoucher: true, responseAction: { actionId: 'act_1', idempotencyKey: KEY, grantedPermissions: ['cskh_response.send'] } }));
    record('X-03', { error, responses_already_sent: stack.httpClient.request.mock.calls.length });
    expect(actual['X-03']).toEqual({ error: 'voucher_not_justified', responses_already_sent: 1 });
  });
});
