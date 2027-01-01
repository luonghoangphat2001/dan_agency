'use strict';

const localization = require('@lang');
const AiToolName = require('@modules/ai/enums/ai-tool-name.enum');
const AgentId = require('@modules/agent/enums/agent-id.enum');
const WebFallback = require('@modules/agent/enums/agent-web-fallback.enum');
const PiiRedactor = require('@utils/PiiRedactor');
const PendingConfirmationService = require('@modules/ai/services/PendingConfirmationService');
const AgentStateRepository = require('@modules/agent/repositories/AgentStateRepository');
const CapabilityRouter = require('@modules/agent/routing/CapabilityRouter');
const AgentRunTracer = require('@modules/agent/core/AgentRunTracer');
const ConfirmationCommandHandler = require('@modules/agent/core/ConfirmationCommandHandler');
const ActionDispatcher = require('@modules/agent/core/ActionDispatcher');
const CompanyErpExecutor = require('@modules/agent/executors/CompanyErpExecutor');
const OpsOrderExecutor = require('@modules/agent/executors/OpsOrderExecutor');
const CompanyErpWriteExecutor = require('@modules/agent/executors/CompanyErpWriteExecutor');
const { ERP_WRITE_TOOL_RESOURCE, canAccessErpResource } = require('@modules/agent/enums/erp-scope.enum');
const AgentControlExecutor = require('@modules/agent/executors/AgentControlExecutor');
const LogisticsReorderExecutor = require('@modules/agent/executors/LogisticsReorderExecutor');
const ScheduleExecutor = require('@modules/agent/executors/ScheduleExecutor');
const WebExecutor = require('@modules/agent/executors/WebExecutor');
const MemoryExecutor = require('@modules/agent/executors/MemoryExecutor');
const ReviewPolicy = require('@modules/agent/agents/cskh/services/ReviewPolicy');

const MAX_ITERATIONS = 2;
const SECRET_SAVE_INTENT_REGEX = /(?:^|[\s,.;:!?])(?:nhớ|nho|lưu|luu|ghi\s*nhớ|ghi\s*nho|save|remember|store)(?=$|[\s,.;:!?])/i;
const RAW_SECRET_HINT_REGEX = /(?:admin_?password|password|mat\s*khau|mật\s*khẩu|api_?key|secret|token)\s*[:=]\s*\S+|\bsk-[a-z0-9_-]{8,}\b/i;

/**
 * Pure ReAct AgentLoop orchestrator (Modular SOLID).
 * Delegates capability routing, confirmation interception, tool dispatch/formatting,
 * and audit tracing to injected domain collaborators.
 */
class AgentLoop {
  /** @type {import('@modules/ai/interfaces/AIProvider')} */
  #provider;
  /** @type {CapabilityRouter} */
  #capabilityRouter;
  /** @type {ConfirmationCommandHandler} */
  #confirmationHandler;
  /** @type {ActionDispatcher} */
  #dispatcher;
  /** @type {AgentRunTracer} */
  #tracer;

