---
name: my-skill
description: Project-local agent adapter and navigation router for the Dan AI Platform ecosystem. Use when working on Dan AI tasks across dan-api, dan-manager, dan-learning, dan-ai-engine, and openclaw.
---

# Dan AI — Project Router & Agent Adapter

This skill serves as the primary project router for AI agents working within the `dan_ai` multi-service ecosystem.

## Project Scope

The `dan_ai` workspace contains five autonomous service repositories:
1. `dan-api/`: Core Express.js backend (OOP/SOLID), multi-provider AI, ReAct agent loop, MySQL 8.
2. `dan-manager/`: Admin management platform (Vite + React, port 8003).
3. `dan-learning/`: Student learning hub (Vite + React, port 8004).
4. `dan-ai-engine/`: Python FastAPI AI engine (port 8005).
5. `openclaw/`: Multi-agent web scraper and browser automation worker (Node.js, Playwright, port 4000).

## When to Use

Use this skill to determine which module and task-specific skill to load for a given request:

| Request Area | Recommended Skill |
|---|---|
| General architecture, Docker setup, branches | `dan-ai-project-overview` |
| ReAct engine, tools, AI providers (Gemini, Claude, GPT) | `dan-ai-agent-development` |
| Runtime SkillService, markdown SOPs, prompts | `dan-ai-skills-management` |
| Quizzes, tech interview, scrapers, background tasks | `dan-ai-workflow-development` |
| BaseRepository, MySQL, OpenClaw API, notifications | `dan-ai-tools-and-integrations` |
| Shared services (`ImportService`, `ExportService`, etc.) | `reusable-architecture` |
| Five mandatory coding standards (Enums, aliases, etc.) | `five-coding-standards` |

## Workflow

1. Identify the target service subdirectory (`dan-api`, `dan-manager`, `dan-learning`, `dan-ai-engine`, or `openclaw`).
2. Load the relevant task skill from `.agents/skills/`.
3. Follow the 5 Mandatory Coding Standards (`five-coding-standards`):
   - Never use deep relative imports (`../../..`); use registered aliases (`@models`, `@services`, etc.).
   - Extract constants into independent frozen enum files in `@enums/`.
   - Store prompts and fallback text in JSON/skills, never hardcode in business logic.
   - Write all code, comments, and technical documentation in English.
   - Maintain service autonomy.
4. Verify changes using service-specific test suites and linting.
