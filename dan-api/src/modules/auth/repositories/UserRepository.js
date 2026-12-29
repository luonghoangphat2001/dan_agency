'use strict';

const BaseRepository = require('@shared/database/BaseRepository');
const bcrypt = require('bcryptjs');
const UserRole = require('@modules/auth/enums/user-role.enum');

/**
 * Repository for the users table.
 * Owns all password hashing so callers never touch bcrypt directly.
 */
class UserRepository extends BaseRepository {
  constructor(db) {
    super(db, 'users');
  }

  /**
   * Insert the admin user on first run.
   * Accepts a pre-hashed password so the caller can migrate
   * an existing hash from the config table without re-hashing.
   * @param {string} username
   * @param {string|null} passwordHash  bcrypt hash
   */
  async seedAdmin(username, passwordHash) {
    if (!passwordHash) return;
    const existing = await this.findByUsername(username);
    if (!existing) {
      await this._db.query(
        `INSERT INTO users (username, password_hash, role) VALUES (?, ?, '${UserRole.ADMIN}')`,
        [username, passwordHash]
      );
    }
  }

  /**
   * Ensure default admin user exists on application boot.
   * Encapsulates password hashing and database insertion.
   * @param {string} [username]
   * @param {string} [password]
   * @returns {Promise<void>}
   */
  async ensureDefaultAdmin(
    username = process.env.ADMIN_DEFAULT_USER || 'admin',
    password = process.env.ADMIN_DEFAULT_PASSWORD || 'ChangeMeInEnv123!'
  ) {
    const existing = await this.findByUsername(username);
    if (!existing) {
      if (!process.env.ADMIN_DEFAULT_PASSWORD && process.env.NODE_ENV === 'production') {
        console.warn('[SECURITY WARNING] ADMIN_DEFAULT_PASSWORD is not set in production. Using fallback initial password.');
      }
      const hash = await bcrypt.hash(password, 10);
      await this._db.query(
        `INSERT INTO users (username, password_hash, role) VALUES (?, ?, '${UserRole.ADMIN}')`,
        [username, hash]
      );
      console.log(`[UserRepository] Seeded default admin account (${username})`);
    }
  }

