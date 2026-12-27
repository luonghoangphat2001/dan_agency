'use strict';

const Database = require('@shared/database/Database');
const ConfigRepository = require('@modules/system/repositories/ConfigRepository');
const ConversationRepository = require('@modules/ai/repositories/ConversationRepository');
const UserRepository = require('@modules/auth/repositories/UserRepository');
const OpenClawRepository = require('@modules/openclaw/repositories/OpenClawRepository');
const ScheduleRepository = require('@modules/scheduler/repositories/ScheduleRepository');
const LearningRepository = require('@modules/learning/repositories/LearningRepository');
const VocabularyRepository = require('@modules/learning/repositories/VocabularyRepository');
const QuizRepository = require('@modules/learning/repositories/QuizRepository');
const TechRepository = require('@modules/learning/repositories/TechRepository');
const DiscordNotificationRepository = require('@modules/notification/repositories/DiscordNotificationRepository');
const TaskRepository = require('@modules/scheduler/repositories/TaskRepository');
const InsightRepository = require('@modules/ai/repositories/InsightRepository');
const AgentStateRepository = require('@modules/agent/repositories/AgentStateRepository');

async function createRepositories() {
  const db = Database.getInstance();
  await db.init();

  const configRepo = new ConfigRepository(db);
  await configRepo.init();

  return {
    db,
    configRepo,
    conversationRepo: new ConversationRepository(db),
    userRepo: new UserRepository(db),
    openClawRepo: new OpenClawRepository(db),
    scheduleRepo: new ScheduleRepository(db),
    learningRepo: new LearningRepository(db),
    vocabRepo: new VocabularyRepository(db),
    quizRepo: new QuizRepository(db),
    techRepo: new TechRepository(db),
    discordNotificationRepo: new DiscordNotificationRepository(db),
    taskRepo: new TaskRepository(db),
    insightRepo: new InsightRepository(db),
    agentStateRepo: new AgentStateRepository(db),
    agentStateRepository: new AgentStateRepository(db),
  };
}

module.exports = createRepositories;
