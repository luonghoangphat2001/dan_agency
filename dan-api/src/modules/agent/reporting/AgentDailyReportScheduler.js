'use strict';

/**
 * Dedicated timezone-aware scheduler for dispatching daily agent reports (SRP).
 * Decouples scheduling concerns from DiscordBot transport.
 */
class AgentDailyReportScheduler {
  /** @type {import('@modules/agent/reporting/AgentDailyReportService')} */
  #reportService;
  /** @type {import('@modules/system/repositories/ConfigRepository')|null} */
  #configRepo;
  /** @type {(channelId: string, text: string) => Promise<string|null>} */
  #sendToChannel;
  /** @type {NodeJS.Timeout|null} */
  #timer = null;

  constructor({ reportService, configRepo = null, sendToChannel }) {
    this.#reportService = reportService;
    this.#configRepo = configRepo;
    this.#sendToChannel = sendToChannel;
  }

  start(intervalMs = 60_000) {
    if (this.#timer || !this.#reportService) return;
    this.#timer = setInterval(() => this.tick(), intervalMs);
    if (typeof this.#timer.unref === 'function') this.#timer.unref();
  }

  stop() {
    if (this.#timer) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
  }

  async tick(now = new Date()) {
    try {
      await this.#configRepo?.refreshIfNeeded();
      const targetTime = String(
        this.#configRepo?.get('agent_daily_report_time') || process.env.AGENT_DAILY_REPORT_TIME || '08:30'
      ).trim();
      const tz = String(this.#configRepo?.get('schedule_timezone') || 'Asia/Ho_Chi_Minh');

      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);

      const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
      const hhmm = `${map.hour}:${map.minute}`;
      const reportDate = `${map.year}-${map.month}-${map.day}`;

      if (hhmm !== targetTime) return null;

      return await this.#reportService.dispatchAllConfigured({
        reportDate,
        sendToChannel: this.#sendToChannel,
      });
    } catch (err) {
      console.error('[AgentDailyReportScheduler] tick error:', err.message);
      return null;
    }
  }
}

module.exports = AgentDailyReportScheduler;
