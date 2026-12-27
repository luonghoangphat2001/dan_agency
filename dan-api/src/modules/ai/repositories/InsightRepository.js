'use strict';

const BaseRepository = require('@shared/database/BaseRepository');
const MemorySanitizer = require('@utils/MemorySanitizer');

class InsightRepository extends BaseRepository {
  constructor(db) {
    super(db, 'ai_memories');
  }

  async upsert(userId, platform, channelId, key, value, source = null) {
    const sanitized = MemorySanitizer.sanitize({ key, value });
    if (!sanitized.allowed) {
      throw new Error(`Memory write rejected: ${sanitized.reason}`);
    }

    await this._db.query(
      `INSERT INTO ai_memories (user_id, platform, channel_id, mem_key, mem_value, source)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         mem_value  = VALUES(mem_value),
         source     = VALUES(source),
         updated_at = NOW()`,
      [userId, platform, channelId, sanitized.key, sanitized.value, source]
    );
  }

  /** Returns last 20 memories, newest first */
  async findByUser(userId, platform) {
    return this._db.query(
      `SELECT mem_key, mem_value, source, updated_at
       FROM ai_memories
       WHERE user_id = ? AND platform = ?
       ORDER BY updated_at DESC
       LIMIT 20`,
      [userId, platform]
    );
  }

  async remove(userId, platform, key) {
    await this._db.query(
      `DELETE FROM ai_memories WHERE user_id = ? AND platform = ? AND mem_key = ?`,
      [userId, platform, key]
    );
  }
}

module.exports = InsightRepository;
