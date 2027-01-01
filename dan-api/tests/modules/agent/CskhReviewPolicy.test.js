'use strict';

const ReviewPolicy = require('@modules/agent/agents/cskh/services/ReviewPolicy');
const {
  CskhReviewSentiment,
  CskhLookupStatus,
  CskhReviewPolicyConfig,
} = require('@modules/agent/agents/cskh/enums/cskh-review-policy.enum');
const CompanyErpExecutor = require('@modules/agent/executors/CompanyErpExecutor');
const CapabilityRouter = require('@modules/agent/routing/CapabilityRouter');
const AgentLoop = require('@modules/agent/core/AgentLoop');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');

const TOOL = AiToolName.COMPANY_OPERATIONS;
const cskhContext = { authorizedOperator: true, allowedAgentIds: ['dan_cskh'] };

const fixture = {
  data: {
    summary: { total_reviews: 2, avg_rating: 3, negative_reviews: 1 },
    reviews: [
      { id: 11, rating: 2, sentiment: 'neutral', customer_name: 'Private Name', content: 'Call 12345', email: 'person@example.com' },
      { id: 12, rating: 4, sentiment: 'negative', customer_name: 'Other Name', content: 'Private complaint' },
    ],
  },
};

describe('CSKH ReviewPolicy, PII Protection & Scoped ERP Routing', () => {
  test.each([
    ['đần CEO, thống kê đánh giá khách hàng gồm tổng số, điểm trung bình, số tiêu cực.', {}],
    ['Thống kê đánh giá khách hàng: tổng số, điểm trung bình và số đánh giá tiêu cực', { sentiment: 'negative' }],
    ['bao cao danh gia khach hang: tong so review, diem TB, so tieu cuc', { sentiment: 'negative' }],
    ['Report all customer reviews including negative count', { sentiment: 'negative' }],
    ['Báo cáo toàn bộ đánh giá khách hàng, mọi sentiment, không lọc', { sentiment: 'positive' }],
  ])('keeps aggregate metrics unfiltered for %s', async (latestPrompt, args) => {
    const getCompanyResource = jest.fn().mockResolvedValue(fixture);
    const executor = new CompanyErpExecutor({ getCompanyResource });
    const result = await executor.execute(TOOL, args, { ...cskhContext, latestPrompt });
    expect(getCompanyResource).toHaveBeenCalledWith('operations', { section: 'reviews' });
    expect(result.reviews.map(review => review.id)).toEqual(['11', '12']);
    expect(result.summary).toEqual(fixture.data.summary);
  });

  test.each([
    'Thống kê tổng số và điểm trung bình của các đánh giá tiêu cực',
    'Liệt kê toàn bộ đánh giá tiêu cực',
    'Thống kê tổng số đánh giá tiêu cực',
    'Xem đánh giá khách hàng tiêu cực',
  ])('preserves a negative-only request for %s', async latestPrompt => {
    const getCompanyResource = jest.fn().mockResolvedValue(fixture);
    const executor = new CompanyErpExecutor({ getCompanyResource });
    const result = await executor.execute(TOOL, {}, { ...cskhContext, latestPrompt });
    expect(getCompanyResource).toHaveBeenCalledWith('operations', { section: 'reviews', sentiment: 'negative' });
    expect(result.reviews.map(review => review.id)).toEqual(['12']);
  });

  test('exposes frozen CSKH review policy enums', () => {
    expect(Object.isFrozen(CskhReviewSentiment)).toBe(true);
    expect(Object.isFrozen(CskhLookupStatus)).toBe(true);
    expect(Object.isFrozen(CskhReviewPolicyConfig)).toBe(true);
  });

  test('evaluates the five CSKH policy combinations exactly and rejects invalid rating', () => {
    const combinations = [
      [5, 'positive', false],
      [2, 'neutral', true],
      [4, 'negative', true],
      [3, 'neutral', false],
      [2, 'positive', true],
    ];
    for (const [rating, sentiment, severe] of combinations) {
      expect(ReviewPolicy.evaluate(rating, sentiment)).toEqual({
        severe,
        voucher_amount: severe ? 50000 : null,
      });
    }
    expect(ReviewPolicy.evaluate(0, 'negative')).toBeNull();
    expect(ReviewPolicy.evaluate(6, 'positive')).toBeNull();
    expect(ReviewPolicy.evaluate(3, 'unknown')).toBeNull();
  });

  test('answers explicit simulation with five cases and no tools', () => {
    const reply = ReviewPolicy.policyReply(
      'Mô phỏng chính sách voucher: A rating=5 sentiment=positive; B rating=2 sentiment=neutral; C rating=4 sentiment=negative; D rating=3 sentiment=neutral; E rating=2 sentiment=positive.'
    );
    expect(reply.split('\n')).toHaveLength(6);
    expect((reply.match(/Nghiêm trọng/g) || [])).toHaveLength(3);
    expect(ReviewPolicy.policyReply('Danh sách đánh giá khách hàng')).toBeNull();
  });

  test('removes raw customer information before the result reaches the caller or LLM', async () => {
    const executor = new CompanyErpExecutor({ getCompanyResource: async () => fixture });
    const result = await executor.execute(TOOL, { section: 'reviews' }, cskhContext);
    const serialized = JSON.stringify(result);
    const formatted = executor.format(TOOL, fixture);

    for (const privateValue of ['Private Name', 'Call 12345', 'Other Name', 'person@example.com', 'Private complaint']) {
      expect(serialized).not.toContain(privateValue);
      expect(formatted).not.toContain(privateValue);
    }
    expect(result.reviews.map((review) => review.id)).toEqual(['11', '12']);
    expect(result.reviews[1].severe).toBe(true);
  });

  test('exact ID is taken from the request rather than conflicting model arguments', async () => {
    const executor = new CompanyErpExecutor({
      getCompanyResource: async (_resource, query) => {
        expect(query).toEqual({ section: 'reviews' });
        return fixture;
      },
    });
    const result = await executor.execute(
      TOOL,
      { feedbackId: '11', sentiment: 'positive' },
      { ...cskhContext, latestPrompt: 'Tra cứu feedback ID 12' }
    );
    expect(result.lookup).toBe(CskhLookupStatus.FOUND);
    expect(result.reviews.map((review) => review.id)).toEqual(['12']);
    expect(executor.format(TOOL, result)).toMatch(/12/);
  });

  test('distinguishes absent ID from incomplete result', async () => {
    const executor = new CompanyErpExecutor({ getCompanyResource: async () => fixture });
    const missing = await executor.execute(TOOL, { feedbackId: '999999999' }, cskhContext);
    expect(missing.lookup).toBe(CskhLookupStatus.NOT_FOUND);
    expect(executor.format(TOOL, missing)).toMatch(/customer_feedback_not_found/);

    const incomplete = ReviewPolicy.sanitizeOperations(
      { data: { ...fixture.data, summary: { total_reviews: 3 } } },
      { feedbackId: '999999999' }
    );
    expect(incomplete.lookup).toBe(CskhLookupStatus.INCOMPLETE);
  });

  test('filters negative reviews (accented and unaccented) and restricts ERP resource reads to department scope', async () => {
    const executor = new CompanyErpExecutor({
      getCompanyResource: async (resource) => {
        expect(resource).toBe('operations');
        return fixture;
      },
    });
    const negative = await executor.execute(TOOL, {}, { ...cskhContext, latestPrompt: 'Liệt kê đánh giá tiêu cực' });
    expect(negative.reviews.map((review) => review.id)).toEqual(['12']);

    const unaccentedNegative = await executor.execute(TOOL, {}, { ...cskhContext, latestPrompt: 'dan xem review xau ben CSKH' });
    expect(unaccentedNegative.reviews.map((review) => review.id)).toEqual(['12']);

    const denied = await executor.execute('company_finance', {}, cskhContext);
    expect(JSON.parse(denied).code).toBe('permission_denied');
    expect(await executor.execute(TOOL, {}, { isCeo: true })).toBeTruthy();
  });

  test('deterministically routes review reads to operations, respects channel tools, and never hijacks control/schedule intents', async () => {
    const router = new CapabilityRouter();
    const provider = { chat: async () => { throw new Error('Provider must not be called'); } };

    expect(await router.resolveAllowedTools(provider, [{ role: 'user', content: 'Tra cứu feedback ID 12' }])).toEqual([TOOL]);
    expect(await router.resolveAllowedTools(provider, [{ role: 'user', content: 'đần kiểm tra đánh giá khách hàng tiêu cực gần đây' }])).toEqual([TOOL]);
    expect(await router.resolveAllowedTools(provider, [{ role: 'user', content: 'Tra cứu feedback ID 12' }], ['company_finance'])).toEqual([]);

    const scheduleTools = await router.resolveAllowedTools(
      provider,
      [{ role: 'user', content: 'đặt lịch nhắc kiểm tra feedback #12 lúc 09:00 ngày 2030-10-15' }],
      [TOOL, 'schedule_manage']
    );
    expect(scheduleTools).toEqual(['schedule_manage']);
  });

  test('AgentLoop resolves exact feedback lookup and policy simulation deterministically without calling LLM', async () => {
    const provider = {
      chat: jest.fn(),
      chatWithTools: jest.fn(),
    };
    const openClaw = {
      getCompanyResource: jest.fn().mockResolvedValue(fixture),
    };
    const loop = new AgentLoop(provider, openClaw);

    const simRes = await loop.run(
      [{ role: 'user', content: 'Giả lập chính sách voucher không gọi DB: rating=2 sentiment=neutral' }],
      'sys',
      cskhContext
    );
    expect(simRes.text).toContain('50.000 VND');
    expect(openClaw.getCompanyResource).not.toHaveBeenCalled();
    expect(provider.chatWithTools).not.toHaveBeenCalled();

    const lookupRes = await loop.run(
      [{ role: 'user', content: 'Tra cứu feedback #12' }],
      'sys',
      cskhContext
    );
    expect(lookupRes.text).toContain('#12');
    expect(lookupRes.text).not.toContain('Other Name');
    expect(lookupRes.text).not.toContain('Private complaint');
    expect(openClaw.getCompanyResource).toHaveBeenCalledTimes(1);
    expect(provider.chatWithTools).not.toHaveBeenCalled();
  });
});
