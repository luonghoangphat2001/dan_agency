'use strict';

const PiiRedactor = require('@utils/PiiRedactor');
const MemorySanitizer = require('@utils/MemorySanitizer');
const PiiToken = require('@shared/enums/pii-token.enum');
const InsightRepository = require('@modules/ai/repositories/InsightRepository');

describe('PiiRedactor & MemorySanitizer', () => {
  test('redacts emails, phones, ID cards, bank accounts, contract codes, and secrets in text', () => {
    const input = 'KH email test@example.com, sdt 0912345678, CCCD 079201001234, STK 1903456789012, HD-202601, key sk-1234567890abcdef12345';
    const out = PiiRedactor.redactText(input);

    expect(out).toContain(PiiToken.EMAIL);
    expect(out).toContain(PiiToken.PHONE);
    expect(out).toContain(PiiToken.ID_CARD);
    expect(out).toContain(PiiToken.BANK_ACCOUNT);
    expect(out).toContain(PiiToken.CONTRACT);
    expect(out).toContain(PiiToken.SECRET);
    expect(out).not.toContain('test@example.com');
    expect(out).not.toContain('0912345678');
    expect(out).not.toContain('079201001234');
    expect(out).not.toContain('1903456789012');
    expect(out).not.toContain('sk-1234567890abcdef12345');
  });

  test('redacts nested HRM, Orders, and Reviews payloads (names, salaries, contracts, addresses)', () => {
    const payload = {
      summary: { total_contracts: 12, total_net_salary: 462270000 },
      contracts: [{ contract_code: 'HD-001', employee: 'Nguyen Van A', base_salary: 25000000 }],
      payrolls: [{ employee: 'Tran Thi B', net_salary: 21500000 }],
      orders: [{ number: 'ORD-01', customer: 'Le Van C', shipping_address: '123 Le Loi Q1', phone: '0909123456' }],
      reviews: [{ customer_name: 'Pham Thi D', content: 'Lien he toi qua pham@mail.com' }],
    };

    const redacted = PiiRedactor.redactObject(payload);

    expect(redacted.summary.total_contracts).toBe(12);
    expect(redacted.summary.total_net_salary).toBe(PiiToken.SALARY);
    expect(redacted.contracts[0].contract_code).toBe(PiiToken.CONTRACT);
    expect(redacted.contracts[0].employee).toBe(PiiToken.NAME);
    expect(redacted.contracts[0].base_salary).toBe(PiiToken.SALARY);
    expect(redacted.payrolls[0].employee).toBe(PiiToken.NAME);
    expect(redacted.payrolls[0].net_salary).toBe(PiiToken.SALARY);
    expect(redacted.orders[0].customer).toBe(PiiToken.NAME);
    expect(redacted.orders[0].shipping_address).toBe(PiiToken.ADDRESS);
    expect(redacted.orders[0].phone).toBe(PiiToken.PHONE);
    expect(redacted.reviews[0].customer_name).toBe(PiiToken.NAME);
    expect(redacted.reviews[0].content).not.toContain('pham@mail.com');
  });

  test('MemorySanitizer blocks passwords/API keys and masks PII', () => {
    expect(MemorySanitizer.sanitize({ key: 'db_password', value: 'abc12345' })).toEqual({
      allowed: false,
      reason: 'secret_detected',
    });
    expect(MemorySanitizer.sanitize({ key: 'note', value: 'token Bearer eyJhbGciOiJIUzI1NiJ9.abcdef' })).toEqual({
      allowed: false,
      reason: 'secret_detected',
    });

    const ok = MemorySanitizer.sanitize({ key: 'ceo_note', value: 'Goi cho 0987654321 hoac a@b.vn' });
    expect(ok.allowed).toBe(true);
    expect(ok.value).not.toContain('0987654321');
    expect(ok.value).not.toContain('a@b.vn');
  });

  test('InsightRepository.upsert rejects secret writes and stores redacted values', async () => {
    const db = { query: jest.fn().mockResolvedValue([]) };
    const repo = new InsightRepository(db);

    await expect(repo.upsert('u1', 'discord', 'c1', 'api_key', 'sk-1234567890abcdefghij')).rejects.toThrow(/secret_detected/);
    expect(db.query).not.toHaveBeenCalled();

    await repo.upsert('u1', 'discord', 'c1', 'pref', 'Lien he 0912345678');
    expect(db.query).toHaveBeenCalledTimes(1);
    expect(db.query.mock.calls[0][1][4]).toContain(PiiToken.PHONE);
    expect(db.query.mock.calls[0][1][4]).not.toContain('0912345678');
  });
});
