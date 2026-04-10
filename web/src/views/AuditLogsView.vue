<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";

import AppShell from "../components/AppShell.vue";
import { ApiError, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import { downloadCsv } from "../utils/csv";
import {
  formatCnpj,
  formatDateTime,
  labelForDocumentType,
  labelForProductCategory,
} from "../utils/domain";
import { canAccessAdminArea } from "../utils/permissions";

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

type SortDirection = "asc" | "desc";
type AuditSortKey = "action" | "entityType" | "user" | "timestamp";

const auth = useAuthStore();
const auditLogs = ref<AuditLog[]>([]);
const isLoading = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const selectedLogId = ref<string | null>(null);
const currentPage = ref(1);
const pageSize = ref(20);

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

const sortState = reactive({
  key: "timestamp" as AuditSortKey,
  direction: "desc" as SortDirection,
});

const isAdmin = computed(() => canAccessAdminArea(auth.role));
const selectedLog = computed(
  () => auditLogs.value.find((item) => item.id === selectedLogId.value) || null,
);

const summary = computed(() => ({
  total: auditLogs.value.length,
  logins: auditLogs.value.filter((item) => item.action === "LOGIN").length,
  changes: auditLogs.value.filter((item) => item.action !== "LOGIN").length,
}));

const sortedAuditLogs = computed(() =>
  [...auditLogs.value].sort((left, right) => {
    const factor = sortState.direction === "asc" ? 1 : -1;

    switch (sortState.key) {
      case "action":
        return factor * left.action.localeCompare(right.action, "pt-BR");
      case "entityType":
        return factor * left.entityType.localeCompare(right.entityType, "pt-BR");
      case "user":
        return factor * left.user.name.localeCompare(right.user.name, "pt-BR");
      case "timestamp":
      default:
        return (
          factor *
          (new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime())
        );
    }
  }),
);

const totalPages = computed(() =>
  Math.max(1, Math.ceil(sortedAuditLogs.value.length / pageSize.value)),
);

const paginatedAuditLogs = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return sortedAuditLogs.value.slice(start, end);
});

const changePreview = computed(() => {
  if (!selectedLog.value?.changes) {
    return "Nenhum detalhe adicional registrado para este evento.";
  }

  return JSON.stringify(selectedLog.value.changes, null, 2);
});

function labelForUserRole(role: AuditLog["user"]["role"]) {
  const labels = {
    ADMIN: "Administrador",
    EDITOR: "Editor",
    VIEWER: "Visualizador",
  } as const;

  return labels[role] || role;
}

function toRecord(value: unknown) {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function firstNonEmptyString(...values: unknown[]) {
  const match = values.find((value) => typeof value === "string" && value.trim());
  return typeof match === "string" ? match : null;
}

function formatAmendmentNumber(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }

  return `A-${String(value).padStart(3, "0")}`;
}

function extractHumanIdentifier(log: AuditLog) {
  const changesRecord = toRecord(log.changes);
  const currentRecord = toRecord(changesRecord?.current);
  const previousRecord = toRecord(changesRecord?.previous);

  return (
    firstNonEmptyString(
      changesRecord?.title,
      changesRecord?.name,
      changesRecord?.number,
      changesRecord?.contractNumber,
      changesRecord?.originalFileName,
      changesRecord?.fileName,
      changesRecord?.replacementOriginalFileName,
      currentRecord?.title,
      currentRecord?.name,
      currentRecord?.number,
      currentRecord?.contractNumber,
      currentRecord?.originalFileName,
      currentRecord?.fileName,
      previousRecord?.title,
      previousRecord?.name,
      previousRecord?.number,
      previousRecord?.contractNumber,
      previousRecord?.originalFileName,
      previousRecord?.fileName,
    ) ||
    formatAmendmentNumber(changesRecord?.amendmentNumber) ||
    formatAmendmentNumber(currentRecord?.amendmentNumber) ||
    formatAmendmentNumber(previousRecord?.amendmentNumber)
  );
}

