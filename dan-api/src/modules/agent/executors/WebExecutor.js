'use strict';

const localization = require('@lang');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const WebFallback = require('@modules/agent/enums/agent-web-fallback.enum');
const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');

const SUPPORTED_TOOLS = Object.freeze([
  AiToolName.WEB_SEARCH,
  AiToolName.WEB_CRAWL,
  AiToolName.HTTP_FETCH,
  AiToolName.BROWSER_AUTOMATE,
]);

/**
 * Cohesive domain executor for public web research tools via OpenClawService.
 */
class WebExecutor extends ActionExecutor {
  /** @type {import('@modules/openclaw/services/OpenClawService')} */
  #openClaw;

  constructor(openClawService) {
    super();
    this.#openClaw = openClawService;
  }

  getSupportedActions() {
    return SUPPORTED_TOOLS;
  }

  async execute(toolName, args) {
    switch (toolName) {
      case AiToolName.WEB_SEARCH:
        try {
          return await this.#openClaw.search(args.query, args.num);
        } catch (clawErr) {
          console.warn(`[WebExecutor] OpenClaw web_search failed (${clawErr.message}), using web fallback...`);
          return this.#fallbackWebSearch(args.query);
        }
      case AiToolName.WEB_CRAWL:
        try {
          return await this.#openClaw.crawl(args.url, args.selector);
        } catch (clawErr) {
          return JSON.stringify({ ok: false, error: clawErr.message });
        }
      case AiToolName.HTTP_FETCH:
        return this.#openClaw.fetch(args.url, args.method, args.headers, args.body);
      case AiToolName.BROWSER_AUTOMATE:
        return this.#openClaw.automate(args.url, args.steps);
      default:
        throw new Error(`Unsupported web tool: ${toolName}`);
    }
  }

  async #fallbackWebSearch(query) {
    try {
      const clean = String(query || '').trim();
      const searchUrl = process.env.DUCKDUCKGO_SEARCH_API_URL;
      if (!searchUrl) {
        throw new Error('[WebExecutor] DUCKDUCKGO_SEARCH_API_URL is required in environment');
      }
      const url = `${searchUrl.replace(/\/$/, '')}/?q=${encodeURIComponent(clean)}&format=json&no_html=1`;
      const res = await fetch(url, { signal: AbortSignal.timeout(WebFallback.FETCH_TIMEOUT_MS) });
      if (res.ok) {
        const data = await res.json();
        const results = [];
        if (data.AbstractText) {
          results.push({ title: data.Heading || clean, snippet: data.AbstractText, link: data.AbstractURL || '' });
        }
        for (const topic of data.RelatedTopics || []) {
          if (topic.Text) {
            results.push({ title: topic.Text.slice(0, 50), snippet: topic.Text, link: topic.FirstURL || '' });
          }
        }
        if (results.length) return { results };
      }
    } catch (_) { /* non-blocking fallback */ }
    return { results: [], message: localization.t('tools.web_search.no_results', { query }) };
  }
}

module.exports = WebExecutor;
