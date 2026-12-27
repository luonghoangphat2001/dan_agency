'use strict';

module.exports = {
  // Shared cross-cutting enums
  PlatformType: require('@shared/enums/platform-type.enum'),
  ErrorCode: require('@shared/enums/error-code.enum'),
  PiiToken: require('@shared/enums/pii-token.enum'),
  EnvMapping: require('@shared/enums/env-mapping.enum'),
  // Domain module enums
  AiProvider: require('@modules/ai/enums/ai-provider.enum'),
  AiResponseFormat: require('@modules/ai/enums/ai-response-format.enum'),
  AiToolName: require('@modules/ai/enums/ai-tool-name.enum'),
  MessageRole: require('@modules/ai/enums/message-role.enum'),
  AgentId: require('@modules/agent/enums/agent-id.enum'),
  AgentChannelConfig: require('@modules/agent/enums/agent-channel-config.enum'),
  AgentRunStatus: require('@modules/agent/enums/agent-run-status.enum'),
  AgentWebFallback: require('@modules/agent/enums/agent-web-fallback.enum'),
  ExecutiveRole: require('@modules/agent/enums/executive-role.enum'),
  GoalHorizon: require('@modules/agent/enums/goal-horizon.enum'),
  MemoryCategory: require('@modules/agent/enums/memory-category.enum'),
  LearningType: require('@modules/learning/enums/learning-type.enum'),
  LearningProgressStatus: require('@modules/learning/enums/learning-progress-status.enum'),
  DifficultyLevel: require('@modules/learning/enums/difficulty-level.enum'),
  ImportFormat: require('@modules/learning/enums/import-format.enum'),
  ExportFormat: require('@modules/learning/enums/export-format.enum'),
  ScheduleRepeatType: require('@modules/scheduler/enums/schedule-repeat-type.enum'),
  TaskStatus: require('@modules/scheduler/enums/task-status.enum'),
  NotificationStatus: require('@modules/notification/enums/notification-status.enum'),
  NotificationSeverity: require('@modules/notification/enums/notification-severity.enum'),
  UserRole: require('@modules/auth/enums/user-role.enum'),
};
