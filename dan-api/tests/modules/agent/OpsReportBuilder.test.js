/**
 * Tests for OpsReportBuilder
 */
const OpsReportBuilder = require('../../../src/modules/agent/agents/ops/reporting/OpsReportBuilder');

describe('OpsReportBuilder', () => {
  let builder;

  beforeEach(() => {
    builder = new OpsReportBuilder();
  });

  describe('buildLines', () => {
    it('should show "không lấy được dữ liệu" when getCompanyResource throws error', async () => {
      const mockOpenClaw = {
        getCompanyResource: jest.fn().mockRejectedValue(new Error('API Error')),
      };

      const safeFetch = jest.fn(async (fn) => {
        try {
          return await fn();
        } catch (e) {
          return { _error: e.message };
        }
      });

      const lines = await builder.buildLines(mockOpenClaw, safeFetch);

      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain('không lấy được dữ liệu');
      expect(lines[1]).toContain('không lấy được dữ liệu');
    });

    it('should display 0 values when data is empty object', async () => {
      const mockOpenClaw = {
        getCompanyResource: jest.fn().mockResolvedValue({ data: { summary: {} } }),
      };

      const safeFetch = jest.fn(async (fn) => {
        try {
          return await fn();
        } catch (e) {
          return { _error: e.message };
        }
      });

      const lines = await builder.buildLines(mockOpenClaw, safeFetch);

      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain('**0**');
      expect(lines[1]).toContain('**0**');
      expect(lines[0]).not.toContain('không lấy được dữ liệu');
      expect(lines[1]).not.toContain('không lấy được dữ liệu');
    });

    it('should display correct data when safeFetch returns valid summary', async () => {
      const mockOpenClaw = {
        getCompanyResource: jest.fn((type) => {
          if (type === 'orders') {
            return Promise.resolve({
              data: {
                summary: {
                  total_orders: 42,
                  total_revenue: 1000000,
                  currency: 'VND',
                },
              },
            });
          } else {
            return Promise.resolve({
              data: {
                summary: {
                  total_incidents: 5,
                  open_incidents: 2,
                },
              },
            });
          }
        }),
      };

      const safeFetch = jest.fn(async (fn) => {
        try {
          return await fn();
        } catch (e) {
          return { _error: e.message };
        }
      });

      const lines = await builder.buildLines(mockOpenClaw, safeFetch);

      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain('**42**');
      expect(lines[0]).toContain('1.000.000');
      expect(lines[1]).toContain('**5**');
      expect(lines[1]).toContain('**2**');
    });

    it('should return empty array when openClaw is null', async () => {
      const safeFetch = jest.fn();
      const lines = await builder.buildLines(null, safeFetch);

      expect(lines).toEqual([]);
      expect(safeFetch).not.toHaveBeenCalled();
    });
  });
});
