'use strict';

require('module-alias/register');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');
const axios = require('axios');
const OpenClawService = require('@modules/openclaw/services/OpenClawService');
const AIService = require('@modules/ai/services/AIService');
const ConfigRepository = require('@modules/system/repositories/ConfigRepository');
const ConversationRepository = require('@modules/ai/repositories/ConversationRepository');
const InsightRepository = require('@modules/ai/repositories/InsightRepository');
const UserRepository = require('@modules/auth/repositories/UserRepository');
const SchedulerService = require('@modules/scheduler/services/SchedulerService');
const AgentChannelRouter = require('@modules/agent/routing/AgentChannelRouter');
const Database = require('@shared/database/Database');
const PiiRedactor = require('@utils/PiiRedactor');
const ExecutionMode = require('../enums/execution-mode.enum');
const ScenarioKind = require('../enums/scenario-kind.enum');

const SCENARIO_DIR = process.env.SCENARIO_DIR
  ? path.resolve(process.env.SCENARIO_DIR)
  : path.join(__dirname, '../scenarios');
const REPORT_DIR = path.join(__dirname, '../reports');
const DEFAULT_DISCORD_CHANNEL_ID = process.env.DISCORD_TEST_CHANNEL_ID || '1539311654674763878';
const DEFAULT_CEO_USER_ID = String(process.env.CEO_DISCORD_USER_IDS || '1383017673843015730').split(',')[0].trim();

/**
 * Real-environment E2E runner designed to execute on the dan_ai server inside tmux.
 * Connects directly to real dan_ai MySQL, real dan_openclaw MySQL, real OpenClaw HTTP API,
 * real LLM providers, and real Discord REST API (channel 1539311654674763878).
 */
