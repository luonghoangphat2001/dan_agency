---
name: dan-ai-agent-development
description: Guidelines and patterns for extending Dan AI agents, ReAct loops, tool definitions, tool registration, and AI model providers in dan-api. Use when adding tools, modifying agent logic, or integrating LLM providers.
---

# Dan AI — Agent Development & ReAct Architecture

## 1. Purpose

Standardizes how AI agents, tools, prompt orchestration, and LLM model providers are developed, registered, and executed inside `dan-api`.

## 2. When to Use

Use this skill when:
- Creating or updating tools for the autonomous agent.
- Modifying the ReAct execution loop (`Thought -> Action -> Observation -> Final Synthesis`).
- Configuring or adding LLM model providers (Gemini, Claude, GPT-4o, Cloudflare).
- Integrating agent state logging and scratchpad persistence in MySQL.

## 3. Project Scope

Target directory: `dan_ai/dan-api/`
- ReAct Core: `src/services/agent/core/`
  - `ReActEngine.js`: Main execution loop with self-healing error recovery, planning, and self-reflection.
  - `ToolRegistry.js`: Registration and discovery of tools.
  - `BaseTool.js`: Abstract base tool class.
  - `ToolAdapter.js`: Adapts tools into model-compatible JSON schemas.
- Built-in Agent Tools: `src/services/agent/tools/`
  - `MySQLQueryTool.js`: Read-only/safe database querying.
  - `WebCrawlTool.js` & `WebSearchTool.js`: Web interaction.
  - `WorkspaceFileTool.js` & `WorkspaceCommandTool.js`: Sandbox filesystem and command execution.
  - `SkillLoaderTool.js`: Dynamic runtime SOP/Skill loading.
  - `DiscordNotifyTool.js` & `TelegramNotifyTool.js`: Notifications.
  - `ExecutiveReportTool.js`: Structured reporting.
  - `SaveMemoryTool.js` & `RecallMemoryTool.js`: Agent memory retrieval and storage.
- AI Provider Layer: `src/services/ai/`
  - `AIFactory.js`: Factory returning provider instances based on configuration.
  - `ProviderCatalog.js`: Enumerable list of active providers.
  - `ClaudeProvider.js`, `GeminiProvider.js`, `ChatGPTProvider.js`, `CloudflareProvider.js`.

## 4. Source of Truth

- `dan-api/src/services/agent/core/ReActEngine.js`
- `dan-api/src/services/agent/core/BaseTool.js`
- `dan-api/src/services/agent/core/ToolRegistry.js`
- `dan-api/src/services/ai/AIFactory.js`
- `dan-api/src/enums/ai-provider.enum.js`

## 5. Verified Architecture

```text
User Request
     │
     ▼
AgentService / ChatController
     │
     ▼
ReActEngine ────────────► StateRepository (Scratchpad in MySQL)
     │
     ├──► AIProvider (via AIFactory: Claude / Gemini / GPT-4o)
     │
     └──► ToolRegistry ──► BaseTool implementations
                                ├── MySQLQueryTool
                                ├── WebCrawlTool / OpenClawScraperTool
                                ├── SkillLoaderTool
                                └── Notification Tools
```

### Tool Creation Contract
Every tool must inherit from `BaseTool`:
```javascript
const BaseTool = require('@services/agent/core/BaseTool');

class CustomTool extends BaseTool {
  constructor() {
    super({
      name: 'custom_tool',
      description: 'Executes a specific domain action.',
      parameters: {
        type: 'object',
        properties: {
          inputField: { type: 'string', description: 'Input description' }
        },
        required: ['inputField']
      }
    });
  }

  async execute({ inputField }, context = {}) {
    // 1. Validate inputs
    // 2. Perform safe business action
    // 3. Return serialized JSON or string observation
    return { success: true, result: '...' };
  }
}

module.exports = CustomTool;
```

### ReAct Loop Configuration
In `dan-api/src/services/agent/core/ReActEngine.js`:
- `maxSteps`: Default 8 steps to prevent runaway loops.
- `enablePlanning`: Generates structured execution steps before tool invocation.
- `enableSelfReflection`: Evaluates observation adequacy before final synthesis.
- `Self-healing`: If a tool throws an error, the error message is placed into the observation scratchpad so the LLM can self-correct in the next step.

## 6. Coding Conventions

1. **Schema Validation**: Define parameter types rigorously in JSON Schema format within tool constructors.
2. **Safe Execution**: Never execute raw destructive SQL in `MySQLQueryTool`.
3. **No Direct Third-Party SDK Leakage**: Always use `AIFactory` instead of importing `@google/genai` or `@anthropic-ai/sdk` directly in business services.
4. **Localization**: Store agent system prompts and user-facing notifications in `src/lang/` JSON dictionaries.

## 7. Workflow

1. Design new tool functionality inheriting from `BaseTool`.
2. Register the tool in `src/services/agent/tools/` and mount it via `ToolRegistry.register()`.
3. If introducing an LLM provider, extend `AIProvider` and register in `AIFactory` and `src/enums/ai-provider.enum.js`.
4. Validate with automated workflow tests in `dan-api/tests/workflows/`.

## 8. Constraints

- Do not expose credentials or API keys in tool observations.
- Keep tool responses bounded in size to prevent LLM context exhaustion.

