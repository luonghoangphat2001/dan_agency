---
name: dan-ai-project-overview
description: Architecture overview, module boundaries, Docker configuration, independent git branches, and execution guidelines for the Dan AI Platform ecosystem. Use when onboarding, navigating the repository, or planning cross-service features.
---

# Dan AI Platform — Project Overview

## 1. Purpose

Provides a source-grounded architectural map of the Dan AI Platform ecosystem to enable AI coding agents to navigate services, understand deployment topology, follow multi-branch isolation rules, and execute safe changes without introducing cross-service regressions.

## 2. When to Use

Use this skill when:
- Navigating the `dan_ai` workspace or identifying which sub-service owns a requested capability.
- Working on local development startup via Docker Compose.
- Deploying or creating git commits across parallel autonomous branches.
- Understanding service boundaries between backend API, management portal, learning hub, Python AI engine, and web scraper worker.

## 3. Project Scope

The `dan_ai` workspace is a single-branch (`main`) monorepo containing five autonomous service subdirectories:

| Subdirectory | Technology Stack | Local Port | Production Domain | Responsibility |
|---|---|---|---|---|
| `dan-api/` | Node.js, Express, MySQL 8, Gemini / Claude / GPT-4o / Cloudflare | 3000 | `api.playerhub.io.vn` | Core REST API, ReAct agent loop, database models, auth, and scheduler |
| `dan-manager/` | React, Vite, Tailwind CSS | 8003 | `aichat.playerhub.io.vn` | Admin UI, prompt configuration, agent chat interface, monitoring |
| `dan-learning/` | React, Vite, Tailwind CSS | 8004 | `learning.hpdev.name.vn` | Student learning hub, tech interview simulator, IELTS, vocabulary quiz |
| `dan-ai-engine/` | Python 3.11, FastAPI, Uvicorn | 8005 | Internal / local | Specialized Python AI inference engine |
| `openclaw/` | Node.js, Express, Playwright, Serper, MySQL 8 | 4000 | `openclaw.playerhub.io.vn` | Multi-agent web scraping, browser automation, search proxy |

## 4. Source of Truth

- Workspace Docker Compose: `docker-compose.yml`
- Sub-repo package manifests:
  - `dan-api/package.json`
  - `dan-manager/package.json`
  - `dan-learning/package.json`
  - `dan-ai-engine/requirements.txt`
  - `openclaw/package.json`
- Database definitions:
  - `dan-api/src/database/dan_ai_prod.sql`
  - `dan-api/src/models/Database.js`
- Core API bootstrap: `dan-api/src/server.js`, `dan-api/src/bootstrap/`

## 5. Verified Architecture

### Single-Branch Monorepo Git Structure
All five services live in a single `main` branch on `dan_agency.git` with one unified GitHub Actions workflow at `.github/workflows/deploy.yml`:
- Every push to `main` creates at most **1 workflow run** that detects which service folder(s) changed (`dan-api/`, `dan-manager/`, `openclaw/`, `dan-learning/`).
- Only the deploy job(s) matching changed folders execute; unchanged services are skipped.
- Manual `workflow_dispatch` supports deploying `all` or a single service (`api`, `aichat`, `openclaw`, `learning`).
- **Rule**: Keep service implementations decoupled even inside the monorepo.

### Docker Runtime Topology
Defined in `docker-compose.yml`:
1. `db`: MySQL 8.0 on port `3308:3306` (Database: `dan_ai`).
2. `dan-api`: Node.js Express on port `3000:3000`, depends on `db` healthcheck.
3. `openclaw-db`: MySQL 8.0 on port `3311:3306` (Database: `dan_openclaw`).
4. `openclaw`: Node.js on port `4000:4000`, depends on `openclaw-db` healthcheck.
5. `dan-manager`: Static/Vite dev container on port `8003:80`.
6. `dan-learning`: Static/Vite dev container on port `8004:80`.
7. `dan-ai-engine`: FastAPI Python container on port `8005:8000`.

## 6. Coding Conventions

Follow the 5 Mandatory Coding Standards (`five-coding-standards`):
1. **No Inappropriate Relative Paths**: Use project module aliases (`@models`, `@enums`, `@services`, `@controllers`, `@utils`, `@config`, `@lang`) in `dan-api`.
2. **Independent Enum Files**: Dedicated files in `src/enums/`, frozen via `Object.freeze()`.
3. **Externalized JSON Rules & AI Skills**: Prompts and user-facing messages in `src/lang/` or `skills/`, never hardcoded in JS logic.
4. **English Technical Source Code**: All variables, class names, comments, and docs in English.
5. **Service Independence**: Do not couple `dan-api` internal implementation with `openclaw` or frontend dependencies.

## 7. Workflow

1. Determine which sub-service is affected.
2. Read the specific skill for that area:
   - For backend agent loops / tools: `dan-ai-agent-development`
   - For runtime skill packages: `dan-ai-skills-management`
   - For business flows & scrapers: `dan-ai-workflow-development`
   - For DB / external APIs: `dan-ai-tools-and-integrations`
   - For code reuse: `reusable-architecture`
3. Inspect code in the corresponding sub-directory.
4. Test changes using the sub-service test suite (e.g., `cd dan-api && npm test`).
5. Ensure pre-existing working tree modifications are never overwritten.

## 8. Constraints

- Do not introduce cross-service filesystem references between `dan-api` and `openclaw`. Communicate strictly over HTTP (`OPENCLAW_API_URL`).
- Do not commit `.env` or credentials.
- Do not run destructive DB migrations against production instances.

## 9. Related Skills

- `my-skill`: Top-level agent adapter.
- `five-coding-standards`: Mandatory quality gates.
- `reusable-architecture`: Shared component patterns in `dan-api`.
- `dan-ai-agent-development`: ReAct agent engine and tools.

