<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";

import AppShell from "../components/AppShell.vue";
import { ApiError, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import { formatDateTime } from "../utils/domain";

type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "STATUS_CHANGE"
  | "LOGIN"
  | "UPLOAD";

type AuditEntityType =
  | "USER"
  | "PARTNER"
  | "PRODUCT"
  | "PROCUREMENT_PROCESS"
  | "CONTRACT"
  | "CONTRACT_PARTY"
  | "CONTRACT_PRODUCT"
  | "CONTRACT_AMENDMENT"
  | "DOCUMENT";

type AuditLog = {
  id: string;
  entityType: AuditEntityType;
  entityId: string;
  action: AuditAction;
  userId: string;
  timestamp: string;
  changes?: unknown;
  description?: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "EDITOR" | "VIEWER";
  };
};

const auth = useAuthStore();
const auditLogs = ref<AuditLog[]>([]);
const isLoading = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const selectedLogId = ref<string | null>(null);

const entityTypeOptions: AuditEntityType[] = [
  "USER",
  "PARTNER",
  "PRODUCT",
  "PROCUREMENT_PROCESS",
  "CONTRACT",
  "CONTRACT_PARTY",
  "CONTRACT_PRODUCT",
  "CONTRACT_AMENDMENT",
  "DOCUMENT",
];

const actionOptions: AuditAction[] = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "STATUS_CHANGE",
  "LOGIN",
  "UPLOAD",
];

const filters = reactive({
  search: "",
  entityType: "ALL" as AuditEntityType | "ALL",
  action: "ALL" as AuditAction | "ALL",
  from: "",
  to: "",
});

const isAdmin = computed(() => auth.role === "ADMIN");
const selectedLog = computed(
  () => auditLogs.value.find((item) => item.id === selectedLogId.value) ?? null,
);

const summary = computed(() => ({
  total: auditLogs.value.length,
  logins: auditLogs.value.filter((item) => item.action === "LOGIN").length,
  changes: auditLogs.value.filter((item) => item.action !== "LOGIN").length,
}));

const changePreview = computed(() => {
  if (!selectedLog.value?.changes) {
    return "Nenhum detalhe adicional registrado para este evento.";
  }

  return JSON.stringify(selectedLog.value.changes, null, 2);
});

function setFeedback(message: string, tone: "success" | "error" = "success") {
  feedbackMessage.value = message;
  feedbackTone.value = tone;
}

function labelForAction(action: AuditAction) {
  const labels: Record<AuditAction, string> = {
    CREATE: "Criação",
    UPDATE: "Atualização",
    DELETE: "Exclusão",
    STATUS_CHANGE: "Mudança de status",
    LOGIN: "Login",
    UPLOAD: "Envio",
  };

  return labels[action];
}

function labelForEntityType(entityType: AuditEntityType) {
  const labels: Record<AuditEntityType, string> = {
    USER: "Usuário",
    PARTNER: "Parceiro",
    PRODUCT: "Serviço",
    PROCUREMENT_PROCESS: "Certame",
    CONTRACT: "Contrato",
    CONTRACT_PARTY: "Parte do contrato",
    CONTRACT_PRODUCT: "Serviço do contrato",
    CONTRACT_AMENDMENT: "Termo aditivo",
    DOCUMENT: "Documento",
  };

  return labels[entityType];
}

function clearFilters() {
  filters.search = "";
  filters.entityType = "ALL";
  filters.action = "ALL";
  filters.from = "";
  filters.to = "";
}

async function loadAuditLogs() {
  if (!auth.accessToken || !isAdmin.value) {
    return;
  }

  isLoading.value = true;
  feedbackMessage.value = "";

  try {
    const query = new URLSearchParams();

    if (filters.search.trim()) {
      query.set("search", filters.search.trim());
    }

    if (filters.entityType !== "ALL") {
      query.set("entityType", filters.entityType);
    }

    if (filters.action !== "ALL") {
      query.set("action", filters.action);
    }

    if (filters.from) {
      query.set("from", new Date(filters.from).toISOString());
    }

    if (filters.to) {
      query.set("to", new Date(filters.to).toISOString());
    }

    query.set("limit", "150");

    const path = query.toString() ? `/audit-logs?${query.toString()}` : "/audit-logs";
    auditLogs.value = await apiRequest<AuditLog[]>(path, {
      token: auth.accessToken,
    });

    if (!selectedLogId.value && auditLogs.value.length > 0) {
      selectedLogId.value = auditLogs.value[0].id;
    }

    if (
      selectedLogId.value &&
      !auditLogs.value.some((item) => item.id === selectedLogId.value)
    ) {
      selectedLogId.value = auditLogs.value[0]?.id ?? null;
    }
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível carregar os logs de auditoria.",
      "error",
    );
  } finally {
    isLoading.value = false;
  }
}

onMounted(loadAuditLogs);
</script>

