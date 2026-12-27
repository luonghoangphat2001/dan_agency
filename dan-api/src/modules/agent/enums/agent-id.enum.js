'use strict';

/**
 * Canonical identifiers for the 5 Dan AI enterprise domain agents.
 * @readonly
 * @enum {string}
 */
const AgentId = Object.freeze({
  RND: 'dan_rnd',
  LOGISTICS: 'dan_logistics',
  CFO: 'dan_cfo',
  OPS: 'dan_ops',
  CSKH: 'dan_cskh',
});

module.exports = AgentId;
