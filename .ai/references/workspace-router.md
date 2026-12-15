---
name: workspace-router
description: Workspace-level reference chooser for DAN, OpenClaw, and HP Dev Web / hpdevdemo. Use when the task could belong to more than one codebase or when the repo is not obvious from the request.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# Workspace Router

Use this file when you need to choose the right codebase before reading a project-specific reference.
Use it first for repo onboarding, environment setup, or when the task is not clearly tied to one codebase.

## Pick The Codebase

| Clue | Go To |
| --- | --- |
| Laravel, `routes/onp.php`, `routes/web.php`, B2B, checkout, cart, product, report, notification, admin order | [DAN router](dan-router.md) |
| Node/Express, `server.js`, `/search`, `/fetch`, `/crawl`, `/automate`, Playwright, Serper | [OpenClaw router](openclaw-router.md) |
| WordPress, `wp-admin`, `wp-content/themes/hpthemes`, `wp-content/plugins`, `docker compose up -d`, `hpdevdemo` | [HP Dev Web router](hpdevweb-router.md) |

## Selection Workflow

1. Identify the repo from the task title, file path, URL, or endpoint.
2. Read the matching project router.
3. If the task spans more than one repo, read the second router only after the first is confirmed.
4. Verify in source code, not just the reference notes.

## Common Handoffs

- Analysis-only handoff: `workspace-task-template-ai-analysis-only.md`
- Bug or reproduction handoff: `workspace-task-template-workflow-repro.md`

## Shared Rule

When the repo is still unclear, default to the project router with the strongest concrete clue. Do not guess.