function extractAuditEntityLabel(log: AuditLog) {
  const changesRecord = toRecord(log.changes);
  const currentRecord = toRecord(changesRecord?.current);
  const previousRecord = toRecord(changesRecord?.previous);

  if (log.entityType === "USER") {
    const directName = firstNonEmptyString(
      changesRecord?.name,
      currentRecord?.name,
      previousRecord?.name,
    );
    const directEmail = firstNonEmptyString(
      changesRecord?.email,
      currentRecord?.email,
      previousRecord?.email,
    );

    return directName || directEmail || log.user.name || log.user.email;
  }

  if (log.entityType === "CONTRACT") {
    return (
      firstNonEmptyString(
        changesRecord?.contractNumber,
        changesRecord?.number,
        currentRecord?.contractNumber,
        currentRecord?.number,
        previousRecord?.contractNumber,
        previousRecord?.number,
      ) || log.entityId
    );
  }

  if (log.entityType === "PROCUREMENT_PROCESS") {
    return (
      firstNonEmptyString(
        changesRecord?.number,
        currentRecord?.number,
        previousRecord?.number,
      ) || log.entityId
    );
  }

  if (log.entityType === "PARTNER") {
    return (
      firstNonEmptyString(
        changesRecord?.name,
        currentRecord?.name,
        previousRecord?.name,
      ) || log.entityId
    );
  }

  if (log.entityType === "PRODUCT") {
    return (
      firstNonEmptyString(
        changesRecord?.name,
        currentRecord?.name,
        previousRecord?.name,
      ) || log.entityId
    );
  }

  if (log.entityType === "DOCUMENT") {
    const type =
      firstNonEmptyString(
        changesRecord?.type,
        currentRecord?.type,
        previousRecord?.type,
      ) ?? "DOCUMENT";

    return labelForDocumentType(type);
  }

  const humanIdentifier = extractHumanIdentifier(log);

  if (humanIdentifier) {
    return humanIdentifier;
  }

  return log.entityId;
}

function extractAuditEntitySecondaryInfo(log: AuditLog) {
  const changesRecord = toRecord(log.changes);
  const currentRecord = toRecord(changesRecord?.current);
  const previousRecord = toRecord(changesRecord?.previous);

  if (log.entityType === "USER") {
    const directEmail = firstNonEmptyString(
      changesRecord?.email,
      currentRecord?.email,
      previousRecord?.email,
    );
    const directRole = firstNonEmptyString(
      changesRecord?.role,
      currentRecord?.role,
      previousRecord?.role,
    );

    const parts = [
      directEmail || log.user.email,
      directRole ? labelForUserRole(directRole as AuditLog["user"]["role"]) : null,
    ].filter(Boolean);

    return parts.join(" • ");
  }

  if (log.entityType === "CONTRACT") {
    return (
      firstNonEmptyString(
        changesRecord?.title,
        currentRecord?.title,
        previousRecord?.title,
      ) || "Sem título cadastrado"
    );
  }

  if (log.entityType === "PROCUREMENT_PROCESS") {
    return (
      firstNonEmptyString(
        changesRecord?.title,
        currentRecord?.title,
        previousRecord?.title,
      ) || "Sem título cadastrado"
    );
  }

  if (log.entityType === "PARTNER") {
    const cnpj = firstNonEmptyString(
      changesRecord?.cnpj,
      currentRecord?.cnpj,
      previousRecord?.cnpj,
    );

    return cnpj ? `CNPJ ${formatCnpj(cnpj)}` : "Sem CNPJ cadastrado";
  }

  if (log.entityType === "PRODUCT") {
    const category = firstNonEmptyString(
      changesRecord?.category,
      currentRecord?.category,
      previousRecord?.category,
    );

    return category ? labelForProductCategory(category) : "Sem categoria cadastrada";
  }

  if (log.entityType === "DOCUMENT") {
    const contractNumber = firstNonEmptyString(
      changesRecord?.contractNumber,
      currentRecord?.contractNumber,
      previousRecord?.contractNumber,
    );

    return contractNumber
      ? `Contrato ${contractNumber}`
      : `${labelForEntityType(log.entityType)} • ${log.entityId}`;
  }

  return `${labelForEntityType(log.entityType)} • ${log.entityId}`;
}

