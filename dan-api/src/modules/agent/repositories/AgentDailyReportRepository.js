'use strict';

const BaseRepository = require('@shared/database/BaseRepository');

/**
 * Repository for idempotent daily agent report delivery logs.
 * Keeps all SQL persistence strictly separated from reporting business logic (SRP).
 */
class AgentDailyReportRepository extends BaseRepository {
  /** @type {boolean} */
  #tableEnsured = false;

  constructor(db) {
    super(db, 'agent_daily_report_log');
  }

  async ensureTable() {
    if (this.#tableEnsured || !this._db) return;
    await this._db.query(`
      CREATE TABLE IF NOT EXISTS ${this._tableName} (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        agent_id VARCHAR(64) NOT NULL,
        report_date DATE NOT NULL,
        channel_id VARCHAR(64) NOT NULL,
        message_id VARCHAR(64) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_agent_report_date (agent_id, report_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    this.#tableEnsured = true;
  }

  async hasSent(agentId, reportDate) {
    if (!this._db) return false;
    await this.ensureTable();
    const rows = await this._db.query(
      `SELECT id FROM ${this._tableName} WHERE agent_id = ? AND report_date = ? LIMIT 1`,
      [agentId, reportDate]
    );
    return Array.isArray(rows) && rows.length > 0;
  }

  async markSent(agentId, reportDate, channelId, messageId = null) {
    if (!this._db) return;
    await this.ensureTable();
    await this._db.query(
      `INSERT IGNORE INTO ${this._tableName} (agent_id, report_date, channel_id, message_id) VALUES (?, ?, ?, ?)`,
      [agentId, reportDate, channelId, messageId]
    );
  }
}

module.exports = AgentDailyReportRepository;
