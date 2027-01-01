/**
 * @fileoverview operations.service - Provides operations functionality.
 */
'use strict';

const ORDER_TRANSITIONS = Object.freeze({
  pending: Object.freeze(['new', 'processing', 'cancelled']),
  new: Object.freeze(['processing', 'cancelled']),
  processing: Object.freeze(['delivering', 'cancelled']),
  delivering: Object.freeze(['completed', 'cancelled']),
  completed: Object.freeze(['refunded']),
  cancelled: Object.freeze([]),
  refunded: Object.freeze([]),
});

const DEFAULT_SLA_MINUTES = Object.freeze({
  pending: 5,
  new: 10,
  processing: 30,
  delivering: 60,
});

/**
 * OperationsService
 * Manages operations logic.
 */
class OperationsService {
  /**
   * constructor - Executes constructor.
   * @param {*} slaMinutes - Input parameter.
   * @returns {*} Result of operation.
   */
  constructor({ slaMinutes = DEFAULT_SLA_MINUTES } = {}) {
    this.slaMinutes = slaMinutes;
  }

  /**
   * analyzeSla - Executes analyze sla.
   * @param {*} order - Input parameter.
   * @param {*} now - Input parameter.
   * @returns {*} Result of operation.
   */
  analyzeSla(order, now) {
    const thresholdMinutes = this.slaMinutes[order.status];
    if (!thresholdMinutes) {
      return Object.freeze({
        overdue: null,
        elapsed_minutes: null,
        threshold_minutes: null,
        warning: 'No SLA threshold for order status',
      });
    }

    const statusDate = order.status_updated_at;
    if (!statusDate) {
      return Object.freeze({
        overdue: null,
        elapsed_minutes: null,
        threshold_minutes: thresholdMinutes,
        warning: 'Missing status timestamp for SLA calculation',
      });
    }

    const stateStartedAt = new Date(statusDate);
    if (Number.isNaN(stateStartedAt.getTime())) {
      return Object.freeze({
        overdue: null,
        elapsed_minutes: null,
        threshold_minutes: thresholdMinutes,
        warning: `Invalid date format: ${statusDate}`,
      });
    }

    if (stateStartedAt.getTime() > now.getTime()) {
      return Object.freeze({
        overdue: null,
        elapsed_minutes: null,
        threshold_minutes: thresholdMinutes,
        warning: 'Status timestamp is in the future',
      });
    }

    const elapsedMs = now.getTime() - stateStartedAt.getTime();
    const elapsedMinutes = Math.floor(elapsedMs / 60000);
    return Object.freeze({
      overdue: elapsedMs > thresholdMinutes * 60000,
      elapsed_minutes: elapsedMinutes,
      threshold_minutes: thresholdMinutes,
    });
  }

  /**
   * assertTransition - Executes assert transition.
   * @param {*} from - Input parameter.
   * @param {*} to - Input parameter.
   * @returns {*} Result of operation.
   */
  assertTransition(from, to) {
    if (ORDER_TRANSITIONS[from]?.includes(to) !== true) {
      const error = new Error(`Order status transition is not allowed: ${from} -> ${to}`);
      error.code = 'order_status_transition_invalid';
      throw error;
    }
  }
}

module.exports = OperationsService;
module.exports.ORDER_TRANSITIONS = ORDER_TRANSITIONS;
module.exports.DEFAULT_SLA_MINUTES = DEFAULT_SLA_MINUTES;
