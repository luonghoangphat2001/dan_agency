---
name: dan-ai-skills-management
description: Guidelines for managing both runtime Agent Skills (SkillService, dan-api/skills/) and development-time Coding Agent Skills (.agents/skills/) in Dan AI. Use when authoring, updating, or debugging SOP skills.
---

# Dan AI — Skills Management & Dynamic SOP Architecture

## 1. Purpose

Clarifies the dual-layer skills architecture in Dan AI:
1. **Runtime Agent Skills**: Dynamically parsed and loaded into LLM prompts at runtime by `dan-api/src/services/agent/skills/SkillService.js`.
2. **Development-time Coding Agent Skills**: Stored in `dan_ai/.agents/skills/` for AI pair programmers and human engineers.

## 2. When to Use

Use this skill when:
- Creating or editing runtime SOP skills loaded by `dan-api` agent workflows.
- Updating or maintaining project-local developer skills under `dan_ai/.agents/skills/`.
- Working with frontmatter metadata, section parsing, or `SkillLoaderTool`.
- Debugging why a runtime skill is not loaded or indexed by `SkillService`.

## 3. Project Scope

- **Runtime Agent Skills Directory**: `dan_ai/dan-api/skills/` (or path configured in `DAN_AGENT_SKILLS_DIR`).
  - Active packages: `capability-router`, `code-review`, `five-coding-standards`, `learning-evaluation-default`, `learning-ielts`, `learning-quiz`, `learning-reading`, `learning-speaking`, `learning-tech-question`, `learning-vocabulary`, `learning-writing`, `market-analysis`, `openclaw-orchestration`, `reusable-architecture`, `schedule-intent`.
- **Runtime Skill Service**: `dan_ai/dan-api/src/services/agent/skills/SkillService.js`
- **Runtime Tool**: `dan_ai/dan-api/src/services/agent/tools/SkillLoaderTool.js`
- **Developer Skills Directory**: `dan_ai/.agents/skills/`

## 4. Source of Truth

- `dan-api/src/services/agent/skills/SkillService.js`
- `dan-api/src/services/agent/tools/SkillLoaderTool.js`

## 5. Verified Architecture

### Dual-Layer Distinction

```text
┌─────────────────────────────────────────────────────────────┐
│ 1. Developer / Coding Agent Skills                          │
│    Location: dan_ai/.agents/skills/                         │
│    Consumers: Claude, Gemini, Antigravity, Human Engineers  │
│    Format: SKILL.md with frontmatter (name, description)     │
└─────────────────────────────────────────────────────────────┘
                               ▲
                               │ Isolated
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ 2. Runtime Application Skills                               │
│    Location: dan_ai/dan-api/skills/                         │
│    Consumers: Dan AI ReAct Engine, SkillLoaderTool, End-users│
│    Parser: SkillService.js singleton                        │
└─────────────────────────────────────────────────────────────┘
```

### Runtime Skill Package Format
Each runtime skill in `dan-api/skills/<skill-name>/SKILL.md` must adhere to:

```markdown
---
name: skill-identifier
description: Plain text summary of capability
version: 1.0.0
author: Dan AI Team
tags: [learning, quiz, evaluation]
---

# Skill Title

## Objective
Context and goal description.

## Instructions
Step-by-step SOP instructions for the LLM.

## Constraints
What the agent must not do.
```

### SkillService Capabilities
`SkillService.getInstance()` provides:
1. `reloadSkills()`: Scans `skills/` directory on boot and caches parsed records.
2. `parseFrontmatter(rawContent)`: Extracts YAML frontmatter without external dependencies.
3. `parseSections(body)`: Automatically parses markdown `## Header` sections into slugified dictionary keys (`sections['objective']`, `sections['instructions']`).
4. `renderTemplate(template, variables)`: Interpolates `{{key}}` placeholders at runtime.
5. `listSkills()`: Returns lightweight metadata array for agent tool introspection.
6. `getSkill(name)`: Returns full instructions content for execution.

## 6. Coding Conventions

1. **Self-Contained Packages**: Each skill in `dan-api/skills/` must be a dedicated folder containing `SKILL.md`.
2. **Standard YAML Frontmatter**: Always specify `name` and `description`.
3. **Template Variables**: Use `{{variableName}}` syntax when runtime context must be interpolated.
4. **No Code Execution**: Skills are declarative text SOPs; procedural logic belongs in `src/services/`.

## 7. Workflow

### To Add a New Runtime Skill:
1. Create directory `dan-api/skills/<new-skill>/`.
2. Add `SKILL.md` with valid frontmatter and markdown sections.
3. Call `SkillService.getInstance().reloadSkills()` or restart the server.
4. Verify discovery via `SkillLoaderTool.execute({ skillName: '<new-skill>' })`.

### To Add a New Developer Skill:
1. Create directory `dan_ai/.agents/skills/<skill-name>/`.
2. Add `SKILL.md` with standard Antigravity frontmatter.
3. Update `dan_ai/.agents/skills/my-skill/SKILL.md` table.

## 8. Constraints

- Do not mix runtime skills (`dan-api/skills/`) with developer skills (`.agents/skills/`).
- Never store sensitive secrets or environment variables in markdown skill files.