  /**
   * Normalize raw allowed_agents column into a clean string array.
   * @param {any} raw
   * @returns {string[]}
   */
  static parseAllowedAgents(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) {
      return [...new Set(raw.map((v) => String(v || '').trim()).filter(Boolean))];
    }
    try {
      const parsed = JSON.parse(String(raw));
      if (Array.isArray(parsed)) {
        return [...new Set(parsed.map((v) => String(v || '').trim()).filter(Boolean))];
      }
    } catch {
      return [...new Set(String(raw).split(/[\s,]+/).map((v) => v.trim()).filter(Boolean))];
    }
    return [];
  }

  /**
   * Normalize a user row from MySQL.
   * @param {any} row
   * @returns {any|null}
   */
  static #formatRow(row) {
    if (!row) return null;
    return {
      ...row,
      discord_id: row.discord_id ? String(row.discord_id).trim() : null,
      allowed_agents: UserRepository.parseAllowedAgents(row.allowed_agents),
    };
  }

  /**
   * @param {string} username
   * @returns {Promise<any|null>}
   */
  async findByUsername(username) {
    const row = await this._db.queryOne('SELECT * FROM users WHERE username = ?', [username]);
    return UserRepository.#formatRow(row);
  }

  /**
   * Lookup an active user by primary key ID.
   * @param {number|string} id
   * @returns {Promise<any|null>}
   */
  async findById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) return null;
    const row = await this._db.queryOne(
      'SELECT id, username, role, discord_id, allowed_agents, created_at, last_active FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [numericId]
    );
    return UserRepository.#formatRow(row);
  }

  /**
   * Lookup an active user by linked Discord User ID.
   * @param {string} discordId
   * @returns {Promise<any|null>}
   */
  async findByDiscordId(discordId) {
    const cleanId = String(discordId || '').trim();
    if (!cleanId) return null;
    const row = await this._db.queryOne(
      'SELECT id, username, role, discord_id, allowed_agents, created_at, last_active FROM users WHERE discord_id = ? AND deleted_at IS NULL LIMIT 1',
      [cleanId]
    );
    return UserRepository.#formatRow(row);
  }

  /**
   * Return all Discord User IDs belonging to accounts with CEO role.
   * @returns {Promise<string[]>}
   */
  async findCeoDiscordIds() {
    const rows = await this._db.query(
      "SELECT discord_id FROM users WHERE role = ? AND discord_id IS NOT NULL AND discord_id != '' AND deleted_at IS NULL",
      [UserRole.CEO]
    );
    return [...new Set((rows || []).map((r) => String(r.discord_id || '').trim()).filter(Boolean))];
  }

  /**
   * @returns {Promise<any[]>}
   */
  async findAll() {
    const rows = await this._db.query(
      'SELECT id, username, role, discord_id, allowed_agents, created_at, last_active FROM users WHERE deleted_at IS NULL ORDER BY created_at ASC'
    );
    return (rows || []).map((row) => UserRepository.#formatRow(row));
  }

  /** @param {string} username */
  async updateLastActive(username) {
    await this._db.query('UPDATE users SET last_active = NOW() WHERE username = ?', [username]);
  }

  /**
   * @param {string} username
   * @param {string} password  plain-text
   * @param {'ceo'|'admin'|'user'|'student'} [role]
   * @param {{ discordId?: string|null, allowedAgents?: string[] }} [options]
   */
  async create(username, password, role = UserRole.USER, { discordId = null, allowedAgents = [] } = {}) {
    const hash = await bcrypt.hash(password, 10);
    const cleanDiscordId = discordId ? String(discordId).trim() : null;
    const cleanAgents = UserRepository.parseAllowedAgents(allowedAgents);
    await this._db.query(
      'INSERT INTO users (username, password_hash, role, discord_id, allowed_agents) VALUES (?, ?, ?, ?, ?)',
      [username, hash, role, cleanDiscordId, cleanAgents.length ? JSON.stringify(cleanAgents) : null]
    );
  }

  /**
   * @param {string} username
   * @param {string} password  plain-text
   */
  async updatePassword(username, password) {
    const hash = await bcrypt.hash(password, 10);
    await this._db.query(
      'UPDATE users SET password_hash = ? WHERE username = ?',
      [hash, username]
    );
  }

  /**
   * @param {string} username
   * @param {'ceo'|'admin'|'user'|'student'} role
   */
  async updateRole(username, role) {
    await this._db.query(
      'UPDATE users SET role = ? WHERE username = ?',
      [role, username]
    );
  }

  /**
   * Update role, Discord ID binding, and per-agent orchestration permissions.
   * @param {string} username
   * @param {{ role?: string, discordId?: string|null, allowedAgents?: string[] }} access
   */
  async updateAccess(username, { role, discordId, allowedAgents } = {}) {
    const sets = [];
    const params = [];

    if (role !== undefined) {
      sets.push('role = ?');
      params.push(role);
    }
    if (discordId !== undefined) {
      const cleanDiscordId = discordId ? String(discordId).trim() : null;
      sets.push('discord_id = ?');
      params.push(cleanDiscordId);
    }
    if (allowedAgents !== undefined) {
      const cleanAgents = UserRepository.parseAllowedAgents(allowedAgents);
      sets.push('allowed_agents = ?');
      params.push(cleanAgents.length ? JSON.stringify(cleanAgents) : null);
    }

    if (!sets.length) return;
    params.push(username);
    await this._db.query(
      `UPDATE users SET ${sets.join(', ')} WHERE username = ?`,
      params
    );
  }

  /**
   * @param {'ceo'|'admin'|'user'|'student'} role
   * @returns {Promise<number>}
   */
  async countByRole(role) {
    const row = await this._db.queryOne(
      'SELECT COUNT(*) AS cnt FROM users WHERE role = ? AND deleted_at IS NULL',
      [role]
    );
    return Number(row?.cnt || 0);
  }

  /** @param {string} username */
  async delete(username) {
    await this._db.query('DELETE FROM users WHERE username = ?', [username]);
  }

  /**
   * Constant-time password verification.
   * @param {string} plaintext
   * @param {string} hash
   * @returns {Promise<boolean>}
   */
  async verifyPassword(plaintext, hash) {
    return bcrypt.compare(plaintext, hash);
  }
}

module.exports = UserRepository;
