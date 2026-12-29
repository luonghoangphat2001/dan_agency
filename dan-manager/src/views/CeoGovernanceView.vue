<template>
  <div class="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <i class="fa-solid fa-shield-halved text-amber-500"></i>
          <span>{{ $translate('manager.ceo_governance.title') }}</span>
        </h1>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">
          {{ $translate('manager.ceo_governance.subtitle') }}
        </p>
      </div>
      <button
        @click="loadGovernance"
        :disabled="loading"
        type="button"
        class="px-3.5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition flex items-center gap-2 self-start"
      >
        <i class="fa-solid fa-rotate" :class="{ 'fa-spin': loading }"></i>
        <span>{{ $translate('manager.ceo_governance.refresh') }}</span>
      </button>
    </div>

    <!-- Alert banner -->
    <div
      v-if="message"
      :class="messageType === 'error'
        ? 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
        : 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'"
      class="px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between"
    >
      <span>{{ message }}</span>
      <button @click="message = ''" type="button" class="text-xs opacity-70 hover:opacity-100">✕</button>
    </div>

    <!-- Live Integration Status -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{{ $translate('manager.ceo_governance.status_orchestrator') }}</div>
        <div class="mt-2 flex items-center gap-2">
          <span
            class="w-2.5 h-2.5 rounded-full"
            :class="integration?.openclawStatus === 'UP' ? 'bg-emerald-500' : 'bg-red-500'"
          ></span>
          <span class="text-lg font-bold" :class="integration?.openclawStatus === 'UP' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'">
            {{ integration?.openclawStatus || 'OFFLINE' }}
          </span>
        </div>
      </div>

      <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{{ $translate('manager.ceo_governance.status_gate') }}</div>
        <div class="mt-2 flex items-center gap-2">
          <span
            class="w-2.5 h-2.5 rounded-full"
            :class="integration?.productionEnabled ? 'bg-emerald-500' : 'bg-amber-500'"
          ></span>
          <span class="text-lg font-bold" :class="integration?.productionEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'">
            {{ integration?.productionEnabled ? 'ON' : 'LOCKED' }}
          </span>
        </div>
      </div>

      <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{{ $translate('manager.ceo_governance.status_ecommerce') }}</div>
        <div class="mt-2 flex items-center gap-2">
          <span
            class="w-2.5 h-2.5 rounded-full"
            :class="isEcommerceHealthy ? 'bg-emerald-500' : 'bg-amber-500'"
          ></span>
          <span class="text-lg font-bold" :class="isEcommerceHealthy ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'">
            {{ integration?.companyDashboard?.status || 'NOT_CONFIGURED' }}
          </span>
        </div>
        <div v-if="integration?.companyDashboard?.baseUrl" class="text-[11px] text-gray-500 dark:text-gray-400 truncate mt-1">
          {{ integration.companyDashboard.baseUrl }}
        </div>
      </div>
    </div>

    <!-- Section 1: Domain Management -->
    <section class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div class="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <div>
          <h2 class="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <i class="fa-solid fa-globe text-indigo-500"></i>
            <span>{{ $translate('manager.ceo_governance.domains_title') }}</span>
          </h2>
          <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {{ $translate('manager.ceo_governance.domains_subtitle') }}
          </p>
        </div>
      </div>

      <form @submit.prevent="saveDomains" class="p-5 space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div v-for="field in domainFields" :key="field.key">
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
              {{ $translate(field.labelKey) }}
            </label>
            <input
              v-model="domains[field.key]"
              type="url"
              required
              :placeholder="field.placeholder"
              class="w-full px-3 py-2 rounded-lg text-sm bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
        </div>

        <div class="flex justify-end pt-2">
          <button
            type="submit"
            :disabled="savingDomains"
            class="px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition flex items-center gap-2"
          >
            <i class="fa-solid fa-floppy-disk"></i>
            <span>{{ savingDomains ? $translate('manager.ceo_governance.saving') : $translate('manager.ceo_governance.save_domains') }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Section 2: CEO Role & Discord Agent Access Delegation -->
    <section class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div class="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
        <h2 class="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <i class="fa-solid fa-crown text-amber-500"></i>
          <span>{{ $translate('manager.ceo_governance.roles_title') }}</span>
        </h2>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          {{ $translate('manager.ceo_governance.roles_subtitle') }}
        </p>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="text-xs uppercase bg-gray-50 dark:bg-gray-900/60 text-gray-500 dark:text-gray-400">
            <tr>
              <th class="px-4 py-3">{{ $translate('manager.ceo_governance.col_username') }}</th>
              <th class="px-4 py-3">{{ $translate('manager.ceo_governance.col_discord_id') }}</th>
              <th class="px-4 py-3">{{ $translate('manager.ceo_governance.col_change_role') }}</th>
              <th class="px-4 py-3">{{ $translate('manager.ceo_governance.col_agent_access') }}</th>
              <th class="px-4 py-3 text-right">{{ $translate('manager.ceo_governance.col_action') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
            <tr v-for="u in users" :key="u.username" class="hover:bg-gray-50 dark:hover:bg-gray-700/30 align-top">
              <td class="px-4 py-3.5">
                <div class="font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <span>{{ u.username }}</span>
                  <span v-if="u.username === authStore.username" class="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">{{ $translate('manager.ceo_governance.badge_you') }}</span>
                </div>
                <span
                  class="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                  :class="roleBadgeClass(u.role)"
                >
                  {{ u.role }}
                </span>
              </td>
              <td class="px-4 py-3.5 min-w-[200px]">
                <input
                  v-model.trim="pendingAccess[u.username].discordId"
                  type="text"
                  inputmode="numeric"
                  :placeholder="$translate('manager.ceo_governance.discord_id_placeholder')"
                  class="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <p v-if="!pendingAccess[u.username]?.discordId" class="text-[10px] text-gray-400 mt-1">
                  {{ $translate('manager.ceo_governance.discord_required_hint') }}
                </p>
              </td>
              <td class="px-4 py-3.5">
                <select
                  v-model="pendingAccess[u.username].role"
                  class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white"
                >
                  <option value="ceo">{{ $translate('manager.ceo_governance.role_ceo') }}</option>
                  <option value="admin">Admin</option>
                  <option value="user">User</option>
                  <option value="student">Student</option>
                </select>
              </td>
              <td class="px-4 py-3.5 min-w-[260px]">
                <div v-if="pendingAccess[u.username]?.role === 'ceo'" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                  <i class="fa-solid fa-crown text-[11px]"></i>
                  <span>{{ $translate('manager.ceo_governance.all_agents_ceo') }}</span>
                </div>
                <div v-else class="flex flex-wrap gap-1.5">
                  <button
                    v-for="agent in availableAgents"
                    :key="`${u.username}-${agent.agentId}`"
                    type="button"
                    @click="toggleUserAgent(u.username, agent.agentId)"
                    class="px-2 py-1 rounded-lg text-[11px] font-medium border transition flex items-center gap-1"
                    :class="hasAgentSelected(u.username, agent.agentId)
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:border-indigo-400'"
                  >
                    <i :class="hasAgentSelected(u.username, agent.agentId) ? 'fa-solid fa-check text-[10px]' : 'fa-solid fa-plus text-[10px] opacity-60'"></i>
                    <span>{{ agent.displayName }}</span>
                  </button>
                </div>
              </td>
              <td class="px-4 py-3.5 text-right whitespace-nowrap">
                <button
                  @click="saveUserAccess(u)"
                  :disabled="savingRole === u.username || !isUserAccessDirty(u)"
                  type="button"
                  class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white transition"
                >
                  {{ savingRole === u.username ? $translate('manager.ceo_governance.saving') : $translate('manager.ceo_governance.update_role') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Section 3: Discord / Telegram / OpenClaw CEO Actor IDs -->
    <section class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div class="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
        <h2 class="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <i class="fa-brands fa-discord text-indigo-500"></i>
          <span>{{ $translate('manager.ceo_governance.actors_title') }}</span>
        </h2>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          {{ $translate('manager.ceo_governance.actors_subtitle') }}
        </p>
      </div>

      <form @submit.prevent="saveActors" class="p-5 space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
              CEO Discord User IDs
            </label>
            <input
              v-model="actors.ceoDiscordUserIds"
              type="text"
              placeholder="1383017673843015730, ..."
              class="w-full px-3 py-2 rounded-lg text-sm font-mono bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
              CEO Telegram User IDs
            </label>
            <input
              v-model="actors.ceoTelegramUserIds"
              type="text"
              placeholder="123456789, ..."
              class="w-full px-3 py-2 rounded-lg text-sm font-mono bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
              CEO Dashboard Actor IDs
            </label>
            <input
              v-model="actors.ceoDashboardActorIds"
              type="text"
              placeholder="ceo-dashboard"
              class="w-full px-3 py-2 rounded-lg text-sm font-mono bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white"
            />
          </div>
        </div>

        <div class="flex justify-end pt-2">
          <button
            type="submit"
            :disabled="savingActors"
            class="px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white transition flex items-center gap-2"
          >
            <i class="fa-solid fa-user-shield"></i>
            <span>{{ savingActors ? $translate('manager.ceo_governance.saving') : $translate('manager.ceo_governance.save_actors') }}</span>
          </button>
        </div>
      </form>
    </section>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useI18n } from '@/lang';
import {
  getCeoGovernance,
  updateCeoDomains,
  updateCeoUserAccess,
  updateCeoActors,
} from '@/api/ceo';

const authStore = useAuthStore();
const { t } = useI18n();

const loading = ref(false);
const savingDomains = ref(false);
const savingActors = ref(false);
const savingRole = ref('');
const message = ref('');
const messageType = ref('success');

const integration = ref(null);
const users = ref([]);
const availableAgents = ref([]);
const pendingAccess = reactive({});

const domains = reactive({
  ecommerceApiUrl: '',
  ecommerceDashboardUrl: '',
  openClawUrl: '',
  managerUrl: '',
  apiUrl: '',
  learningUrl: '',
});

const actors = reactive({
  ceoDiscordUserIds: '',
  ceoTelegramUserIds: '',
  ceoDashboardActorIds: '',
});

const domainFields = [
  { key: 'ecommerceApiUrl', labelKey: 'manager.ceo_governance.domain_ecommerce_api', placeholder: 'https://ecm.playerhub.io.vn' },
  { key: 'ecommerceDashboardUrl', labelKey: 'manager.ceo_governance.domain_ecommerce_dashboard', placeholder: 'https://ecm.playerhub.io.vn/dashboard' },
  { key: 'openClawUrl', labelKey: 'manager.ceo_governance.domain_openclaw', placeholder: 'https://openclaw.playerhub.io.vn' },
  { key: 'managerUrl', labelKey: 'manager.ceo_governance.domain_manager', placeholder: 'https://aichat.playerhub.io.vn' },
  { key: 'apiUrl', labelKey: 'manager.ceo_governance.domain_api', placeholder: 'https://api.playerhub.io.vn' },
  { key: 'learningUrl', labelKey: 'manager.ceo_governance.domain_learning', placeholder: 'https://aichat.playerhub.io.vn' },
];

const isEcommerceHealthy = computed(() => {
  const st = String(integration.value?.companyDashboard?.status || '').toUpperCase();
  return st === 'UP' || st === 'CONNECTED' || st === 'OK' || st === 'HEALTHY';
});

const roleBadgeClass = (role) => {
  if (role === 'ceo') return 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300';
  if (role === 'admin') return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300';
  if (role === 'student') return 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-300';
  return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300';
};

const showAlert = (text, type = 'success') => {
  message.value = text;
  messageType.value = type;
};

const syncPendingAccess = (userList) => {
  for (const u of userList) {
    pendingAccess[u.username] = {
      role: u.role || 'user',
      discordId: u.discord_id || '',
      allowedAgents: Array.isArray(u.allowed_agents) ? [...u.allowed_agents] : [],
    };
  }
};

const hasAgentSelected = (username, agentId) =>
  Boolean(pendingAccess[username]?.allowedAgents?.includes(agentId));

const toggleUserAgent = (username, agentId) => {
  if (!pendingAccess[username]) return;
  const list = pendingAccess[username].allowedAgents;
  const idx = list.indexOf(agentId);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.push(agentId);
  }
};

const isUserAccessDirty = (user) => {
  const draft = pendingAccess[user.username];
  if (!draft) return false;
  if (draft.role !== user.role) return true;
  if ((draft.discordId || '') !== (user.discord_id || '')) return true;
  const currentAgents = [...(user.allowed_agents || [])].sort().join(',');
  const draftAgents = [...(draft.allowedAgents || [])].sort().join(',');
  return currentAgents !== draftAgents;
};

const loadGovernance = async () => {
  loading.value = true;
  try {
    const res = await getCeoGovernance();
    const payload = res?.data || res || {};
    Object.assign(domains, payload.domains || {});
    Object.assign(actors, payload.actors || {});
    integration.value = payload.integration || null;
    availableAgents.value = Array.isArray(payload.availableAgents) ? payload.availableAgents : [];
    users.value = payload.users || [];
    syncPendingAccess(users.value);
  } catch (err) {
    showAlert(err?.response?.data?.message || err.message || t('manager.ceo_governance.msg_load_error'), 'error');
  } finally {
    loading.value = false;
  }
};

const saveDomains = async () => {
  savingDomains.value = true;
  try {
    await updateCeoDomains({ ...domains });
    showAlert(t('manager.ceo_governance.msg_domains_saved'));
    await loadGovernance();
  } catch (err) {
    showAlert(err?.response?.data?.message || err.message || t('manager.ceo_governance.msg_domains_error'), 'error');
  } finally {
    savingDomains.value = false;
  }
};

const saveUserAccess = async (user) => {
  const username = user.username;
  const draft = pendingAccess[username];
  if (!draft) return;

  savingRole.value = username;
  try {
    const res = await updateCeoUserAccess(username, {
      role: draft.role,
      discordId: draft.discordId || '',
      allowedAgents: draft.allowedAgents || [],
    });
    const payload = res?.data || res || {};
    if (Array.isArray(payload.users)) {
      users.value = payload.users;
      syncPendingAccess(users.value);
    }
    showAlert(res?.message || `Updated Discord & agent access for ${username}.`);
  } catch (err) {
    showAlert(err?.response?.data?.message || err.message || t('manager.ceo_governance.msg_role_error'), 'error');
  } finally {
    savingRole.value = '';
  }
};

const saveActors = async () => {
  savingActors.value = true;
  try {
    await updateCeoActors({ ...actors });
    showAlert(t('manager.ceo_governance.msg_actors_saved'));
  } catch (err) {
    showAlert(err?.response?.data?.message || err.message || t('manager.ceo_governance.msg_actors_error'), 'error');
  } finally {
    savingActors.value = false;
  }
};

onMounted(loadGovernance);
</script>
