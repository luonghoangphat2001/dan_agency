---
name: workspace-task-template-workflow-repro
description: Generic workflow-reproduction template for tasks across DAN, OpenClaw, and HP Dev Web / hpdevdemo. Use when the request is about bug reproduction, expected vs actual, and capturing evidence before fixing.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# Workspace Task Template — Repro Workflow Only (NO CODE)

Use this template when the task is a bug or issue report and the workflow must be reproduced before any fix.

## Goal

- Capture the real workflow.
- Write clear reproduction steps.
- Record expected vs actual.
- Collect evidence before changing code.

## Required Output

- Entry point
- Preconditions
- Repro steps
- Expected result
- Actual result
- Repro rate
- Network or log evidence
- UI state
- Missing information, if any

## Workflow

1. Identify the codebase first.
2. Read the matching project router.
3. Reproduce the workflow from the source of truth.
4. Capture the minimal evidence needed to explain the bug.
5. Stop before implementing a fix.
