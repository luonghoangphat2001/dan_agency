'use strict';

const initializeUsers = require('@database/migrations/users');
const initializePerformanceIndexes = require('@database/migrations/performance-indexes');

describe('users.role after the startup migrations', () => {
  test('still accepts every role, including ceo', async () => {
    const statements = [];
    const db = {
      query: async (sql) => { statements.push(sql); },
      queryOne: async () => ({ COLUMN_TYPE: "enum('admin','user','student')" }),
    };
    const helpers = { addColumnIfMissing: async () => {}, addIndexIfMissing: async () => {}, widenColumnIfNeeded: async () => {} };

    await initializeUsers(db, helpers);
    await initializePerformanceIndexes(db, helpers);

    const lastRoleChange = statements.filter((sql) => /role ENUM/i.test(sql)).pop();
    expect(lastRoleChange).toContain("ENUM('ceo','admin','user','student')");
  });
});
