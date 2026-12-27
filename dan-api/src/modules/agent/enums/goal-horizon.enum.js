'use strict';

/**
 * Valid OpenClaw goal horizon values and alias normalization map.
 * @readonly
 */
const GoalHorizon = Object.freeze({
  WEEK: 'week',
  MONTH: 'month',
  QUARTER: 'quarter',
  YEAR: 'year',
  ALIAS_MAP: Object.freeze({
    daily: 'week',
    weekly: 'week',
    week: 'week',
    monthly: 'month',
    month: 'month',
    quarterly: 'quarter',
    quarter: 'quarter',
    yearly: 'year',
    year: 'year',
  }),
});

module.exports = GoalHorizon;
