/**
 * @fileoverview telemetry-builder - Provides telemetry-builder functionality.
 */
'use strict';

const mysqlPoolFactory = require('@database/mysql-pool');
const IntelligenceObservabilityRepository = require('@modules/agent/repositories/IntelligenceObservabilityRepository');
const TelemetryService = require('@modules/reporting/services/dashboard/telemetry.service');

function buildIntelligenceTelemetry({
  pool = mysqlPoolFactory.create(),
  telemetryRepository = new IntelligenceObservabilityRepository(pool),
} = {}) {
  return new TelemetryService({
    telemetryRepository,
  });
}

module.exports = {
  buildIntelligenceTelemetry,
};
