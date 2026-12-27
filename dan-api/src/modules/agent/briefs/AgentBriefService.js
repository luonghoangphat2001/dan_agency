'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Loads and validates versioned Agent Briefs (Layer 1) from dan-api/skills/agent-briefs/.
 */
class AgentBriefService {
  /** @type {string} */
  #briefsDir;
  /** @type {Map<string, object>} */
  #cache = new Map();

  constructor(briefsDir = null) {
    this.#briefsDir = briefsDir || path.resolve(__dirname, '../../../../skills/agent/agent-briefs');
    this.reload();
  }

  reload() {
    this.#cache.clear();
    if (!fs.existsSync(this.#briefsDir)) return;
    const files = fs.readdirSync(this.#briefsDir).filter((f) => f.endsWith('.json'));
    for (const file of files) {
      const parsed = JSON.parse(fs.readFileSync(path.join(this.#briefsDir, file), 'utf8'));
      if (parsed?.agentId) {
        this.#cache.set(parsed.agentId, Object.freeze(parsed));
      }
    }
  }

  /** @param {string} agentId */
  getBrief(agentId) {
    return this.#cache.get(agentId) || null;
  }

  /** @returns {object[]} */
  listBriefs() {
    return Array.from(this.#cache.values());
  }

  /**
   * Formats a compact prompt block for an agent's brief.
   * @param {string} agentId
   * @returns {string}
   */
  formatForPrompt(agentId) {
    const brief = this.getBrief(agentId);
    if (!brief) return '';
    return [
      `[Agent Brief: ${brief.agentId} v${brief.version}]`,
      `Goal: ${brief.goal}`,
      `Output format: ${brief.outputFormat}`,
      `Prohibitions: ${(brief.prohibitions || []).join('; ')}`,
      `Ask clarification when: ${(brief.clarificationTriggers || []).join('; ')}`,
    ].join('\n');
  }
}

module.exports = AgentBriefService;
