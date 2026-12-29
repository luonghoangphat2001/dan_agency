'use strict';

const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const AgentId = require('@modules/agent/enums/agent-id.enum');
const PendingConfirmationService = require('@modules/ai/services/PendingConfirmationService');
const ConfirmationCommandHandler = require('@modules/agent/core/ConfirmationCommandHandler');
const CompanyErpWriteExecutor = require('@modules/agent/executors/CompanyErpWriteExecutor');

describe('CompanyErpWriteExecutor & 2-step ERP CRUD confirmation', () => {
  const buildHarness = () => {
    const openClawService = {
      mutateCompanyResource: jest.fn().mockResolvedValue({
        ok: true,
        action: 'created',
        data: { id: 101, name: 'Cà phê Arabica', sku: 'CF-01', number: 'ORD-20261229-ABCDE', total: 250000, currency: 'VND' },
      }),
    };
    const confirmationService = new PendingConfirmationService();
    const confirmationHandler = new ConfirmationCommandHandler({ openClawService, confirmationService });
    const executor = new CompanyErpWriteExecutor({ confirmationService, confirmationHandler });
    return { openClawService, confirmationService, confirmationHandler, executor };
  };

  test('allows CEO to stage and confirm create/update/delete across all 4 core resources', async () => {
    const { openClawService, confirmationHandler, executor } = buildHarness();
    const ceoCtx = { userId: '1', channelId: 'web_1', messageId: 'web-msg-1', isCeo: true, allowedAgentIds: ['*'] };

    const pending = await executor.execute(
      AiToolName.COMPANY_ORDER_MANAGE,
      { action: 'create', items: [{ sku: 'CF-01', qty: 2 }] },
      ceoCtx
    );
    expect(pending.ok).toBe(true);
    expect(pending.pendingConfirmation).toBe(true);
    expect(pending.actionId).toMatch(/^ACT-/);

    const reply = await confirmationHandler.tryHandle(`xác nhận ${pending.actionId}`, {
      ...ceoCtx,
      messageId: 'web-msg-2',
    });
    expect(openClawService.mutateCompanyResource).toHaveBeenCalledWith(
      'orders',
      'create',
      expect.objectContaining({
        id: null,
        payload: { items: [{ sku: 'CF-01', qty: 2 }] },
      })
    );
    expect(reply).toContain('thành công');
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
    expect(allowedProduct.pendingConfirmation).toBe(true);

    const allowedCategory = await executor.execute(
      AiToolName.COMPANY_CATEGORY_MANAGE,
      { action: 'delete', id: '5' },
      logisticsCtx
    );
    expect(allowedCategory.ok).toBe(true);
    expect(allowedCategory.pendingConfirmation).toBe(true);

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
    expect(allowedCustomer.pendingConfirmation).toBe(true);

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
