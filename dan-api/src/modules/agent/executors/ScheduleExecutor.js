'use strict';

const localization = require('@lang');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const ActionExecutor = require('@modules/agent/interfaces/ActionExecutor');

const SUPPORTED_TOOLS = Object.freeze([AiToolName.SCHEDULE_MANAGE]);

/**
 * Cohesive domain executor for calendar/reminder schedule management (`schedule_manage`).
 */
class ScheduleExecutor extends ActionExecutor {
  /** @type {import('@modules/scheduler/services/SchedulerService')|null} */
  #scheduler;

  constructor(schedulerService = null) {
    super();
    this.#scheduler = schedulerService;
  }

  getSupportedActions() {
    return SUPPORTED_TOOLS;
  }

  async execute(_toolName, args, context) {
    if (!this.#scheduler) {
      return JSON.stringify({ ok: false, code: 'scheduler_unavailable' });
    }
    if (!context) {
      return JSON.stringify({ ok: false, code: 'schedule_context_missing' });
    }
    console.log(
      `[ScheduleExecutor] ${JSON.stringify({
        event: 'schedule_dispatch',
        source: 'openclaw',
        operation: args.operation,
        scheduleId: args.scheduleId,
        userId: context.userId,
      })}`
    );
    return this.#scheduler.manage({
      ...args,
      source: 'openclaw',
      userId: context.userId,
      username: context.username,
      channelId: context.channelId,
      platform: context.platform,
    });
  }

  format(_toolName, data) {
    const schedule = data.schedule;
    switch (data.operation) {
      case 'create':
        return localization.t('tools.schedule_manage.created', {
          id: schedule?.id,
          title: schedule?.title,
          remindAt: schedule?.remindAt,
        });
      case 'update':
        return data.status === 'not_found'
          ? localization.t('tools.schedule_manage.not_found')
          : localization.t('tools.schedule_manage.updated', { id: schedule?.id || data.scheduleId });
      case 'delete':
        return data.deleted
          ? localization.t('tools.schedule_manage.deleted', { id: data.scheduleId })
          : localization.t('tools.schedule_manage.not_found_with_id', { id: data.scheduleId });
      case 'list': {
        const schedules = data.schedules || [];
        if (!schedules.length) return localization.t('tools.schedule_manage.empty');
        return localization.t('tools.schedule_manage.list_header', { count: schedules.length })
          + '\n'
          + schedules.map((item) => `#${item.id} — ${item.title} — ${item.remind_at}`).join('\n');
      }
      default:
        return null;
    }
  }
}

module.exports = ScheduleExecutor;