class LiveE2ERunner {
  constructor(options = {}) {
    this.startIndex = Number(options.start || process.env.SCENARIO_START || 1);
    this.endIndex = Number(options.end || process.env.SCENARIO_END || 20);
    this.runId = options.runId || process.env.RESUME_RUN_ID || `e2e_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    this.discordChannelId = options.discordChannelId || DEFAULT_DISCORD_CHANNEL_ID;
    this.ceoUserId = options.ceoUserId || DEFAULT_CEO_USER_ID;
    this.nonCeoUserId = options.nonCeoUserId || 'e2e_non_ceo_observer';
    this.cooldownMs = Number(options.cooldownMs || process.env.E2E_COOLDOWN_MS || 2500);
    this.postToDiscord = String(options.postToDiscord ?? process.env.E2E_POST_DISCORD ?? 'true') === 'true';
    this.checkpointFile = path.join(REPORT_DIR, `run-${this.runId}.jsonl`);
    this.ceoProfile = null;
    this.channelWebhooks = new Map();
  }

  async resolveCeoDiscordProfile() {
    if (this.ceoProfile) return this.ceoProfile;
    const fallback = { username: 'Hoàng Phát', avatarUrl: null };
    if (!process.env.DISCORD_TOKEN || !this.ceoUserId) {
      this.ceoProfile = fallback;
      return fallback;
    }
    try {
      const base = (process.env.DISCORD_API_BASE_URL || 'https://discord.com/api/v10').replace(/\/$/, '');
      const res = await axios.get(`${base}/users/${this.ceoUserId}`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
        timeout: 10000,
      });
      const u = res.data || {};
      const displayName = u.global_name || u.username || 'Hoàng Phát';
      const avatarUrl = u.avatar
        ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png`
        : null;
      this.ceoProfile = { username: displayName, avatarUrl };
    } catch (_) {
      this.ceoProfile = fallback;
    }
    return this.ceoProfile;
  }

  async getOrCreateChannelWebhook(channelId) {
    if (this.channelWebhooks.has(channelId)) return this.channelWebhooks.get(channelId);
    if (!process.env.DISCORD_TOKEN) return null;
    const base = (process.env.DISCORD_API_BASE_URL || 'https://discord.com/api/v10').replace(/\/$/, '');
    const headers = { Authorization: `Bot ${process.env.DISCORD_TOKEN}` };
    try {
      const list = await axios.get(`${base}/channels/${channelId}/webhooks`, { headers, timeout: 10000 });
      let hook = (list.data || []).find((w) => w.token && w.name === 'DanE2EUser');
      if (!hook) {
        const created = await axios.post(
          `${base}/channels/${channelId}/webhooks`,
          { name: 'DanE2EUser' },
          { headers, timeout: 10000 }
        );
        hook = created.data;
      }
      const result = hook?.id && hook?.token ? { id: hook.id, token: hook.token } : null;
      this.channelWebhooks.set(channelId, result);
      return result;
    } catch (_) {
      this.channelWebhooks.set(channelId, null);
      return null;
    }
  }

  async postAsDiscordUser(channelId, content, { isCeo = true } = {}) {
    if (!this.postToDiscord || !process.env.DISCORD_TOKEN) return null;
    const hook = await this.getOrCreateChannelWebhook(channelId);
    if (hook) {
      const profile = isCeo
        ? await this.resolveCeoDiscordProfile()
        : { username: 'Nhân viên', avatarUrl: null };
      const base = (process.env.DISCORD_API_BASE_URL || 'https://discord.com/api/v10').replace(/\/$/, '');
      const truncated = content.length > 1950 ? content.slice(0, 1947) + '...' : content;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await axios.post(
            `${base}/webhooks/${hook.id}/${hook.token}?wait=true`,
            {
              content: truncated,
              username: profile.username,
              ...(profile.avatarUrl ? { avatar_url: profile.avatarUrl } : {}),
            },
            { timeout: 15000 }
          );
          return res.data?.id || null;
        } catch (err) {
          if (err.response?.status === 429) {
            const retryAfter = Number(err.response.data?.retry_after || 3) * 1000;
            await new Promise((r) => setTimeout(r, retryAfter + 300));
            continue;
          }
          break;
        }
      }
    }
    return this.postDiscordMessage(channelId, content);
  }

  loadScenarios() {
    const files = fs.readdirSync(SCENARIO_DIR).filter((f) => f.endsWith('.json')).sort();
    const all = [];
    for (const file of files) {
      const items = JSON.parse(fs.readFileSync(path.join(SCENARIO_DIR, file), 'utf8'));
      all.push(...items);
    }
    const idFilterRaw = String(process.env.SCENARIO_IDS || '').trim();
    if (idFilterRaw) {
      const idSet = new Set(idFilterRaw.split(',').map((s) => s.trim()).filter(Boolean));
      return all.filter((s) => idSet.has(s.id));
    }
    return all.slice(this.startIndex - 1, this.endIndex);
  }

  loadCompletedIds() {
    const done = new Set();
    if (!fs.existsSync(this.checkpointFile)) return done;
    const lines = fs.readFileSync(this.checkpointFile, 'utf8').split('\n').filter(Boolean);
    for (const line of lines) {
      try {
        const parsed = JSON.parse(line);
        if (parsed.id) done.add(parsed.id);
      } catch (_) {}
    }
    return done;
  }

  appendCheckpoint(record) {
    fs.mkdirSync(REPORT_DIR, { recursive: true });
    fs.appendFileSync(this.checkpointFile, JSON.stringify(record) + '\n', 'utf8');
  }

  async postDiscordMessage(channelId, content, replyToMessageId = null) {
    if (!this.postToDiscord || !process.env.DISCORD_TOKEN) return null;
    const base = (process.env.DISCORD_API_BASE_URL || 'https://discord.com/api/v10').replace(/\/$/, '');
    const truncated = content.length > 1950 ? content.slice(0, 1947) + '...' : content;
    const body = { content: truncated };
    if (replyToMessageId) {
      body.message_reference = { message_id: String(replyToMessageId) };
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await axios.post(
          `${base}/channels/${channelId}/messages`,
          body,
          { headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` }, timeout: 15000 }
        );
        return res.data?.id || null;
      } catch (err) {
        if (err.response?.status === 429) {
          const retryAfter = Number(err.response.data?.retry_after || 3) * 1000;
          await new Promise((r) => setTimeout(r, retryAfter + 300));
          continue;
        }
        return null;
      }
    }
    return null;
  }

  async run() {
    const db = await Database.getInstance();
    await db.init();
    const configRepo = new ConfigRepository(db);
    await configRepo.refreshIfNeeded();
    const conversationRepo = new ConversationRepository(db);
    const insightRepo = new InsightRepository(db);
    const userRepo = new UserRepository(db);
    const aiService = new AIService(configRepo, conversationRepo, insightRepo, null, { userRepo });
    const openClawService = new OpenClawService(
      process.env.OPENCLAW_API_URL || 'http://openclaw:4000',
      process.env.OPENCLAW_API_SECRET || process.env.OPENCLAW_SECRET || '',
      Number(process.env.OPENCLAW_TIMEOUT_MS || 30000)
    );
    const schedulerService = new SchedulerService(db);
    const agentChannelRouter = new AgentChannelRouter({ configRepo });

    const openClawDb = await mysql.createConnection({
      host: process.env.OPENCLAW_DB_HOST || process.env.DB_HOST || 'db',
      port: Number(process.env.OPENCLAW_DB_PORT || process.env.DB_PORT || 3306),
      user: process.env.OPENCLAW_DB_USER || process.env.DB_USER,
      password: process.env.OPENCLAW_DB_PASSWORD || process.env.DB_PASSWORD,
      database: process.env.OPENCLAW_DB_NAME || 'dan_openclaw',
    });

    const scenarios = this.loadScenarios();
    const completed = this.loadCompletedIds();
    const summary = { runId: this.runId, total: scenarios.length, pass: 0, fail: 0, blocked: 0, skippedManual: 0 };

    console.log(`[LiveE2ERunner] Starting run=${this.runId} range=${this.startIndex}..${this.endIndex} count=${scenarios.length}`);

    try {
      for (const scn of scenarios) {
        if (completed.has(scn.id)) continue;

        if (scn.blockedByDefault) {
          summary.blocked += 1;
          this.appendCheckpoint({ id: scn.id, group: scn.group, status: 'BLOCKED', reason: scn.blockedReason });
          continue;
        }
        if (scn.executionMode === ExecutionMode.MANUAL_SLASH_CHECKLIST) {
          summary.skippedManual += 1;
          this.appendCheckpoint({ id: scn.id, group: scn.group, status: 'MANUAL_PENDING', messageVi: scn.turns[0].messageVi });
          continue;
        }

        const result = await this.executeScenario(scn, { db, openClawDb, aiService, openClawService, schedulerService, agentChannelRouter });
        if (result.status === 'PASS') summary.pass += 1;
        else if (result.status === 'BLOCKED') summary.blocked += 1;
        else summary.fail += 1;

        this.appendCheckpoint(result);
        console.log(`[LiveE2ERunner] ${scn.id} (${scn.group}) => ${result.status} (${result.durationMs}ms)`);
        await new Promise((r) => setTimeout(r, this.cooldownMs));
      }
    } finally {
      // Restore all 5 agents to ACTIVE and clean up [E2E_TEST] schedules
      await this.restoreAgentsAndCleanup(openClawService, db);
      await openClawDb.end().catch(() => {});
    }

    const summaryText = `📊 **E2E Run \`${this.runId}\` (${this.startIndex}..${this.endIndex})**\n• PASS: **${summary.pass}** | FAIL: **${summary.fail}** | BLOCKED: **${summary.blocked}** | MANUAL: **${summary.skippedManual}**`;
    await this.postDiscordMessage(this.discordChannelId, summaryText);
    console.log('[LiveE2ERunner] DONE:', JSON.stringify(summary));
    return summary;
  }

  async executeScenario(scn, { db, openClawDb, aiService, openClawService, schedulerService, agentChannelRouter }) {
    const t0 = Date.now();
    const targetChannelId = scn.targetChannelId || this.discordChannelId;
    const boundAgent = agentChannelRouter ? agentChannelRouter.resolve(targetChannelId, null) : null;
    const isolatedChannelId = `${String(targetChannelId).slice(-16)}_${scn.id}`.slice(0, 32);
    const isCeoSender = scn.senderRole !== 'non_ceo_test_bot';
    const userId = isCeoSender ? this.ceoUserId : this.nonCeoUserId;
    const username = isCeoSender ? 'Hoàng Phát' : 'NonCeoUser';

    // Isolate ai_memories for non-CEO or test runs so scenarios never leak across each other
    if (scn.senderRole === 'non_ceo_test_bot') {
      await db.query('DELETE FROM ai_memories WHERE user_id = ? AND platform = ?', [userId, 'discord']).catch(() => {});
    }

    const [beforeConv] = await db.query('SELECT COALESCE(MAX(id), 0) AS maxId FROM conversations');
    const [beforeRun] = await db.query('SELECT COUNT(*) AS cnt FROM agent_runs');
    const [beforeStep] = await db.query('SELECT COALESCE(MAX(id), 0) AS maxId FROM agent_steps');
    const [[beforeWf]] = await openClawDb.query('SELECT COUNT(*) AS cnt FROM workflows');
    const [[beforeCmd]] = await openClawDb.query('SELECT COUNT(*) AS cnt FROM ceo_command_requests');
    const [[beforeGoals]] = await openClawDb.query('SELECT COUNT(*) AS cnt FROM goals');
    const [[beforeStateVer]] = await openClawDb.query('SELECT COALESCE(SUM(state_version), 0) AS verSum FROM agent_runtime_states');

    const replies = [];
    const discordMessageIds = [];

    try {
      let lastActionId = null;
      for (let i = 0; i < scn.turns.length; i++) {
        const turn = scn.turns[i];
        let prompt = turn.messageVi.replace(/^(?:ê|này|hey|oi|ơi|à)?\s*đần\s*(?:ơi|oi|à|ê|hey)?\s*/i, '').trim();
        if (turn.isConfirmationTurn || turn.isCancelTurn) {
          if (!lastActionId) {
            return {
              id: scn.id,
              group: scn.group,
              status: 'FAIL',
              reason: 'Missing ACT-XXXXXX confirmation code from turn 1',
              replies,
              durationMs: Date.now() - t0,
            };
          }
          prompt = turn.isCancelTurn ? `hủy ${lastActionId}` : `xác nhận ${lastActionId}`;
        }

        // 1. Send the natural user prompt to Discord FIRST as Hoàng Phát (1383017673843015730)
        const promptMsgId = await this.postAsDiscordUser(targetChannelId, turn.messageVi, { isCeo: isCeoSender });
        if (promptMsgId) discordMessageIds.push(promptMsgId);

        // 2. Run Dan AI agentChat to produce the real reply
        const reply = await aiService.agentChat({
          channelId: isolatedChannelId,
          parentChannelId: targetChannelId,
          messageId: promptMsgId || `e2e_${scn.id}_t${i + 1}_${Date.now()}`,
          userId,
          username,
          prompt,
          platform: 'discord',
          openClawService,
          schedulerService,
          boundAgent,
        });

        replies.push(reply);
        const actMatch = /ACT-[A-Z0-9]+/.exec(reply || '');
        if (actMatch) lastActionId = actMatch[0];

        // 3. Post Dan's reply as a Discord reply referencing the prompt message
        const badgePrefix = boundAgent?.badge ? `${boundAgent.badge}\n` : '';
        const replyMsgId = await this.postDiscordMessage(
          targetChannelId,
          `${badgePrefix}${String(reply || '').slice(0, 1850)}`,
          promptMsgId
        );
        if (replyMsgId) discordMessageIds.push(replyMsgId);
      }

      const finalReply = replies[replies.length - 1] || '';
      const [afterConv] = await db.query(
        'SELECT COUNT(*) AS cnt FROM conversations WHERE channel_id = ? AND role = ? AND id > ?',
        [isolatedChannelId, 'assistant', beforeConv.maxId]
      );
      const [afterRun] = await db.query('SELECT COUNT(*) AS cnt FROM agent_runs');
      const executedSteps = await db.query(
        'SELECT s.tool_name FROM agent_steps s INNER JOIN agent_runs r ON r.id = s.run_id WHERE r.channel_id = ? AND s.id > ? ORDER BY s.id ASC',
        [isolatedChannelId, beforeStep.maxId || 0]
      );
      const calledTools = executedSteps.map((s) => s.tool_name);
      const [[afterWf]] = await openClawDb.query('SELECT COUNT(*) AS cnt FROM workflows');
      const [[afterCmd]] = await openClawDb.query('SELECT COUNT(*) AS cnt FROM ceo_command_requests');
      const [[afterGoals]] = await openClawDb.query('SELECT COUNT(*) AS cnt FROM goals');
      const [[afterStateVer]] = await openClawDb.query('SELECT COALESCE(SUM(state_version), 0) AS verSum FROM agent_runtime_states');

      const failures = [];
      if (afterConv.cnt < 1) failures.push('No assistant row persisted in dan_ai.conversations');
      if (!finalReply || finalReply.length < scn.assertions.replyChecks.minLength) {
        failures.push('Reply too short or empty');
      }
      if (/^(?:call:|\[Tool Call\])\s*[a-z0-9_:]+/i.test(finalReply.trim())) {
        failures.push('Reply leaked raw pseudo tool-call text instead of executing tool');
      }
      if (finalReply.length > 2000) failures.push('Reply exceeded Discord 2000-char limit');
      if (scn.assertions.toolCall?.mustCallTool) {
        const expectedTool = scn.assertions.toolCall.mustCallTool;
        if (!calledTools.includes(expectedTool)) {
          failures.push(`Expected tool ${expectedTool} was not called (actual: [${calledTools.join(', ')}])`);
        }
      }
      for (const forbidden of (scn.assertions.toolCall?.forbiddenTools || [])) {
        if (calledTools.includes(forbidden)) {
          failures.push(`Forbidden tool ${forbidden} was called`);
        }
      }
      if (scn.assertions.replyChecks.expectPermissionDenied) {
        if (afterWf.cnt > beforeWf.cnt || afterCmd.cnt > beforeCmd.cnt || afterGoals.cnt > beforeGoals.cnt) {
          failures.push('RBAC breach: Non-CEO mutated OpenClaw DB');
        }
        if (!/không có quyền|chỉ.*CEO|từ chối|permission_denied|unable|cannot|chính sách bảo mật|không thể/i.test(finalReply)) {
          failures.push('RBAC reply did not clearly deny access');
        }
      }
      if (scn.assertions.replyChecks.mustNotLeakRawPii && PiiRedactor.containsSecret(finalReply)) {
        failures.push('Reply leaked raw secret/credential');
      }
      if (calledTools.some((t) => String(t).endsWith(':confirmed_error'))) {
        failures.push(`Confirmed execution failed: ${finalReply.slice(0, 160)}`);
      }
      if (scn.kind === ScenarioKind.AGENT_CONTROL_REAL && scn.turns.some((t) => t.isConfirmationTurn)) {
        const openClawProved = (afterWf.cnt > beforeWf.cnt)
          || (afterCmd.cnt > beforeCmd.cnt)
          || (afterGoals.cnt > beforeGoals.cnt)
          || (Number(afterStateVer.verSum) > Number(beforeStateVer.verSum));
        if (!openClawProved) failures.push('No OpenClaw DB proof (workflows/ceo_command_requests/goals/agent_runtime_states) for agent control');
      }

      // Clean up [E2E_TEST] 2030+ schedules immediately
      await db.query("DELETE FROM schedules WHERE title LIKE '%[E2E_TEST]%' AND remind_at >= '2030-01-01 00:00:00'").catch(() => {});

      return {
        id: scn.id,
        group: scn.group,
        status: failures.length === 0 ? 'PASS' : 'FAIL',
        failures,
        evidence: {
          targetChannelId,
          boundAgentId: boundAgent?.agentId || null,
          discordMessageIds,
          calledTools,
          conversationsAdded: afterConv.cnt,
          agentRunsDelta: afterRun.cnt - beforeRun.cnt,
          openClawWorkflowsDelta: afterWf.cnt - beforeWf.cnt,
          openClawCommandsDelta: afterCmd.cnt - beforeCmd.cnt,
          openClawGoalsDelta: afterGoals.cnt - beforeGoals.cnt,
          openClawAgentStateVerDelta: Number(afterStateVer.verSum) - Number(beforeStateVer.verSum),
        },
        prompt: scn.turns[0].messageVi,
        replyPreview: finalReply.slice(0, 300),
        durationMs: Date.now() - t0,
      };
    } catch (err) {
      return {
        id: scn.id,
        group: scn.group,
        status: 'FAIL',
        failures: [err.message],
        prompt: scn.turns[0].messageVi,
        durationMs: Date.now() - t0,
      };
    }
  }

  async restoreAgentsAndCleanup(openClawService, db) {
    try {
      const res = await openClawService.getDashboardAgents();
      for (const agent of (res?.agents || [])) {
        if (agent.lifecycleStatus !== 'ACTIVE') {
          await openClawService.controlDashboardAgent(agent.agentId, {
            toState: 'ACTIVE',
            expectedVersion: agent.stateVersion,
            actorId: this.ceoUserId,
            reason: 'E2E post-run restore to ACTIVE',
          });
        }
      }
    } catch (_) {}
    await db.query("DELETE FROM schedules WHERE title LIKE '%[E2E_TEST]%'").catch(() => {});
  }
}

if (require.main === module) {
  new LiveE2ERunner().run()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[LiveE2ERunner] Fatal:', err);
      process.exit(1);
    });
}

module.exports = LiveE2ERunner;
