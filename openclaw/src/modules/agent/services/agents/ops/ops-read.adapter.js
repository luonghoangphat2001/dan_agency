'use strict';

const { EcommerceActionCatalog, ECOMMERCE_ACTIONS } = require('@schemas/workflow/action.catalog');
const ActionValidatorService = require('@modules/workflow/services/action/action-validator.service');
const SsotReadAdapter = require('@modules/platform/notification/adapter/ssot-read.adapter');

function createOpsReadAdapter(client) {
  const catalog = new EcommerceActionCatalog(ECOMMERCE_ACTIONS.map((action) => (
    action.name === 'order.read' ? { ...action, availability: 'implemented' } : action
  )));
  return new SsotReadAdapter({ client, validator: new ActionValidatorService({ catalog }) });
}

module.exports = createOpsReadAdapter;
