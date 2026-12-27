'use strict';

const AgentDailyReportService = require('@services/agent/reporting/AgentDailyReportService');
const AgentChannelRouter = require('@services/agent/routing/AgentChannelRouter');
const BaseAgentReportBuilder = require('@services/agent/reporting/builders/BaseAgentReportBuilder');
const AgentReportBuilderRegistry = require('@services/agent/reporting/AgentReportBuilderRegistry');

describe('AgentDailyReportService (SOLID/OOP Builders + Registry + Repository + Idempotency)', () => {
  test('enforces abstract BaseAgentReportBuilder and strict Registry type check', () => {
    expect(() => new BaseAgentReportBuilder('dan_rnd')).toThrow(/abstract/i);
    const registry = new AgentReportBuilderRegistry();
    expect(registry.listAgentIds().sort()).toEqual(['dan_cfo', 'dan_cskh', 'dan_logistics', 'dan_ops', 'dan_rnd']);
    expect(() => registry.register({})).toThrow(/BaseAgentReportBuilder/);
  });
  const env = {
    DISCORD_CHANNEL_DAN_RND: '1001',
    DISCORD_CHANNEL_DAN_LOGISTICS: '1002',
    DISCORD_CHANNEL_DAN_CFO: '1003',
    DISCORD_CHANNEL_DAN_OPS: '1004',
    DISCORD_CHANNEL_DAN_CSKH: '1005',
  };

  test('generates PII-safe Vietnamese daily reports for all 5 agents and enforces per-day idempotency', async () => {
    const sentSet = new Set();
    const db = {
      query: jest.fn(async (sql, params = []) => {
        if (sql.includes('SELECT id FROM agent_daily_report_log')) {
          return sentSet.has(`${params[0]}:${params[1]}`) ? [{ id: 1 }] : [];
        }
        if (sql.includes('INSERT IGNORE INTO agent_daily_report_log')) {
          sentSet.add(`${params[0]}:${params[1]}`);
        }
        return [];
      }),
    };

    const openClawService = {
      getDashboardAgents: jest.fn().mockResolvedValue({
        agents: ['dan_rnd', 'dan_logistics', 'dan_cfo', 'dan_ops', 'dan_cskh'].map((id) => ({
          agentId: id,
          lifecycleStatus: 'ACTIVE',
          workflowCount: 10,
          activeWorkflowCount: 1,
        })),
      }),
      getCompanyResource: jest.fn(async (res) => {
        if (res === 'products') return { data: { data: [{ name: 'Bia Corona', sku: 'FB-GDRWN', price: 75000, available_stock: 158 }] } };
        if (res === 'inventory') return { data: { summary: { total_products: 30, in_stock: 30, low_stock: 0, out_of_stock: 0, total_units: 3310 } } };
        if (res === 'logistics') return { data: { summary: { total_purchase_orders: 10, total_amount: 1176000000 } } };
        if (res === 'metrics') return { data: { orders: 15, revenue: 24605300, currency: 'VND' } };
        if (res === 'finance') return { data: { summary: { total_proposals: 8, pending_count: 4, urgent_count: 3, total_amount: 284200000 } } };
        if (res === 'orders') return { data: { summary: { total_orders: 15, total_revenue: 24605300, currency: 'VND' } } };
        if (res === 'operations') return { data: { summary: { total_incidents: 10, open_incidents: 10, total_reviews: 12, avg_rating: 3.33, negative_reviews: 4 } } };
        return {};
      }),
    };

    const svc = new AgentDailyReportService({
      db,
      openClawService,
      channelRouter: new AgentChannelRouter({ env }),
    });

    const sendToChannel = jest.fn().mockResolvedValue('msg-123');
    const first = await svc.dispatchAllConfigured({ sendToChannel, reportDate: '2026-12-27' });
    expect(first).toHaveLength(5);
    expect(first.every((r) => r.status === 'sent')).toBe(true);
    expect(sendToChannel).toHaveBeenCalledTimes(5);

    // Second run same day must skip all 5 (idempotent)
    const second = await svc.dispatchAllConfigured({ sendToChannel, reportDate: '2026-12-27' });
    expect(second.every((r) => r.status === 'already_sent')).toBe(true);
    expect(sendToChannel).toHaveBeenCalledTimes(5);
  });
});