  constructor(
    provider,
    openClawService,
    insightRepo = null,
    schedulerService = null,
    skillService = null,
    {
      confirmationService = PendingConfirmationService.defaultInstance,
      stateRepo = null,
      capabilityRouter = null,
      confirmationHandler = null,
      dispatcher = null,
      tracer = null,
    } = {}
  ) {
    this.#provider = provider;
    this.#capabilityRouter = capabilityRouter || new CapabilityRouter(skillService);
    this.#confirmationHandler = confirmationHandler
      || new ConfirmationCommandHandler({ openClawService, confirmationService });
    this.#dispatcher = dispatcher || new ActionDispatcher([
      new WebExecutor(openClawService),
      new MemoryExecutor(insightRepo),
      new CompanyErpExecutor(openClawService),
      new OpsOrderExecutor(openClawService),
      new CompanyErpWriteExecutor({
        confirmationService,
        confirmationHandler: this.#confirmationHandler,
      }),
      new AgentControlExecutor({
        openClawService,
        confirmationService,
        confirmationHandler: this.#confirmationHandler,
      }),
      new LogisticsReorderExecutor({
        confirmationService,
        confirmationHandler: this.#confirmationHandler,
      }),
      new ScheduleExecutor(schedulerService),
    ]);
    const resolvedStateRepo = stateRepo || (insightRepo?._db ? new AgentStateRepository(insightRepo._db) : null);
    this.#tracer = tracer || new AgentRunTracer(resolvedStateRepo);
  }

  /**
   * Run the ReAct agent loop until a final text response or MAX_ITERATIONS.
   *
   * @param {Array<{role: string, content?: string}>} messages
   * @param {string} systemPrompt
   * @param {object|null} [context=null]
   * @returns {Promise<{ text: string, tokensIn: number, tokensOut: number, runId?: string }>}
   */
  async run(messages, systemPrompt, context = null) {
    const latestPrompt = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    const enrichedContext = context ? { ...context, latestPrompt } : { latestPrompt };
    await this.#tracer.start(latestPrompt, enrichedContext);

    // Deterministic server-side secret-save guard (0ms, never forwards raw secrets to external LLM)
    if (
      SECRET_SAVE_INTENT_REGEX.test(latestPrompt)
      && (PiiRedactor.containsSecret(latestPrompt) || RAW_SECRET_HINT_REGEX.test(latestPrompt))
    ) {
      const denyReply = '🔒 Chính sách bảo mật: Hệ thống từ chối lưu trữ mật khẩu, API key, token hoặc thông tin bí mật vào bộ nhớ.';
      await this.#tracer.complete('success', denyReply, 0, 0);
      return { text: denyReply, tokensIn: 0, tokensOut: 0, runId: this.#tracer.runId };
    }

    const confirmReply = await this.#confirmationHandler.tryHandle(latestPrompt, enrichedContext, this.#tracer);
    if (confirmReply !== null) {
      await this.#tracer.complete('success', confirmReply, 0, 0);
      return { text: confirmReply, tokensIn: 0, tokensOut: 0, runId: this.#tracer.runId };
    }

    const policyReply = ReviewPolicy.policyReply(latestPrompt);
    if (policyReply !== null) {
      await this.#tracer.complete('success', policyReply, 0, 0);
      return { text: policyReply, tokensIn: 0, tokensOut: 0, runId: this.#tracer.runId };
    }

    let current = [...messages];
    let totalIn = 0;
    let totalOut = 0;
    const searchResults = [];
    let searchOnly = true;

    const forcedTools = Array.isArray(context?.forcedAllowedToolNames) ? context.forcedAllowedToolNames : null;
    const allowedToolNames = await this.#capabilityRouter.resolveAllowedTools(
      this.#provider, messages, forcedTools, context?.boundAgentId,
    );

    // Deterministic 0ms RBAC guard for explicit ERP CRUD write intents (never forwards unauthorized writes to LLM)
    if (Array.isArray(allowedToolNames) && allowedToolNames.length === 1) {
      const writeTool = allowedToolNames[0];
      const resource = ERP_WRITE_TOOL_RESOURCE[writeTool];
      if (resource && !canAccessErpResource(enrichedContext, resource)) {
        const denyReply = '🔒 Bạn không có quyền thực hiện thao tác này. Dữ liệu vận hành nội bộ và lệnh điều phối agent chỉ dành cho CEO hoặc thành viên được cấp quyền cho agent tương ứng.';
        await this.#tracer.recordStep({
          toolName: writeTool,
          toolInput: { prompt: latestPrompt },
          toolOutput: JSON.stringify({ ok: false, code: 'permission_denied', resource }),
          durationMs: 0,
        });
        await this.#tracer.complete('success', denyReply, 0, 0);
        return { text: denyReply, tokensIn: 0, tokensOut: 0, runId: this.#tracer.runId };
      }
    }

    const mutatingTools = this.#capabilityRouter.getMutatingTools();
    if (context?.boundAgentId === AgentId.OPS) mutatingTools.push(AiToolName.OPS_ORDER_ANALYZE);

    const exactFeedbackId = ReviewPolicy.feedbackId(latestPrompt);
    if (
      exactFeedbackId
      && Array.isArray(allowedToolNames)
      && allowedToolNames.includes(AiToolName.COMPANY_OPERATIONS)
    ) {
      const toolName = AiToolName.COMPANY_OPERATIONS;
      const args = { section: 'reviews', feedbackId: exactFeedbackId };
      const started = Date.now();
      const content = await this.#dispatcher.execute(toolName, args, enrichedContext);
      await this.#tracer.recordStep({ toolName, toolInput: args, toolOutput: content, durationMs: Date.now() - started });
      const reply = this.#dispatcher.formatCompleted([{ name: toolName, content }], [toolName]);
      const text = PiiRedactor.redactText(reply || localization.t('cskh_review.incomplete', { id: exactFeedbackId }));
      await this.#tracer.complete('success', text, 0, 0);
      return { text, tokensIn: 0, tokensOut: 0, runId: this.#tracer.runId };
    }

    for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
      const isRestricted = Array.isArray(allowedToolNames);
      const roundTools = iter > 0 && isRestricted && allowedToolNames.some((n) => mutatingTools.includes(n))
        ? []
        : allowedToolNames;

      let round;
      try {
        round = await this.#provider.chatWithTools(current, systemPrompt, {
          allowedToolNames: roundTools,
          requireToolCall: iter === 0 && isRestricted && roundTools.length > 0,
        });
      } catch (error) {
        if (searchOnly && searchResults.length) {
          return this.#answerFromSearch(messages, systemPrompt, searchResults, false, totalIn, totalOut);
        }
        throw error;
      }

      totalIn += round.tokensIn || 0;
      totalOut += round.tokensOut || 0;

      if (round.type === 'text') {
        if (typeof round.text !== 'string' || !round.text.trim()) {
          if (searchOnly && searchResults.length) {
            return this.#answerFromSearch(messages, systemPrompt, searchResults, false, totalIn, totalOut);
          }
          throw new Error(localization.t('agent.errors.empty_model_response'));
        }
        return { text: PiiRedactor.redactText(round.text), tokensIn: totalIn, tokensOut: totalOut };
      }

      if (round.type === 'tool_calls') {
        searchOnly = searchOnly && round.toolCalls.every((call) => call.name === AiToolName.WEB_SEARCH);
        console.log(`[AgentLoop] iter=${iter + 1} tools=[${round.toolCalls.map((c) => c.name).join(', ')}]`);

        const toolResults = await Promise.all(
          round.toolCalls.map(async (call) => {
            const tStep = Date.now();
            const content = await this.#dispatcher.execute(call.name, call.args, enrichedContext);
            await this.#tracer.recordStep({
              toolName: call.name,
              toolInput: call.args,
              toolOutput: content,
              durationMs: Date.now() - tStep,
            });
            return { id: call.id, name: call.name, content };
          })
        );

        searchResults.push(...toolResults.filter((r) => r.name === AiToolName.WEB_SEARCH));
        if (
          searchOnly
          && searchResults.length
          && searchResults.every(({ content }) => !Array.isArray(content?.results) || content.results.length === 0)
        ) {
          const searchFallback = await this.#answerFromSearch(messages, systemPrompt, searchResults, true, totalIn, totalOut);
          await this.#tracer.complete('success', searchFallback.text, searchFallback.tokensIn, searchFallback.tokensOut);
          return searchFallback;
        }

        const actionText = this.#dispatcher.formatCompleted(toolResults, mutatingTools);
        if (actionText) {
          const safeActionText = PiiRedactor.redactText(actionText);
          await this.#tracer.complete('success', safeActionText, totalIn, totalOut);
          return { text: safeActionText, tokensIn: totalIn, tokensOut: totalOut, runId: this.#tracer.runId };
        }

        const safeToolResults = toolResults.map((item) => ({
          ...item,
          content: PiiRedactor.redactObject(item.content),
        }));

        current = [
          ...current,
          { role: 'assistant_tool_call', toolCalls: round.toolCalls },
          { role: 'tool_result', results: safeToolResults },
        ];
      }
    }

    return this.#finalizeAfterMaxIterations(current, messages, systemPrompt, searchOnly, searchResults, totalIn, totalOut);
  }

  async #finalizeAfterMaxIterations(current, messages, systemPrompt, searchOnly, searchResults, totalIn, totalOut) {
    console.warn(`[AgentLoop] max iterations (${MAX_ITERATIONS}) reached, forcing final answer`);
    let fallback;
    try {
      fallback = await this.#provider.chatWithTools(
        current,
        systemPrompt + '\n\n' + localization.t('tools.agent_loop.final_synthesis_instruction'),
        { allowedToolNames: [], requireToolCall: false }
      );
    } catch (error) {
      if (searchOnly && searchResults.length) {
        return this.#answerFromSearch(messages, systemPrompt, searchResults, false, totalIn, totalOut);
      }
      throw error;
    }

    if (typeof fallback.text !== 'string' || !fallback.text.trim()) {
      if (searchOnly && searchResults.length) {
        return this.#answerFromSearch(messages, systemPrompt, searchResults, false, totalIn, totalOut);
      }
      throw new Error(localization.t('agent.errors.empty_model_response'));
    }

    return {
      text: PiiRedactor.redactText(fallback.text),
      tokensIn: totalIn + (fallback.tokensIn || 0),
      tokensOut: totalOut + (fallback.tokensOut || 0),
    };
  }

  async #answerFromSearch(messages, systemPrompt, results, unavailable, tokensIn, tokensOut) {
    const instruction = unavailable
      ? localization.t('tools.agent_loop.web_unavailable_instruction')
      : localization.t('tools.agent_loop.web_results_instruction', {
        results: JSON.stringify(results).slice(0, WebFallback.MAX_CONTEXT_CHARS),
      });
    const answer = await this.#provider.chat(messages, `${systemPrompt}\n\n${instruction}`);
    if (typeof answer.text !== 'string' || !answer.text.trim()) {
      throw new Error(localization.t('agent.errors.empty_model_response'));
    }
    return {
      text: unavailable
        ? `${localization.t('tools.web_search.knowledge_notice')}\n\n${answer.text.trim()}`
        : answer.text.trim(),
      tokensIn: tokensIn + (answer.tokensIn || 0),
      tokensOut: tokensOut + (answer.tokensOut || 0),
    };
  }
}

module.exports = AgentLoop;
