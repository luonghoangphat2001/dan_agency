---
name: dan-ai-tools-and-integrations
description: Data persistence, MySQL BaseRepository patterns, external API integrations, notifications, and security boundaries in Dan AI. Use when modifying database queries, models, or third-party service connections.
---

# Dan AI — Tools, Persistence & Integrations

## 1. Purpose

Provides verified guidelines for interacting with databases, creating repositories, calling external microservices (OpenClaw), sending notifications (Discord/Telegram), and managing external LLM provider integrations in `dan_ai`.

## 2. When to Use

Use this skill when:
- Creating or modifying database tables, repositories, or SQL queries.
- Integrating external webhooks or third-party APIs into `dan-api`.
- Configuring notification dispatchers (Discord, Telegram).
- Extending authentication tokens or environment variable bindings.

## 3. Project Scope

- **Database Layer**: `dan_ai/dan-api/src/models/`
  - `Database.js`: MySQL connection pool wrapper with transaction support.
  - `BaseRepository.js`: Abstract repository providing `findById`, `deleteById`, `count`, `paginateQuery`, `insert`, and `update`.
  - Concrete Repositories: `UserRepository`, `TaskRepository`, `QuizRepository`, `VocabularyRepository`, `LearningRepository`, `TechRepository`, `InsightRepository`, `ScheduleRepository`, `AgentStateRepository`, `OpenClawRepository`, `DiscordNotificationRepository`.
- **Integrations**:
  - OpenClaw: `src/services/openclaw/OpenClawService.js`
  - Discord: `src/services/notification/DiscordNotificationService.js`
  - Telegram: `src/services/agent/tools/TelegramNotifyTool.js`
  - AI Providers: `src/services/ai/`

## 4. Source of Truth

- `dan-api/src/models/Database.js`
- `dan-api/src/models/BaseRepository.js`
- `dan-api/src/services/openclaw/OpenClawService.js`
- `dan-api/src/config/values/DatabaseConfig.js`

## 5. Verified Architecture

### Repository Pattern with BaseRepository
All models in `dan-api` must inherit from `BaseRepository`:

```javascript
const BaseRepository = require('./BaseRepository');

class ExampleRepository extends BaseRepository {
  constructor(db) {
    super(db, 'example_table_name');
  }

  async findByCustomField(fieldValue) {
    const query = `SELECT * FROM ${this.tableName} WHERE custom_field = ? LIMIT 1`;
    const rows = await this.query(query, [fieldValue]);
    return rows[0] || null;
  }
}

module.exports = ExampleRepository;
```

### Database Connection Pool & Transactions
- `Database.js` wraps `mysql2/promise` with connection pooling.
- Transactions are managed cleanly:
```javascript
const connection = await db.getConnection();
try {
  await connection.beginTransaction();
  // ... execute operations with connection
  await connection.commit();
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
}
```

### OpenClaw Microservice Integration
- `OpenClawService` communicates over HTTP:
  - `OPENCLAW_API_URL` (default `http://openclaw:4000` in Docker, `http://127.0.0.1:4000` on host).
  - Authenticated via `Authorization: Bearer ${OPENCLAW_SECRET}` header.
  - Endpoints:
    - `POST /search`: Google search via Serper API.
    - `POST /fetch`: HTTP fetching and text/PDF extraction.
    - `POST /crawl`: Headless Chromium rendering via Playwright.
    - `POST /automate`: Dynamic browser action execution.

### Notification Integrations
- `DiscordNotificationService`: Sends formatted rich embed webhooks to configured channels.
- `TelegramNotifyTool`: Sends direct messages or alerts to Telegram chat IDs.

## 6. Coding Conventions

1. **Parameter Binding**: Always use parameterized queries (`?`) to prevent SQL injection.
2. **Table Naming**: Tables follow `snake_case` in MySQL (`agent_tasks`, `quiz_questions`, `vocabulary_items`).
3. **Enum Consistency**: Foreign keys representing statuses or roles must match `@enums/` definitions.
4. **No Direct Third-Party HTTP Calls in Controllers**: Always encapsulate external API calls inside dedicated Services.

## 7. Constraints

- Do not expose MySQL root credentials or webhook secrets in source code.
- Always release checked-out database connections back to the pool in a `finally` block.
- Treat external service failures (OpenClaw, Discord, AI APIs) as non-fatal to the primary application lifecycle.

