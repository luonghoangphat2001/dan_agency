'use strict';
/**
 * Runs the five real agents against a running Laravel backend (LIVE_SSOT_URL). Skipped when the variable is not set.
 * LIVE_AGENT_TOKEN is the token of the local environment.
 */
const RndAgent = require('@modules/agent/services/agents/rnd.agent');
const LogisticsAgent = require('@modules/agent/services/agents/logistics.agent');
const CfoAgent = require('@modules/agent/services/agents/cfo.agent');
const OpsAgent = require('@modules/agent/services/agents/ops.agent');
const CskhAgent = require('@modules/agent/services/agents/cskh.agent');
const SsotReadAdapter = require('@modules/platform/notification/adapter/ssot-read.adapter');
const SsotClient = require('@modules/platform/notification/adapter/ssot.client');

const url = process.env.LIVE_SSOT_URL;
const read = (code) => new SsotReadAdapter({
  allowPlanned: true,
  client: new SsotClient({ config: { baseUrl: url, agentCode: code, agentToken: process.env.LIVE_AGENT_TOKEN } }),
});
const outcome = async (fn) => {
  try { return { ok: await fn() }; } catch (e) { return { error: e.code || e.details?.code || e.message, status: e.statusCode }; }
};

(url ? describe : describe.skip)('Agents with the real backend', () => {
  const out = {};
  afterAll(() => process.stdout.write(`LIVE ${JSON.stringify(out, null, 1)}\n`));
  test('direct reads', async () => {
    out.product_list = await outcome(async () => { const r = await read('agent-rnd-01').listProducts({}); return { isArray: Array.isArray(r.data), keys: Object.keys(r.data) }; });
    out.order_list = await outcome(async () => { const r = await read('agent-ops-01').listOrders({}); return { isArray: Array.isArray(r.data), keys: Object.keys(r.data) }; });
    out.order_list_cfo = await outcome(async () => (await read('agent-cfo-01').listOrders({})).data);
  });
  test('five agents', async () => {
    const w = 'wf-live';
    out.dan_rnd = await outcome(() => new RndAgent({ readAdapter: read('agent-rnd-01') }).execute({ workflowId: w }));
    out.dan_logistics = await outcome(() => new LogisticsAgent({ readAdapter: read('agent-logistics-01') }).execute({ workflowId: w, productIds: ['31'] }));
    out.dan_cfo = await outcome(() => new CfoAgent({ readAdapter: read('agent-cfo-01') }).reconcile({ workflowId: w, period: 'month' }));
    out.dan_ops = await outcome(() => new OpsAgent({ readAdapter: read('agent-ops-01') }).execute({ workflowId: w, orderId: '1' }));
    out.dan_cskh = await outcome(() => new CskhAgent({ readAdapter: read('agent-cskh-01') }).execute({ workflowId: w, feedbackId: '1', customerId: '1' }));
  });
});
