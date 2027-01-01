'use strict';

const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const AgentId = require('@modules/agent/enums/agent-id.enum');
const CompanyErpWriteExecutor = require('@modules/agent/executors/CompanyErpWriteExecutor');

describe('CompanyErpWriteExecutor (direct 1-step ERP CRUD & RBAC)', () => {
  const buildHarness = () => {
    const openClawService = {
      mutateCompanyResource: jest.fn().mockResolvedValue({
        ok: true,
        action: 'created',
        data: { id: 101, name: 'Cà phê Arabica', sku: 'CF-01', number: 'ORD-20270101-ABCDE', total: 250000, currency: 'VND' },
      }),
    };
    const executor = new CompanyErpWriteExecutor({ openClawService });
    return { openClawService, executor };
  };

  test('executes create/update/delete directly in 1 step for CEO without ACT confirmation', async () => {
    const { openClawService, executor } = buildHarness();
    const ceoCtx = { userId: '1', channelId: 'web_1', messageId: 'web-msg-1', isCeo: true, allowedAgentIds: ['*'] };

    const result = await executor.execute(
      AiToolName.COMPANY_ORDER_MANAGE,
      { action: 'create', items: [{ sku: 'CF-01', qty: 2 }] },
      ceoCtx
    );
    expect(result.ok).toBe(true);
    expect(result.pendingConfirmation).toBeUndefined();
    expect(openClawService.mutateCompanyResource).toHaveBeenCalledWith(
      'orders',
      'create',
      expect.objectContaining({
        id: null,
        payload: { items: [{ sku: 'CF-01', qty: 2 }] },
      })
    );
    expect(executor.format(AiToolName.COMPANY_ORDER_MANAGE, result)).toContain('thành công');
    expect(executor.format(AiToolName.COMPANY_ORDER_MANAGE, result)).toContain('https://ecm.playerhub.io.vn/admin/orders/101');
  });

  test('formats English reply with admin link and no raw slug when user writes in English', async () => {
    const openClawService = {
      mutateCompanyResource: jest.fn().mockResolvedValue({
        ok: true,
        action: 'created',
        data: { id: 42, name: 'Organic Tea', slug: 'organic-tea' },
      }),
    };
    const executor = new CompanyErpWriteExecutor({ openClawService });
    const enCtx = { userId: '1', channelId: 'web_1', latestPrompt: 'create category Organic Tea', isCeo: true };

    const res = await executor.execute(AiToolName.COMPANY_CATEGORY_MANAGE, { action: 'create', name: 'Organic Tea' }, enCtx);
    const formatted = executor.format(AiToolName.COMPANY_CATEGORY_MANAGE, res);

    expect(formatted).toContain('Created product category');
    expect(formatted).toContain('https://ecm.playerhub.io.vn/admin/product-categories/42');
    expect(formatted).not.toContain('organic-tea');
  });

  test('enforces department scope: dan_logistics can manage products/categories but not orders/customers', async () => {
    const { executor } = buildHarness();
    const logisticsCtx = {
      userId: '20',
      channelId: 'ch-log',
      isCeo: false,
      authorizedOperator: false,
      allowedAgentIds: [AgentId.LOGISTICS],
    };

    const allowedProduct = await executor.execute(
      AiToolName.COMPANY_PRODUCT_MANAGE,
      { action: 'create', name: 'Trà Ô Long', price: 150000 },
      logisticsCtx
    );
    expect(allowedProduct.ok).toBe(true);

    const allowedCategory = await executor.execute(
      AiToolName.COMPANY_CATEGORY_MANAGE,
      { action: 'delete', id: '5' },
      logisticsCtx
    );
    expect(allowedCategory.ok).toBe(true);

    const deniedOrder = JSON.parse(await executor.execute(
      AiToolName.COMPANY_ORDER_MANAGE,
      { action: 'create', items: [{ sku: 'CF-01', qty: 1 }] },
      logisticsCtx
    ));
    expect(deniedOrder.code).toBe('permission_denied');

    const deniedCustomer = JSON.parse(await executor.execute(
      AiToolName.COMPANY_CUSTOMER_MANAGE,
      { action: 'create', name: 'An', email: 'an@example.com' },
      logisticsCtx
    ));
    expect(deniedCustomer.code).toBe('permission_denied');
  });

  test('enforces department scope: dan_cskh can manage customers/orders but not products/categories', async () => {
    const { executor } = buildHarness();
    const cskhCtx = {
      userId: '21',
      channelId: 'ch-cskh',
      isCeo: false,
      authorizedOperator: false,
      allowedAgentIds: [AgentId.CSKH],
    };

    const allowedCustomer = await executor.execute(
      AiToolName.COMPANY_CUSTOMER_MANAGE,
      { action: 'create', name: 'Minh', email: 'minh@example.com', phone: '0909123456' },
      cskhCtx
    );
    expect(allowedCustomer.ok).toBe(true);

    const deniedProduct = JSON.parse(await executor.execute(
      AiToolName.COMPANY_PRODUCT_MANAGE,
      { action: 'update', id: 'CF-01', price: 99000 },
      cskhCtx
    ));
    expect(deniedProduct.code).toBe('permission_denied');
  });

  test('denies regular user with no CEO role and no allowedAgentIds', async () => {
    const { executor } = buildHarness();
    const guestCtx = { userId: '99', channelId: 'web_99', isCeo: false, allowedAgentIds: [] };

    const denied = JSON.parse(await executor.execute(
      AiToolName.COMPANY_CATEGORY_MANAGE,
      { action: 'create', name: 'Đồ uống' },
      guestCtx
    ));
    expect(denied.code).toBe('permission_denied');
  });
});
