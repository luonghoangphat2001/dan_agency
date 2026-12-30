<template>
  <div class="p-6 max-w-7xl mx-auto space-y-6 text-slate-100">
    <!-- Header -->
    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-700/60 pb-4">
      <div>
        <h1 class="text-3xl font-bold bg-gradient-to-r from-blue-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
          👑 {{ $translate('manager.ceo_cockpit.title') }}
        </h1>
        <p class="text-sm text-slate-400 mt-1">
          {{ $translate('manager.ceo_cockpit.subtitle') }}
        </p>
      </div>
      <div class="flex gap-3">
        <button
          @click="fetchDailyBrief"
          :disabled="loading"
          class="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 font-medium rounded-xl shadow-lg transition-all flex items-center gap-2"
        >
          <i class="fas fa-bolt" :class="{ 'fa-spin': loading }"></i>
          {{ $translate('manager.ceo_cockpit.generate_brief') }}
        </button>
      </div>
    </div>

    <!-- Telemetry Cards -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
      <div class="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-4 rounded-2xl shadow-xl">
        <div class="text-xs font-semibold text-slate-400 uppercase tracking-wider">{{ $translate('manager.ceo_cockpit.card_savings_label') }}</div>
        <div class="text-2xl font-bold text-emerald-400 mt-2">$1,420.50 / mo</div>
        <div class="text-xs text-slate-400 mt-1">{{ $translate('manager.ceo_cockpit.card_savings_sub') }}</div>
      </div>
      <div class="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-4 rounded-2xl shadow-xl">
        <div class="text-xs font-semibold text-slate-400 uppercase tracking-wider">{{ $translate('manager.ceo_cockpit.card_agents_label') }}</div>
        <div class="text-2xl font-bold text-indigo-400 mt-2">{{ $translate('manager.ceo_cockpit.card_agents_value') }}</div>
        <div class="text-xs text-slate-400 mt-1">{{ $translate('manager.ceo_cockpit.card_agents_sub') }}</div>
      </div>
      <div class="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-4 rounded-2xl shadow-xl">
        <div class="text-xs font-semibold text-slate-400 uppercase tracking-wider">{{ $translate('manager.ceo_cockpit.card_rag_label') }}</div>
        <div class="text-2xl font-bold text-purple-400 mt-2">98.4%</div>
        <div class="text-xs text-slate-400 mt-1">{{ $translate('manager.ceo_cockpit.card_rag_sub') }}</div>
      </div>
      <div class="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-4 rounded-2xl shadow-xl">
        <div class="text-xs font-semibold text-slate-400 uppercase tracking-wider">{{ $translate('manager.ceo_cockpit.card_openclaw_label') }}</div>
        <div class="text-2xl font-bold text-blue-400 mt-2">{{ $translate('manager.ceo_cockpit.card_openclaw_value') }}</div>
        <div class="text-xs text-slate-400 mt-1">{{ $translate('manager.ceo_cockpit.card_openclaw_sub') }}</div>
      </div>
    </div>

    <!-- Main Content Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- Left Column: Directive & Thought Trace -->
      <div class="lg:col-span-2 space-y-6">
        <!-- Interactive Executive Directive Runner -->
        <div class="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-5 rounded-2xl shadow-xl space-y-4">
          <h2 class="text-lg font-semibold flex items-center gap-2">
            <i class="fas fa-paper-plane text-blue-400"></i> {{ $translate('manager.ceo_cockpit.directive_title') }}
          </h2>
          <div class="flex gap-2">
            <input
              v-model="userDirective"
              type="text"
              :placeholder="$translate('manager.ceo_cockpit.directive_placeholder')"
              class="flex-1 bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500"
              @keyup.enter="triggerOrchestration"
            />
            <button
              @click="triggerOrchestration"
              :disabled="loading"
              class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 font-medium rounded-xl text-sm transition-all"
            >
              {{ $translate('manager.ceo_cockpit.run_orchestration') }}
            </button>
          </div>
        </div>

        <!-- Task 5.2: Agent Thought Trace Viewer -->
        <div class="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-5 rounded-2xl shadow-xl space-y-4">
          <div class="flex justify-between items-center">
            <h2 class="text-lg font-semibold flex items-center gap-2">
              <i class="fas fa-project-diagram text-purple-400"></i> {{ $translate('manager.ceo_cockpit.trace_title') }}
            </h2>
            <span class="text-xs px-2.5 py-1 rounded-full bg-purple-900/60 border border-purple-700 text-purple-300 font-mono">
              {{ $translate('manager.ceo_cockpit.trace_badge') }}
            </span>
          </div>

          <div v-if="thoughtTrace.length === 0" class="text-center py-8 text-slate-500 text-sm">
            {{ $translate('manager.ceo_cockpit.trace_empty') }}
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="step in thoughtTrace"
              :key="step.step"
              class="p-3.5 bg-slate-900/70 border border-slate-700/70 rounded-xl flex items-start gap-3 transition-all hover:border-slate-600"
            >
              <div class="w-7 h-7 rounded-lg bg-indigo-900/80 text-indigo-300 font-bold flex items-center justify-center text-xs border border-indigo-700">
                {{ step.step }}
              </div>
              <div class="flex-1">
                <div class="flex justify-between items-center">
                  <span class="font-medium text-sm text-indigo-300">{{ step.agent }}</span>
                  <span class="text-xs text-emerald-400 font-mono"><i class="fas fa-check-circle"></i> {{ $translate('manager.ceo_cockpit.step_completed') }}</span>
                </div>
                <p class="text-xs text-slate-300 mt-1 font-mono">{{ step.task }}</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Executive Report Synthesis -->
        <div v-if="finalReport" class="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-5 rounded-2xl shadow-xl space-y-3">
          <h2 class="text-lg font-semibold flex items-center gap-2">
            <i class="fas fa-file-signature text-emerald-400"></i> {{ $translate('manager.ceo_cockpit.synthesis_title') }}
          </h2>
          <div class="p-4 bg-slate-900/90 rounded-xl border border-slate-700 text-sm whitespace-pre-wrap font-mono leading-relaxed text-slate-200">
            {{ finalReport }}
          </div>
        </div>
      </div>

      <!-- Right Column: Task 4.5 Exception Inbox & 1-Click Approval -->
      <div class="space-y-6">
        <div class="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-5 rounded-2xl shadow-xl space-y-4">
          <div class="flex justify-between items-center">
            <h2 class="text-lg font-semibold flex items-center gap-2">
              <i class="fas fa-inbox text-amber-400"></i> {{ $translate('manager.ceo_cockpit.inbox_title') }}
            </h2>
            <span class="text-xs px-2 py-0.5 rounded-full bg-amber-900/60 border border-amber-700 text-amber-300 font-bold">
              {{ exceptions.length }} {{ $translate('manager.ceo_cockpit.inbox_pending') }}
            </span>
          </div>

          <p
            v-if="approvalNotice"
            :role="approvalNotice.isError ? 'alert' : 'status'"
            class="p-3 rounded-lg border text-sm"
            :class="approvalNotice.isError ? 'bg-red-950/40 border-red-800 text-red-300' : 'bg-emerald-950/40 border-emerald-800 text-emerald-300'"
          >
            {{ approvalNotice.text }}
          </p>

          <div v-if="inboxError" role="alert" class="text-center py-6 text-red-300 text-sm">
            {{ inboxError }}
          </div>

          <div v-else-if="exceptions.length === 0" class="text-center py-6 text-slate-500 text-sm">
            {{ $translate('manager.ceo_cockpit.inbox_empty') }}
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="item in exceptions"
              :key="item.id"
              class="p-4 bg-slate-900/80 border border-slate-700/80 rounded-xl space-y-3"
            >
              <div class="flex justify-between items-start">
                <span class="text-xs font-semibold uppercase px-2 py-0.5 rounded bg-red-900/50 text-red-300 border border-red-800">
                  {{ item.severity }}
                </span>
                <span class="text-[11px] text-slate-400 font-mono">{{ item.source }}</span>
              </div>
              <h3 class="font-medium text-sm text-slate-100">{{ item.title }}</h3>
              <dl class="text-xs text-slate-300 space-y-1">
                <div v-for="(value, name) in item.details" :key="name" class="flex gap-2">
                  <dt class="text-slate-400">{{ name }}</dt>
                  <dd class="font-mono break-all">{{ value }}</dd>
                </div>
              </dl>

              <!-- 1-Click Approval Controls -->
              <div class="flex gap-2 pt-2 border-t border-slate-800">
                <button
                  @click="handleApproval(item, ApprovalDecision.APPROVE)"
                  :disabled="isDeciding"
                  class="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold rounded-lg transition-all"
                >
                  <i class="fas fa-check"></i> {{ $translate('manager.ceo_cockpit.approve') }}
                </button>
                <button
                  @click="handleApproval(item, ApprovalDecision.REJECT)"
                  :disabled="isDeciding"
                  class="flex-1 py-1.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold rounded-lg transition-all"
                >
                  <i class="fas fa-times"></i> {{ $translate('manager.ceo_cockpit.reject') }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { api } from '@/api/request';
import { decideApproval, getExceptionInbox } from '@/api/ceo';
import { ApprovalDecision } from '@/enums/approval-decision.enum';
import { translate } from '@/lang';

const APPROVAL_NOTICE_KEYS = {
  [ApprovalDecision.APPROVE]: 'manager.ceo_cockpit.approval_approved',
  [ApprovalDecision.REJECT]: 'manager.ceo_cockpit.approval_rejected',
};

const loading = ref(false);
const userDirective = ref('');
const thoughtTrace = ref([]);
const finalReport = ref('');
const exceptions = ref([]);
const inboxError = ref('');
const approvalNotice = ref(null);
const isDeciding = ref(false);

const fetchDailyBrief = async () => {
  loading.value = true;
  try {
    const { orchestration } = await api.get('/ceo/daily-brief?notify=false');
    if (orchestration) {
      thoughtTrace.value = orchestration.plan_steps || [];
      finalReport.value = orchestration.final_synthesis || '';
    }
  } catch (error) {
    console.error('Failed to fetch daily brief:', error);
  } finally {
    loading.value = false;
  }
};

const triggerOrchestration = async () => {
  if (!userDirective.value) return;
  loading.value = true;
  try {
    const orchestration = await api.post('/ceo/orchestrate', {
      prompt: userDirective.value,
      executiveRole: 'ceo'
    });
    thoughtTrace.value = orchestration.plan_steps || [];
    finalReport.value = orchestration.final_synthesis || '';
  } catch (error) {
    console.error('Failed to run orchestration:', error);
  } finally {
    loading.value = false;
  }
};

/**
 * Text for a failed approval request: a translation for the codes OpenClaw is known to
 * return, otherwise the message sent by the server.
 */
const describeApprovalError = (error) => {
  const errorKey = `manager.ceo_cockpit.approval_errors.${error.code}`;
  const errorText = translate(errorKey);
  return errorText === errorKey ? error.message : errorText;
};

const fetchExceptions = async () => {
  try {
    const { exceptions: pendingItems } = await getExceptionInbox();
    exceptions.value = pendingItems;
    inboxError.value = '';
  } catch (error) {
    console.error('Failed to fetch exception inbox:', error);
    exceptions.value = [];
    inboxError.value = describeApprovalError(error);
  }
};

const handleApproval = async (item, decision) => {
  isDeciding.value = true;
  approvalNotice.value = null;
  try {
    await decideApproval({ approvalId: item.id, decision, decisionVersion: item.decisionVersion });
    approvalNotice.value = { isError: false, text: translate(APPROVAL_NOTICE_KEYS[decision]) };
  } catch (error) {
    console.error('Failed to process approval:', error);
    approvalNotice.value = { isError: true, text: describeApprovalError(error) };
  }
  // Reload in both cases: a refused decision usually means the list on screen is outdated.
  await fetchExceptions();
  isDeciding.value = false;
};

onMounted(() => {
  fetchExceptions();
  fetchDailyBrief();
});
</script>
