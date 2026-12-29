'use strict';

/**
 * Initialize the users database table (Pure DDL).
 * @param {import('@shared/database/Database')} db
 * @param {{ addColumnIfMissing: Function, widenColumnIfNeeded: Function }} helpers
 */
module.exports = async function initializeUsers(db, helpers) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(64) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('ceo','admin','user','student') NOT NULL DEFAULT 'user',
      discord_id VARCHAR(64) NULL,
      allowed_agents TEXT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at DATETIME NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const roleCol = await db.queryOne(
    'SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE (TABLE_SCHEMA = ? OR TABLE_SCHEMA = DATABASE()) AND TABLE_NAME = ? AND COLUMN_NAME = ?',
    [process.env.DB_NAME || 'dan_ai', 'users', 'role']
  );
  if (roleCol && !String(roleCol.COLUMN_TYPE || '').includes("'ceo'")) {
    await db.query("ALTER TABLE users MODIFY COLUMN role ENUM('ceo','admin','user','student') NOT NULL DEFAULT 'user'");
  }

  await helpers.addColumnIfMissing('users', 'last_active', 'DATETIME NULL');
  await helpers.addColumnIfMissing('users', 'discord_id', 'VARCHAR(64) NULL');
  await helpers.addColumnIfMissing('users', 'allowed_agents', 'TEXT NULL');
  await helpers.addColumnIfMissing('users', 'updated_at', 'DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
  await helpers.addColumnIfMissing('users', 'deleted_at', 'DATETIME NULL');
  await helpers.addIndexIfMissing('users', 'idx_users_discord_id', ['discord_id']);
};
