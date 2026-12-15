---
name: workspace-router
description: Shared workspace router for GPT/Codex, Gemini, Claude, and other agents. Use when selecting the right codebase and reference set for DAN (Laravel ONP), OpenClaw (Node microservice), or HP Dev Web / hpdevdemo (WordPress theme and plugin work), including repo agent entrypoint alignment across `.ai`, `.agents`, `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md`.
---

# Workspace Router

Use this file as the canonical workspace router and source map for repo agent instructions.

Keep context small: pick the smallest reference that matches the task, then inspect source code with `rg`.

## Source Map

- `.ai/` is the canonical shared source for all agents in this workspace.
- `.agents/skills/my-skill/` is the thin Codex adapter that points back to `.ai/`.
- `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md` are entrypoint wrappers that point back to `.ai/`.
- Do not duplicate references, assets, or scripts across those locations.

---

## Choose A Codebase

| Clue | Read first |
| --- | --- |
| Repo onboarding, environment setup, codebase selection, ambiguous workspace task | `.ai/references/workspace-router.md` |
| Laravel, `routes/onp.php`, `routes/web.php`, B2B, checkout, cart, product, report, notification, admin order | `.ai/references/dan-router.md` |
| Node/Express, `server.js`, `/search`, `/fetch`, `/crawl`, `/automate`, Playwright, Serper | `.ai/references/openclaw-router.md` |
| WordPress, `wp-admin`, `wp-content/themes/hpthemes`, `wp-content/plugins`, `docker compose up -d`, `hpdevdemo` | `.ai/references/hpdevweb-router.md` |

If the task is about repo selection itself or the clue is still ambiguous, read `.ai/references/workspace-router.md` first.

---

## Strict Usage Rules

- Before any task, open the project-specific router first to confirm workflow, expected vs actual, and the report format.
- **Strict Coding Standards**: NEVER use relative paths (`./`, `../`). ALWAYS use namespace aliases (`@models`, `@enums`, `@services`, `@controllers`, `@utils`, `@config`, `@lang`). Extracted values MUST be frozen Enums (`@enums/`). NO hardcoded text in business logic (MUST use JSON / `@lang`).
- Open one targeted reference first; open a second only when the code path crosses modules.
- If the request names a route, controller, table, file, endpoint, or testcase, use that clue before reading references.
- If the module is unclear, run `.ai/scripts/select-reference.sh "<request>"`.
- Use `.ai/references/dan-router.md` for DAN navigation, `.ai/references/openclaw-router.md` for OpenClaw navigation, and `.ai/references/hpdevweb-router.md` for HP Dev Web navigation.
- Use the project-specific coding principles or workflow notes when the request is about implementation style, reuse, refactor, no-assumption rules, or Mid-Senior coding approach.
- Use `.ai/assets/` only when producing an output artifact such as a test-result note.
- Prefer code reality over reference notes. Verify with `rg`, route files, controllers, models, views, DB/schema, and runtime output where relevant.
- Do not assume, infer, or invent routes, APIs, tables, columns, services, relationships, or business rules. Mark unknowns as missing information until verified in code.
- Unless the user explicitly asks otherwise, report back in Vietnamese.

## Agent Entrypoints

If you are editing agent instructions, update in this order:

1. `.ai/SKILL.md`
2. `.agents/skills/my-skill/SKILL.md`
3. `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`

If you add a new reusable note, place it under `.ai/references/`. If you add an output helper, place it under `.ai/scripts/` or `.ai/assets/` as appropriate.

---

## Reference Selector

| Task clue | Open |
| --- | --- |
| DAN coding principles, implementation style, reuse, no assumption | `.ai/references/dan-coding-principles.md` |
| Namespace aliases (@models, @enums, @services), Enums, JSON localization, no relative imports | `.ai/references/namespace-enum-json-standards.md` |
| DAN source basics, repo setup, local/prod database, git, login flow, permission foundations | `.ai/references/dan-source-basics.md` |
| DAN member auth, manager login, social login, Kakao/Naver/Zoho | `.ai/references/dan-auth.md` |
| DAN role, permission, RBAC, authorize, policy, gate | `.ai/references/dan-user-role.md` |
| DAN B2B, merchant, organization, company account, member management | `.ai/references/dan-b2b-skill-test.md` |
| DAN franchise, affiliate company, affiliated_id, g_com_seq | `.ai/references/dan-franchise.md` |
| DAN cart, basket, add-to-cart, upload design file | `.ai/references/dan-cart.md` |
| DAN product, template, option, pricing calculation | `.ai/references/dan-product.md` |
| DAN prepayment, charge balance, 선입금, wt_deposit, pay_gb='D' | `.ai/references/dan-prepayment.md` |
| DAN order write, checkout, payment, INIpay, deposit | `.ai/references/dan-checkout.md` |
| DAN admin order, manager order list, order state | `.ai/references/dan-admin-order.md` |
| DAN delivery, shipping, Goodsflow, tracking | `.ai/references/dan-delivery.md` |
| DAN SMS, Kakao, notification, Popbill, tax invoice | `.ai/references/dan-notification.md` |
| DAN report, stats, Excel export, Maatwebsite | `.ai/references/dan-report.md` |
| Workspace AI analysis only, client discussion analysis, task-template-ai-analysis-only | `.ai/references/workspace-task-template-ai-analysis-only.md` |
| Workspace bug/issue/task reproduction only, workflow before fix, expected vs actual, task-template-repro-only | `.ai/references/workspace-task-template-workflow-repro.md` |
| DAN AI analysis only, dan-task-template-ai-analysis-only | `.ai/references/dan-task-template-ai-analysis-only.md` |
| DAN bug/issue/task reproduction only, dan-task-template-workflow-repro | `.ai/references/dan-task-template-workflow-repro.md` |
| DAN unknown route/controller/menu mapping | `.ai/references/dan-router.md` |
| OpenClaw router / API workflow / Node microservice | `.ai/references/openclaw-router.md` |
| HP Dev Web / hpdevdemo WordPress theme workflow | `.ai/references/hpdevweb-router.md` |

---

## Workflow

1. Read `.ai/references/workspace-router.md` first when the repo is unclear.
2. Select the matching project router with the table or `.ai/scripts/select-reference.sh`.
3. Read only the selected reference.
4. If the task is about coding style, reuse, or implementation principles, read the project-specific coding/reference file.
5. Locate concrete code with targeted `rg` in `routes/onp.php`, `routes/web.php`, controllers, models, Blade views, and database files.
6. Implement or test the smallest relevant path.
7. Reuse existing functions, helpers, services, components, and query patterns before creating new code.
8. Record blockers with exact route/account/DB evidence instead of broad guesses.
9. If the selected reference is `workspace-task-template-ai-analysis-only.md` or `dan-task-template-ai-analysis-only.md`, stop after analysis/recommended-direction handoff and do not implement code.
10. If the task is investigation-only and the selected reference is `workspace-task-template-workflow-repro.md` or `dan-task-template-workflow-repro.md`, stop after workflow/repro handoff and do not implement code.

---

## Important DAN Paths

```text
routes/onp.php
routes/web.php
app/Http/Controllers/Onp/
app/Http/Controllers/Manager/
resources/onp/views/
resources/views/
database/
```
