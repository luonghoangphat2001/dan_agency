'use strict';

const config = require('@config');
const AIService = require('@modules/ai/services/AIService');
const OpenClawService = require('@modules/openclaw/services/OpenClawService');
const LearningService = require('@modules/learning/services/LearningService');
const VocabularyService = require('@modules/learning/services/VocabularyService');
const QuizEngine = require('@modules/learning/services/QuizEngine');
const TechService = require('@modules/learning/services/TechService');
const DiscordNotificationService = require('@modules/notification/services/DiscordNotificationService');
const AgentService = require('@modules/agent/AgentService');

async function createServices(repositories) {
  const {
    db,
    userRepo,
    configRepo,
    conversationRepo,
    learningRepo,
    vocabRepo,
    quizRepo,
    techRepo,
    discordNotificationRepo,
    insightRepo,
    agentStateRepo,
  } = repositories;

  if (userRepo) {
    await userRepo.ensureDefaultAdmin();
  }

  const aiService = new AIService(configRepo, conversationRepo, insightRepo, null, { userRepo });
  const openClaw = new OpenClawService(
    config.openclaw.apiUrl,
    config.openclaw.apiSecret,
    config.openclaw.timeoutMs,
  );

  const techService = new TechService(techRepo, aiService, configRepo);
  await techService.seedInitialBankIfEmpty();

  const discordNotificationService = new DiscordNotificationService(discordNotificationRepo, configRepo);

  const agentService = new AgentService({
    aiService,
    database: db,
    stateRepository: agentStateRepo,
    conversationRepository: conversationRepo,
    insightRepository: insightRepo,
    openClawService: openClaw,
    discordNotifyService: discordNotificationService,
  });

  const DailyBriefServiceClass = require('@modules/agent/DailyBriefService').DailyBriefService || require('@modules/agent/DailyBriefService');
  const dailyBriefService = new DailyBriefServiceClass({
    aiEngineClient: require('@modules/ai/services/AIEngineClient'),
    discordNotificationService,
  });

  return {
    aiService,
    openClaw,
    learningService: new LearningService(learningRepo, aiService, configRepo),
    vocabService: new VocabularyService(vocabRepo, configRepo),
    quizEngine: new QuizEngine(vocabRepo, quizRepo),
    techService,
    discordNotificationService,
    agentService,
    dailyBriefService,
  };
}

module.exports = createServices;
