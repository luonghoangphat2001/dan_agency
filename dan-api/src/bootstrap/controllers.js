'use strict';

const AuthController = require('@modules/auth/controllers/AuthController');
const ChatController = require('@modules/ai/controllers/ChatController');
const ConfigController = require('@modules/system/controllers/ConfigController');
const HistoryController = require('@modules/system/controllers/HistoryController');
const LogController = require('@modules/system/controllers/LogController');
const ModelsController = require('@modules/ai/controllers/ModelsController');
const OpenClawController = require('@modules/openclaw/controllers/OpenClawController');
const StatsController = require('@modules/system/controllers/StatsController');
const StudyScheduleController = require('@modules/scheduler/controllers/StudyScheduleController');
const TaskController = require('@modules/scheduler/controllers/TaskController');
const UserController = require('@modules/auth/controllers/UserController');
const LearningController = require('@modules/learning/controllers/LearningController');
const VocabularyController = require('@modules/learning/controllers/VocabularyController');
const QuizController = require('@modules/learning/controllers/QuizController');
const TechController = require('@modules/learning/controllers/TechController');
const DiscordNotificationController = require('@modules/notification/controllers/DiscordNotificationController');
const AgentController = require('@modules/agent/controllers/AgentController');
const CeoController = require('@modules/openclaw/controllers/CeoController');
const OpenClawMonitorService = require('@modules/openclaw/services/OpenClawMonitorService');
const TokenService = require('@modules/auth/services/TokenService');

function buildControllers(dependencies) {
  const {
    aiService,
    agentService,
    configRepo,
    conversationRepo,
    userRepo,
    openClaw,
    openClawRepo,
    scheduleRepo,
    learningRepo,
    learningService,
    vocabRepo,
    vocabService,
    quizEngine,
    techRepo,
    techService,
    discordNotificationService,
    taskRepo,
    ceoDashboardActorId,
  } = dependencies;

  return {
    auth: new AuthController(userRepo, TokenService),
    chat: new ChatController(aiService, openClaw),
    agent: agentService ? new AgentController(agentService) : null,
    ceo: new CeoController({
      dailyBriefService: dependencies.dailyBriefService,
      aiEngineClient: dependencies.aiEngineClient,
      openClawService: openClaw,
      configRepo,
      userRepo,
    }),
    config: new ConfigController(configRepo),
    history: new HistoryController(conversationRepo),
    log: new LogController(),
    models: new ModelsController(configRepo),
    openclaw: new OpenClawController(new OpenClawMonitorService(
      openClaw,
      openClawRepo,
      { ceoActorId: ceoDashboardActorId, configRepo },
    )),
    stats: new StatsController(conversationRepo),
    studySchedule: scheduleRepo ? new StudyScheduleController(scheduleRepo) : null,
    task: new TaskController(taskRepo),
    user: new UserController(userRepo),
    learning: learningRepo && learningService ? new LearningController(learningRepo, learningService) : null,
    vocabulary: vocabRepo && vocabService ? new VocabularyController(vocabRepo, vocabService) : null,
    quiz: quizEngine ? new QuizController(quizEngine) : null,
    tech: techRepo && techService ? new TechController(techRepo, techService) : null,
    discordNotification: new DiscordNotificationController(discordNotificationService),
  };
}

module.exports = buildControllers;

