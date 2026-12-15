# AGENTS.md

This workspace uses `.agents/skills/` as the canonical project-local skills system for Dan AI Platform.

## Source Map

- `.agents/skills/my-skill/`: Workspace entrypoint and router adapter
- `.agents/skills/dan-ai-project-overview/`: Architecture overview and Docker environment
- `.agents/skills/dan-ai-agent-development/`: ReAct engine, tools, and AI providers
- `.agents/skills/dan-ai-skills-management/`: Runtime SkillService and developer skills guide
- `.agents/skills/dan-ai-workflow-development/`: Learning hub, OpenClaw scrapers, and scheduler
- `.agents/skills/dan-ai-tools-and-integrations/`: BaseRepository, MySQL, and external integrations
- `.agents/skills/reusable-architecture/`: Shared services in dan-api
- `.agents/skills/five-coding-standards/`: Mandatory quality gates

## Start Here

1. Read this file.
2. Read `.agents/skills/my-skill/SKILL.md` to select the right task skill.
3. Follow the 5 Mandatory Coding Standards (`five-coding-standards`):
   - Never use deep relative paths (`../../..`); use registered module aliases (`@models`, `@services`, etc.).
   - Extract fixed values into independent frozen enum files in `@enums/`.
   - Externalize prompts and text in JSON files or skill packages.
   - Write all code, comments, and technical documentation in English.
   - Maintain service autonomy across branches.
4. Verify changes in the target sub-service (`dan-api`, `dan-manager`, `dan-learning`, `dan-ai-engine`, `openclaw`).