function openLogDetails(logId: string) {
  selectedLogId.value = logId;
}

function closeLogDetails() {
  selectedLogId.value = null;
}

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

  return labels[action] || action;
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

  return labels[entityType] || entityType;
}

function exportAuditLogsCsv() {
  downloadCsv("auditoria.csv", sortedAuditLogs.value, [
    { header: "Quando", value: (log) => formatDateTime(log.timestamp) },
    { header: "Ação", value: (log) => labelForAction(log.action) },
    {
      header: "Objeto da Ação",
      value: (log) =>
        `${extractAuditEntityLabel(log)} (${labelForEntityType(log.entityType)})`,
    },
    {
      header: "Descrição",
      value: (log) => log.description || "Evento sem descrição complementar",
    },
    { header: "Responsável", value: (log) => log.user.name },
    { header: "E-mail", value: (log) => log.user.email },
  ]);
}

function clearFilters() {
  filters.search = "";
  filters.entityType = "ALL";
  filters.action = "ALL";
  filters.from = "";
  filters.to = "";
  currentPage.value = 1;
}

function toggleSort(key: AuditSortKey) {
  if (sortState.key === key) {
    sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    return;
  }

  sortState.key = key;
  sortState.direction = key === "timestamp" ? "desc" : "asc";
}

function sortLabel(key: AuditSortKey, label: string) {
  if (sortState.key !== key) {
    return label;
  }

  return `${label} ${sortState.direction === "asc" ? "↑" : "↓"}`;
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

    query.set("limit", "300");

    const path = query.toString() ? `/audit-logs?${query.toString()}` : "/audit-logs";
    auditLogs.value = await apiRequest<AuditLog[]>(path, {
      token: auth.accessToken,
    });

    if (
      selectedLogId.value &&
      !auditLogs.value.some((item) => item.id === selectedLogId.value)
    ) {
      selectedLogId.value = null;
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

function goToPreviousPage() {
  currentPage.value = Math.max(1, currentPage.value - 1);
}

function goToNextPage() {
  currentPage.value = Math.min(totalPages.value, currentPage.value + 1);
}

watch(
  () => [
    filters.search,
    filters.entityType,
    filters.action,
    filters.from,
    filters.to,
    sortState.key,
    sortState.direction,
    pageSize.value,
  ],
  () => {
    currentPage.value = 1;
  },
);

watch(totalPages, (value) => {
  if (currentPage.value > value) {
    currentPage.value = value;
  }
});

onMounted(loadAuditLogs);
</script>

<template>
  <AppShell>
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

      <section class="users-layout" :class="{ 'users-layout--single': !selectedLog }">
        <article class="panel-card users-table-card">
          <div class="users-table-header">
            <div>
              <p class="users-section-label">Eventos registrados</p>
              <h4>{{ isLoading ? "Carregando..." : `${sortedAuditLogs.length} registros` }}</h4>
            </div>

            <div class="users-actions">
              <button class="ghost-button" type="button" @click="exportAuditLogsCsv">
                Exportar CSV
              </button>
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
              <span>Objeto da ação</span>
              <select v-model="filters.entityType" class="select-field">
                <option value="ALL">Todas</option>
                <option
                  v-for="entityType in entityTypeOptions"
                  :key="entityType"
                  :value="entityType"
                >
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
            <table class="users-table audit-table">
              <thead>
                <tr>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{ 'table-sort-button--active': sortState.key === 'action' }"
                      type="button"
                      @click="toggleSort('action')"
                    >
                      {{ sortLabel("action", "Evento") }}
                    </button>
                  </th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{ 'table-sort-button--active': sortState.key === 'entityType' }"
                      type="button"
                      @click="toggleSort('entityType')"
                    >
                      {{ sortLabel("entityType", "Objeto da ação") }}
                    </button>
                  </th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{ 'table-sort-button--active': sortState.key === 'user' }"
                      type="button"
                      @click="toggleSort('user')"
                    >
                      {{ sortLabel("user", "Responsável") }}
                    </button>
                  </th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{ 'table-sort-button--active': sortState.key === 'timestamp' }"
                      type="button"
                      @click="toggleSort('timestamp')"
                    >
                      {{ sortLabel("timestamp", "Quando") }}
                    </button>
                  </th>
                  <th class="table-actions-header">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="log in paginatedAuditLogs" :key="log.id">
                  <td class="audit-table__event table-stack-cell">
                    <strong>{{ labelForAction(log.action) }}</strong>
                    <span>{{ log.description || "Evento sem descrição complementar" }}</span>
                  </td>
                  <td class="audit-table__entity table-stack-cell">
                    <strong>{{ extractAuditEntityLabel(log) }}</strong>
                    <span>{{ extractAuditEntitySecondaryInfo(log) }}</span>
                  </td>
                  <td class="audit-table__user table-stack-cell">
                    <strong>{{ log.user.name || log.user.email }}</strong>
                    <span>{{ log.user.email }} • {{ labelForUserRole(log.user.role) }}</span>
                  </td>
                  <td class="audit-table__when table-date-cell">
                    <strong>{{ formatDateTime(log.timestamp) }}</strong>
                  </td>
                  <td class="audit-table__actions">
                    <div class="users-actions">
                      <button
                        class="table-action audit-table__details-button"
                        type="button"
                        @click="openLogDetails(log.id)"
                      >
                        Detalhes
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            <div v-if="!isLoading && sortedAuditLogs.length === 0" class="users-empty-state">
              Nenhum evento encontrado com os filtros atuais.
            </div>

            <div v-else-if="sortedAuditLogs.length > 0" class="table-pagination">
              <span>
                Página {{ currentPage }} de {{ totalPages }} · {{ sortedAuditLogs.length }} registros filtrados
              </span>

              <div class="users-actions">
                <label class="field table-pagination__field">
                  <span>Por página</span>
                  <select v-model="pageSize" class="select-field">
                    <option :value="10">10</option>
                    <option :value="20">20</option>
                    <option :value="50">50</option>
                  </select>
                </label>
                <button
                  class="ghost-button"
                  type="button"
                  :disabled="currentPage === 1"
                  @click="goToPreviousPage"
                >
                  Anterior
                </button>
                <button
                  class="ghost-button"
                  type="button"
                  :disabled="currentPage === totalPages"
                  @click="goToNextPage"
                >
                  Próxima
                </button>
              </div>
            </div>
          </div>
        </article>

        <aside v-if="selectedLog" class="panel-card users-form-card">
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

          <div class="inline-action-bar">
            <span>Use este painel para entender o contexto e os dados registrados no log.</span>
            <button class="ghost-button ghost-button--warning" type="button" @click="closeLogDetails">
              Fechar detalhe
            </button>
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
              <span>{{ selectedLog.user.name || selectedLog.user.email }} • {{ selectedLog.user.email }} • {{ labelForUserRole(selectedLog.user.role) }}</span>
            </div>
            <div>
              <strong>Quando</strong>
              <span>{{ formatDateTime(selectedLog.timestamp) }}</span>
            </div>
            <div>
              <strong>Objeto da ação</strong>
              <span>{{ extractAuditEntityLabel(selectedLog) }} • {{ labelForEntityType(selectedLog.entityType) }}</span>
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
