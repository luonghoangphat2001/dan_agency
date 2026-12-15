---
name: dan-ai-workflow-development
description: Workflow architecture and implementation guide for Learning Hub, OpenClaw scraping automation, and background task scheduling in Dan AI. Use when building or modifying student learning flows, crawler tasks, or automated schedules.
---

# Dan AI — Workflow Development & Automation Guide

## 1. Purpose

Documents the end-to-end implementation of verified core business workflows in `dan_ai`:
- Learning Hub services (quizzes, vocabulary, tech interviews, exam generation).
- OpenClaw automation and crawling orchestration.
- Background task scheduling and execution state machines.

## 2. When to Use

Use this skill when:
- Adding or modifying learning features in `dan-api/src/services/learning/` or `dan-learning/src/`.
- Integrating automated web scraping or Playwright crawling tasks with OpenClaw.
- Developing scheduled tasks or background jobs in `dan-api/src/services/scheduler/`.
- Managing workflow states, approvals, and executive commands.

## 3. Project Scope

- **Learning Workflows**: `dan_ai/dan-api/src/services/learning/`
  - `LearningService.js`: Top-level orchestrator for educational content.
  - `QuizEngine.js`: Question generation, submission evaluation, explanation synthesis.
  - `VocabularyService.js`: 50 topics vocabulary, pronunciation mapping, retention checks.
  - `TechService.js`: 6 Tech stacks interview evaluation (React, Node, Python, Java, DevOps, Database).
  - `PracticeExamBuilder.js`: Exam session composition.
  - `ContentNormalizer.js`: Cleans and parses AI-generated study material.
  - `AdaptiveSelector.js`: Difficulty adjustment based on student performance.
- **OpenClaw Integration Workflows**: `dan_ai/dan-api/src/services/openclaw/`
  - `OpenClawService.js`: HTTP client talking to OpenClaw microservice.
  - `CeoCommandService.js`: Executive command dispatch.
  - `ApprovalCommandService.js`: Approval gates before destructive or heavy crawler tasks.
  - `OpenClawMonitorService.js`: Monitoring crawler health and queues.
- **Scheduler Workflows**: `dan_ai/dan-api/src/services/scheduler/`
  - `SchedulerService.js`: Cron schedule runner.
  - `TaskService.js`: Async task execution and state tracking.

## 4. Source of Truth

- Learning: `dan-api/src/services/learning/`, `dan-api/src/controllers/LearningController.js`, `dan-api/src/controllers/QuizController.js`
- OpenClaw: `dan-api/src/services/openclaw/`, `openclaw/server.js`, `openclaw/routes/`
- Scheduler: `dan-api/src/services/scheduler/TaskService.js`, `dan-api/src/enums/task-status.enum.js`

## 5. Verified Architecture

### A. Learning Hub Workflow (Quiz & Tech Interview)
```text
Client (dan-learning :8004)
     │
     ▼
API Route: POST /api/v1/learning/quiz/submit
     │
     ▼
QuizController ──► QuizEngine
                      │
                      ├──► BaseRepository (MySQL: quizzes, questions)
                      ├──► ContentNormalizer (Data sanitization)
                      └──► AIFactory (Optional LLM explanation)
```
- **Constraint**: Quiz and topic data are seeded from `dan-api/src/database/seeders/content/data/`.
- **Enums**: Use `src/enums/learning-type.enum.js`.

### B. OpenClaw Automation Workflow
```text
dan-api (OpenClawService)
     │
     │ HTTP POST (Bearer OPENCLAW_SECRET)
     ▼
openclaw (:4000)
     ├──► /search (Serper Google Search API)
     ├──► /fetch (HTTP proxy + PDF parsing)
     ├──► /crawl (Playwright Chromium dynamic crawl)
     └──► /automate (Multi-step browser action runner)
```
- **Error Handling**: OpenClaw automatically falls back from Playwright to standard HTTP `axios` if browser rendering fails or is not required.
- **State Machine**: OpenClaw maintains scrape records in `dan_openclaw` database.

### C. Background Task Scheduler Workflow
```text
SchedulerService (Cron trigger)
     │
     ▼
TaskService.createTask() ──► TaskRepository (Status: PENDING)
     │
     ▼
Execute Task Logic ─────────► (Status: IN_PROGRESS)
     │
     ├── Success ───────────► (Status: COMPLETED, result stored)
     └── Failure ───────────► (Status: FAILED, error logged, retry evaluation)
```
- Task statuses are strictly typed in `src/enums/task-status.enum.js` (`PENDING`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `CANCELLED`).

## 6. Coding Conventions

1. **State Isolation**: Never mutate task status directly in MySQL; call `TaskService` transitions.
2. **Payload Normalization**: Always pass AI-generated educational content through `ContentNormalizer` to guarantee JSON schema compliance.
3. **Graceful Degradation**: Always handle OpenClaw timeout or offline state gracefully in `dan-api`.

## 7. Validation

- Execute learning service tests: `cd dan-api && npm test tests/learning/`
- Test OpenClaw endpoints with mock payloads: `cd openclaw && npm test`

