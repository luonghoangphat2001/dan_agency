/**
 * @fileoverview logistics-reorder.validation - Validates a reorder request.
 */
'use strict';

const AppError = require('@utils/errors/app.error');

const MAX_PRODUCTS = 50;

function invalid(message) {
  return new AppError(message, 400, { code: 'reorder_request_invalid' });
}

function text(value, field, maxLength) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed || trimmed.length > maxLength) {
    throw invalid(`${field} is required and must not exceed ${maxLength} characters`);
  }
  return trimmed;
}

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * validateLogisticsReorder - Checks and normalises the request body.
 * Product ids are sorted and de-duplicated, so the same request always gives the same idempotency key.
 * @param {object} payload
 * @returns {{ requestId: string, productIds: string[], supplierName: string, expectedDeliveryDate: string }}
 */
function validateLogisticsReorder(payload = {}) {
  const ids = Array.isArray(payload.productIds) ? payload.productIds.map((id) => String(id).trim()) : [];
  if (ids.length === 0 || ids.some((id) => !/^[1-9]\d{0,18}$/.test(id))) {
    throw invalid('productIds must be a list of product ids');
  }
  const productIds = [...new Set(ids)].sort((a, b) => a.length - b.length || a.localeCompare(b));
  if (productIds.length > MAX_PRODUCTS) {
    throw invalid(`productIds must not contain more than ${MAX_PRODUCTS} products`);
  }

  const expectedDeliveryDate = String(payload.expectedDeliveryDate ?? '').trim();
  if (!isCalendarDate(expectedDeliveryDate)) {
    throw invalid('expectedDeliveryDate must be a date in YYYY-MM-DD format');
  }

  return {
    requestId: text(payload.requestId, 'requestId', 128),
    productIds,
    supplierName: text(payload.supplierName, 'supplierName', 255),
    expectedDeliveryDate,
  };
}

function middleware(req, _res, next) {
  try {
    req.body = validateLogisticsReorder(req.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = middleware;
module.exports.validateLogisticsReorder = validateLogisticsReorder;
