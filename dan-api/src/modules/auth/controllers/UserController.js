'use strict';

const UserRole = require('@modules/auth/enums/user-role.enum');
const AgentId = require('@modules/agent/enums/agent-id.enum');

const DISCORD_SNOWFLAKE_REGEX = /^\d{15,22}$/;

/**
 * Handles user management (list/create/delete — admin only)
 * and self-service password change (any authenticated user).
 */
class UserController {
  /** @type {import('../models/UserRepository')} */
  #userRepo;

  /** @param {import('../models/UserRepository')} userRepo */
  constructor(userRepo) {
    this.#userRepo = userRepo;
    this.list           = this.list.bind(this);
    this.create         = this.create.bind(this);
    this.remove         = this.remove.bind(this);
    this.changePassword = this.changePassword.bind(this);
    this.updateUserPassword = this.updateUserPassword.bind(this);
    this.updateAccess = this.updateAccess.bind(this);
  }

  async list(_req, res) {
    res.json(await this.#userRepo.findAll());
  }

  async create(req, res) {
    const { username, password, role, discordId, allowedAgents } = req.body;
    if (!username || !password || password.length < 6) {
      return res.status(400).json({ error: 'Username and password (min 6 chars) required' });
    }

    const cleanDiscordId = discordId !== undefined ? String(discordId || '').trim() : '';
    if (cleanDiscordId && !DISCORD_SNOWFLAKE_REGEX.test(cleanDiscordId)) {
      return res.status(400).json({ error: 'Discord User ID must be 15-22 digits' });
    }
    if (cleanDiscordId && typeof this.#userRepo.findByDiscordId === 'function') {
      const existingOwner = await this.#userRepo.findByDiscordId(cleanDiscordId);
      if (existingOwner) {
        return res.status(400).json({ error: `Discord ID is already assigned to '${existingOwner.username}'` });
      }
    }

    const validAgentIds = Object.values(AgentId);
    const cleanAgents = Array.isArray(allowedAgents)
      ? [...new Set(allowedAgents.filter((id) => validAgentIds.includes(id)))]
      : [];

    try {
      const allowedRole = [UserRole.CEO, UserRole.ADMIN, UserRole.USER, UserRole.STUDENT].includes(role)
        ? role
        : UserRole.USER;
      if (cleanDiscordId || cleanAgents.length > 0) {
        await this.#userRepo.create(username, password, allowedRole, {
          discordId: cleanDiscordId || null,
          allowedAgents: cleanAgents,
        });
      } else {
        await this.#userRepo.create(username, password, allowedRole);
      }
      res.json({ ok: true });
    } catch {
      res.status(400).json({ error: 'Username already exists' });
    }
  }

  async remove(req, res) {
    const { username } = req.params;
    if (username === req.session.username) {
      return res.status(400).json({ error: 'Cannot delete yourself' });
    }
    await this.#userRepo.delete(username);
    res.json({ ok: true });
  }

  async changePassword(req, res) {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    await this.#userRepo.updatePassword(req.session.username, password);
    res.json({ ok: true });
  }

  async updateUserPassword(req, res) {
    const { username } = req.params;
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const user = await this.#userRepo.findByUsername(username);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    await this.#userRepo.updatePassword(username, password);
    res.json({ ok: true });
  }

  async updateAccess(req, res) {
    const { username } = req.params;
    const { role, discordId, allowedAgents } = req.body || {};
    const user = await this.#userRepo.findByUsername(username);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const allowedRoles = Object.values(UserRole);
    const nextRole = role !== undefined ? role : user.role;
    if (!allowedRoles.includes(nextRole)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    let cleanDiscordId;
    if (discordId !== undefined) {
      const trimmed = String(discordId || '').trim();
      if (trimmed && !DISCORD_SNOWFLAKE_REGEX.test(trimmed)) {
        return res.status(400).json({ error: 'Discord User ID must be 15-22 digits' });
      }
      if (trimmed && typeof this.#userRepo.findByDiscordId === 'function') {
        const owner = await this.#userRepo.findByDiscordId(trimmed);
        if (owner && owner.username !== username) {
          return res.status(400).json({ error: `Discord ID is already assigned to '${owner.username}'` });
        }
      }
      cleanDiscordId = trimmed || null;
    }

    const validAgentIds = Object.values(AgentId);
    const cleanAgents = allowedAgents !== undefined
      ? [...new Set((Array.isArray(allowedAgents) ? allowedAgents : []).filter((id) => validAgentIds.includes(id)))]
      : undefined;

    await this.#userRepo.updateAccess(username, {
      role: nextRole,
      ...(cleanDiscordId !== undefined ? { discordId: cleanDiscordId } : {}),
      ...(cleanAgents !== undefined ? { allowedAgents: cleanAgents } : {}),
    });
    res.json({ ok: true });
  }
}

module.exports = UserController;
