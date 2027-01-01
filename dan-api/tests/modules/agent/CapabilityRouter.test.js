'use strict';

const CapabilityRouter = require('@modules/agent/routing/CapabilityRouter');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

describe('CapabilityRouter', () => {
  describe('deterministic intent routing', () => {
    const mockProvider = {
      chat: jest.fn(),
    };
    const router = new CapabilityRouter();

    beforeEach(() => {
      mockProvider.chat.mockReset();
    });

    it('routes company_operations queries to company_erp capability (not agent_control)', async () => {
      const queries = [
        'check sự cố vận hành',
        'kiểm tra sự cố',
        'check incident damaged_goods',
        'check late_delivery issue',
        'check damaged goods',
      ];

      for (const prompt of queries) {
        const tools = await router.resolveAllowedTools(mockProvider, [
          { role: 'user', content: prompt },
        ], null, 'dan_ops');
        expect(tools).toBeDefined();
        expect(tools).toContain(AiToolName.COMPANY_OPERATIONS);
      }
    });

    it('routes explicit incident checks to company operations', async () => {
      const tools = await router.resolveAllowedTools(mockProvider, [
        { role: 'user', content: 'check incident damage' },
      ], null, 'dan_ops');
      expect(tools).toBeDefined();
      expect(tools).toContain(AiToolName.COMPANY_OPERATIONS);
    });

    it.each([
      'search the web for a delivery incident in New York',
      'search the web and check the incident in New York',
      'search for and check the incident on the web',
      'search web operation market analysis',
      'incident in New York',
    ])('uses the AI router for public or ambiguous requests: %s', async (prompt) => {
      mockProvider.chat.mockResolvedValueOnce({ text: '{"capability": "web_search"}' });
      const tools = await router.resolveAllowedTools(mockProvider, [{ role: 'user', content: prompt }], null, 'dan_ops');
      expect(tools).toContain(AiToolName.WEB_SEARCH);
      expect(tools).not.toContain(AiToolName.COMPANY_OPERATIONS);
      expect(mockProvider.chat).toHaveBeenCalledTimes(1);
    });

    it('prioritizes agent control and reminders over incident keywords', async () => {
      const control = await router.resolveAllowedTools(mockProvider, [
        { role: 'user', content: 'pause agent workflow incident' },
      ], null, 'dan_ops');
      expect(control).toContain(AiToolName.AGENT_STATUS);
      expect(control).not.toContain(AiToolName.COMPANY_OPERATIONS);

      const schedule = await router.resolveAllowedTools(mockProvider, [
        { role: 'user', content: 'nhắc tôi kiểm tra sự cố lúc 9 giờ' },
      ], null, 'dan_ops');
      expect(schedule).toContain(AiToolName.SCHEDULE_MANAGE);
      expect(schedule).not.toContain(AiToolName.COMPANY_OPERATIONS);
      expect(mockProvider.chat).not.toHaveBeenCalled();
    });

    it('does not apply incident priority or expose the ops tool to other agents', async () => {
      mockProvider.chat.mockResolvedValueOnce({ text: '{"capability": "web_search"}' });
      const tools = await router.resolveAllowedTools(
        mockProvider, [{ role: 'user', content: 'check incident damaged_goods' }], null, 'dan_cskh',
      );
      expect(mockProvider.chat).toHaveBeenCalledTimes(1);
      expect(tools).toContain(AiToolName.WEB_SEARCH);
      expect(tools).not.toContain(AiToolName.OPS_ORDER_ANALYZE);
    });

    it('adds the order analysis tool only to the ops channel for ERP queries', async () => {
      mockProvider.chat.mockResolvedValue({ text: '{"capability": "company_erp"}' });
      const prompt = [{ role: 'user', content: 'Kiểm tra SLA đơn ID 1' }];
      const forced = [AiToolName.COMPANY_ORDERS, AiToolName.OPS_ORDER_ANALYZE];
      expect(await router.resolveAllowedTools(mockProvider, prompt, forced, 'dan_ops'))
        .toContain(AiToolName.OPS_ORDER_ANALYZE);
      expect(await router.resolveAllowedTools(mockProvider, prompt, forced, 'dan_cskh'))
        .not.toContain(AiToolName.OPS_ORDER_ANALYZE);
    });

    it('handles ambiguous queries via AI router when no deterministic pattern matches', async () => {
      mockProvider.chat.mockResolvedValueOnce({ text: '{"capability": "agent_control"}' });

      const tools = await router.resolveAllowedTools(mockProvider, [
        { role: 'user', content: 'show me the current situation' },
      ]);
      expect(tools).toBeDefined();
      expect(tools).toContain(AiToolName.AGENT_STATUS);
      expect(mockProvider.chat).toHaveBeenCalledTimes(1);
    });
  });
});
