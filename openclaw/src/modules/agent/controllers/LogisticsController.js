/**
 * @fileoverview LogisticsController - HTTP entry point of the dan_logistics agent.
 */
'use strict';

const BaseController = require('@shared/interfaces/Controller');
const AppError = require('@utils/errors/app.error');

/**
 * LogisticsController
 * Runs the logistics agent on request.
 */
class LogisticsController extends BaseController {
  /**
   * @param {import('../services/agents/logistics/logistics-reorder.service')|null} reorderService
   *   null when the ecommerce backend is not configured.
   */
  constructor(reorderService) {
    super();
    this.reorderService = reorderService;
  }

  /**
   * reorder - Drafts a purchase order for the products that are below their security stock.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @returns {Promise<import('express').Response>}
   */
  async reorder(req, res) {
    if (!this.reorderService) {
      throw new AppError('The ecommerce backend is not configured', 503, { code: 'ssot_not_configured' });
    }
    return this.ok(res, await this.reorderService.reorder(req.body));
  }
}

module.exports = LogisticsController;
