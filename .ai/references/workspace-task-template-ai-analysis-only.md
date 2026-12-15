---
name: workspace-task-template-ai-analysis-only
description: Generic analysis-only template for tasks across DAN, OpenClaw, and HP Dev Web / hpdevdemo. Use when the user wants analysis, recommended direction, or risk review before implementation.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# Workspace Task Template — AI Analysis Only (NO CODE)

Use this template when the request is analysis-first and the implementation should not start yet.

## Goal

- Understand the request.
- Identify the impacted workspace and repo.
- Separate facts from assumptions.
- Recommend a direction without coding.

## Required Output

- Issue summary
- Affected repo
- Relevant workflow
- Possible causes
- Recommended direction
- Risks
- Test points
- Missing information, if any

## Workflow

1. Identify the codebase first.
2. Read the matching project router.
3. Trace the current workflow from source.
4. Compare expected behavior with observed behavior.
5. Produce a short handoff in Vietnamese unless the user asks otherwise.
