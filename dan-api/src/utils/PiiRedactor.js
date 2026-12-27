'use strict';

const PiiToken = require('@shared/enums/pii-token.enum');

const SECRET_PATTERNS = Object.freeze([
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  /\bsk-ant-[A-Za-z0-9_-]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  /\bghp_[A-Za-z0-9]{20,}\b/g,
  /\bgho_[A-Za-z0-9]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
  /\b[MN][A-Za-z\d]{23,28}\.[A-Za-z\d_-]{6}\.[A-Za-z\d_-]{27,}\b/g,
  /(?:password|passwd|mat\s*khau|mật\s*khẩu|api[_ -]?key|secret|access[_ -]?token)\s*[:=]\s*['"]?([^\s'",;]{4,})['"]?/gi,
]);

const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_PATTERN = /(?:\+?84|0)(?:3|5|7|8|9)\d(?:[\s.-]?\d){7}\b/g;
const ID_CARD_PATTERN = /(?:cccd|cmnd|căn\s*cước|id\s*card)\s*[:#-]?\s*\d{9,12}\b/gi;
const BANK_PATTERN = /(?:stk|số\s*tài\s*khoản|bank\s*account|iban)\s*[:#-]?\s*[A-Z0-9]{8,22}\b/gi;
const CONTRACT_CODE_PATTERN = /\b(?:HD|HĐ|CTR|CONTRACT)[-_]?\d{3,10}\b/gi;

const FIELD_TOKEN_MAP = Object.freeze({
  customer: PiiToken.NAME,
  customer_name: PiiToken.NAME,
  employee: PiiToken.NAME,
  employee_name: PiiToken.NAME,
  full_name: PiiToken.NAME,
  buyer_name: PiiToken.NAME,
  recipient_name: PiiToken.NAME,
  contact_name: PiiToken.NAME,
  email: PiiToken.EMAIL,
  customer_email: PiiToken.EMAIL,
  employee_email: PiiToken.EMAIL,
  phone: PiiToken.PHONE,
  mobile: PiiToken.PHONE,
  customer_phone: PiiToken.PHONE,
  employee_phone: PiiToken.PHONE,
  address: PiiToken.ADDRESS,
  shipping_address: PiiToken.ADDRESS,
  billing_address: PiiToken.ADDRESS,
  net_salary: PiiToken.SALARY,
  gross_salary: PiiToken.SALARY,
  base_salary: PiiToken.SALARY,
  salary: PiiToken.SALARY,
  bonus: PiiToken.SALARY,
  allowance: PiiToken.SALARY,
  total_net_salary: PiiToken.SALARY,
  contract_code: PiiToken.CONTRACT,
  contract_number: PiiToken.CONTRACT,
  contract_details: PiiToken.CONTRACT,
  tax_code: PiiToken.ID_CARD,
  id_card: PiiToken.ID_CARD,
  cccd: PiiToken.ID_CARD,
  cmnd: PiiToken.ID_CARD,
  bank_account: PiiToken.BANK_ACCOUNT,
  bank_account_number: PiiToken.BANK_ACCOUNT,
  password: PiiToken.SECRET,
  password_hash: PiiToken.SECRET,
  token: PiiToken.SECRET,
  access_token: PiiToken.SECRET,
  api_key: PiiToken.SECRET,
  secret: PiiToken.SECRET,
  private_key: PiiToken.SECRET,
});

/**
 * Redacts PII (names, phones, emails, addresses, salaries, contracts, bank accounts, IDs)
 * and credentials/secrets before payloads are sent to external LLMs or persisted to memory.
 */
class PiiRedactor {
  /**
   * Checks whether text contains secret/credential material.
   * @param {string} text
   * @returns {boolean}
   */
  static containsSecret(text) {
    if (typeof text !== 'string' || !text) return false;
    return SECRET_PATTERNS.some((pattern) => {
      pattern.lastIndex = 0;
      return pattern.test(text);
    });
  }

  /**
   * Redacts secrets and PII patterns from plain text.
   * @param {string} text
   * @returns {string}
   */
  static redactText(text) {
    if (typeof text !== 'string' || !text) return text;
    let output = text;

    for (const pattern of SECRET_PATTERNS) {
      pattern.lastIndex = 0;
      output = output.replace(pattern, PiiToken.SECRET);
    }

    output = output.replace(EMAIL_PATTERN, PiiToken.EMAIL);
    output = output.replace(PHONE_PATTERN, PiiToken.PHONE);
    output = output.replace(ID_CARD_PATTERN, PiiToken.ID_CARD);
    output = output.replace(BANK_PATTERN, PiiToken.BANK_ACCOUNT);
    output = output.replace(CONTRACT_CODE_PATTERN, PiiToken.CONTRACT);

    return output;
  }

  /**
   * Deeply clones and redacts sensitive fields and string values from any payload.
   * @param {any} value
   * @param {WeakSet} [seen]
   * @returns {any}
   */
  static redactObject(value, seen = new WeakSet()) {
    if (value === null || value === undefined) return value;
    if (typeof value === 'string') return PiiRedactor.redactText(value);
    if (typeof value !== 'object') return value;

    if (seen.has(value)) return '[CIRCULAR]';
    seen.add(value);

    if (Array.isArray(value)) {
      return value.map((item) => PiiRedactor.redactObject(item, seen));
    }

    const result = {};
    for (const [key, val] of Object.entries(value)) {
      const normalizedKey = String(key).toLowerCase();
      if (Object.prototype.hasOwnProperty.call(FIELD_TOKEN_MAP, normalizedKey)) {
        result[key] = FIELD_TOKEN_MAP[normalizedKey];
      } else {
        result[key] = PiiRedactor.redactObject(val, seen);
      }
    }
    return result;
  }
}

module.exports = PiiRedactor;
