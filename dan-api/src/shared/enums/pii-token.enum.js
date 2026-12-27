'use strict';

/**
 * Standardized replacement tokens for PII and secret redaction.
 */
const PiiToken = Object.freeze({
  PHONE: '[REDACTED_PHONE]',
  EMAIL: '[REDACTED_EMAIL]',
  SECRET: '[REDACTED_SECRET]',
  BANK_ACCOUNT: '[REDACTED_BANK_ACCOUNT]',
  ID_CARD: '[REDACTED_ID_CARD]',
  NAME: '[REDACTED_NAME]',
  SALARY: '[REDACTED_SALARY]',
  CONTRACT: '[REDACTED_CONTRACT]',
  ADDRESS: '[REDACTED_ADDRESS]',
});

module.exports = PiiToken;
