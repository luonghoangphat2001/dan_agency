'use strict';

const BaseController = require('@shared/interfaces/Controller');
const AppError = require('@utils/errors/app.error');

class OpsController extends BaseController {
  constructor(orderService) {
    super();
    this.orderService = orderService;
  }

  async analyzeOrder(req, res) {
    if (!this.orderService) {
      throw new AppError('The ops ecommerce credentials are not configured', 503, { code: 'ssot_not_configured' });
    }
    if (!/^[1-9]\d{0,18}$/.test(req.params.orderId)) {
      throw new AppError('Invalid order id', 400, { code: 'order_id_invalid' });
    }
    return this.ok(res, await this.orderService.analyze(req.params.orderId));
  }
}

module.exports = OpsController;
