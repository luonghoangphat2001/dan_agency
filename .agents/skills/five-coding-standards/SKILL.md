---
name: five-coding-standards
description: Permanent 5 Mandatory Coding Standards for Dan AI Repository Ecosystem
---

# Dan AI Ecosystem — 5 Mandatory Coding Standards

This skill documents the five non-negotiable coding standards enforced across the Dan AI codebase (`dan-api`, `dan-manager`, `dan-learning`):

1. **No Inappropriate Relative Paths**:
   - Always use project-level autoloading, registered module aliases, or root-based imports instead of deep relative path traversals (`../../..`).
   - Maintain each sub-repo's independent import structure and conventions.

2. **Independent Enum Files**:
   - Every fixed-value enum must reside in its own dedicated enum file.
   - Do not group unrelated enums into monolithic files or scatter inline string literals across business logic.

3. **Externalized JSON Rules & AI Skills**:
   - Store test scenarios, fallback data, business policies, and AI prompt configurations in JSON files or designated skills folders (`.agents/skills/`).
   - Never hardcode user-facing texts or business fallbacks inside JavaScript/TypeScript source files.

4. **English Technical Source Code & Documentation**:
   - All source code, variable/class names, technical comments, docstrings, and developer documentation must be written in English.

5. **Permanent Standard Enforcement**:
   - Maintain Dan AI's architecture completely independent of OpenClaw while enforcing these five shared quality standards.