<template>
  <AppShell>
    <section class="panel-card module-hero">
      <div>
        <p class="users-section-label">Auditoria</p>
        <h4>Rastreabilidade de eventos administrativos e operacionais</h4>
        <span>
          Consulte os principais eventos registrados no sistema para apoiar
          governança, suporte e análise de ocorrências.
        </span>
      </div>
    </section>

    <section v-if="!isAdmin" class="panel-card users-locked">
      <h4>Acesso restrito</h4>
      <span>A auditoria está disponível apenas para administradores.</span>
    </section>

    <template v-else>
      <section class="users-summary-grid">
        <article class="summary-card">
          <p>Eventos exibidos</p>
          <h4>{{ summary.total }}</h4>
          <span>Registros retornados pelos filtros atuais.</span>
        </article>
        <article class="summary-card">
          <p>Logins</p>
          <h4>{{ summary.logins }}</h4>
          <span>Acessos e renovações de sessão visíveis no período.</span>
        </article>
        <article class="summary-card">
          <p>Alterações</p>
          <h4>{{ summary.changes }}</h4>
          <span>Criações, atualizações, exclusões e mudanças de status.</span>
        </article>
      </section>

      <section class="users-layout">
        <article class="panel-card users-table-card">
          <div class="users-table-header">
            <div>
              <p class="users-section-label">Eventos registrados</p>
              <h4>{{ isLoading ? "Carregando..." : `${auditLogs.length} registros` }}</h4>
            </div>

            <div class="users-actions">
              <button class="ghost-button" type="button" @click="clearFilters">
                Limpar filtros
              </button>
              <button class="primary-button" type="button" @click="loadAuditLogs">
                Atualizar
              </button>
            </div>
          </div>

          <div class="users-toolbar audit-toolbar">
            <label class="field users-toolbar__field">
              <span>Buscar</span>
              <input
                v-model="filters.search"
                type="text"
                placeholder="Descrição, nome ou e-mail"
              />
            </label>

            <label class="field users-toolbar__field">
              <span>Entidade</span>
              <select v-model="filters.entityType" class="select-field">
                <option value="ALL">Todas</option>
                <option v-for="entityType in entityTypeOptions" :key="entityType" :value="entityType">
                  {{ labelForEntityType(entityType) }}
                </option>
              </select>
            </label>

            <label class="field users-toolbar__field">
              <span>Ação</span>
              <select v-model="filters.action" class="select-field">
                <option value="ALL">Todas</option>
                <option v-for="action in actionOptions" :key="action" :value="action">
                  {{ labelForAction(action) }}
                </option>
              </select>
            </label>

            <label class="field users-toolbar__field">
              <span>De</span>
              <input v-model="filters.from" type="datetime-local" />
            </label>

            <label class="field users-toolbar__field">
              <span>Até</span>
              <input v-model="filters.to" type="datetime-local" />
            </label>
          </div>

          <div class="users-table-wrap">
            <table class="users-table">
              <thead>
                <tr>
                  <th>Evento</th>
                  <th>Entidade</th>
                  <th>Responsável</th>
                  <th>Quando</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="log in auditLogs" :key="log.id">
                  <td>
                    <strong>{{ labelForAction(log.action) }}</strong>
                    <span>{{ log.description || "Evento sem descrição complementar" }}</span>
                  </td>
                  <td>
                    <strong>{{ labelForEntityType(log.entityType) }}</strong>
                    <span>{{ log.entityId }}</span>
                  </td>
                  <td>
                    <strong>{{ log.user.name }}</strong>
                    <span>{{ log.user.email }}</span>
                  </td>
                  <td>{{ formatDateTime(log.timestamp) }}</td>
                  <td class="users-actions">
                    <button class="table-action" type="button" @click="selectedLogId = log.id">
                      Detalhar
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>

            <div v-if="!isLoading && auditLogs.length === 0" class="users-empty-state">
              Nenhum evento encontrado com os filtros atuais.
            </div>
          </div>
        </article>

        <aside class="panel-card users-form-card">
          <div class="panel-card__header">
            <p class="users-section-label">Detalhe do evento</p>
            <h4>
              {{
                selectedLog
                  ? `${labelForAction(selectedLog.action)} em ${labelForEntityType(selectedLog.entityType)}`
                  : "Selecione um evento"
              }}
            </h4>
            <span>
              {{
                selectedLog
                  ? "Use este painel para entender o contexto e os dados registrados no log."
                  : "Escolha um registro na lista para visualizar os detalhes armazenados."
              }}
            </span>
          </div>

          <p
            v-if="feedbackMessage"
            class="feedback users-feedback"
            :class="feedbackTone === 'error' ? 'feedback--error' : 'feedback--success'"
          >
            {{ feedbackMessage }}
          </p>

          <div v-if="selectedLog" class="detail-list">
            <div>
              <strong>Descrição</strong>
              <span>{{ selectedLog.description || "Sem descrição complementar." }}</span>
            </div>
            <div>
              <strong>Responsável</strong>
              <span>{{ selectedLog.user.name }} ({{ selectedLog.user.email }})</span>
            </div>
            <div>
              <strong>Quando</strong>
              <span>{{ formatDateTime(selectedLog.timestamp) }}</span>
            </div>
            <div>
              <strong>Entidade</strong>
              <span>{{ labelForEntityType(selectedLog.entityType) }} • {{ selectedLog.entityId }}</span>
            </div>
          </div>

          <div class="side-note-card">
            <p class="users-section-label">Dados registrados</p>
            <pre class="audit-json">{{ changePreview }}</pre>
          </div>
        </aside>
      </section>
    </template>
  </AppShell>
</template>
