<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";

import AppShell from "../components/AppShell.vue";
import ActionModal from "../components/ActionModal.vue";
import { ApiError, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import { downloadCsv } from "../utils/csv";
import { formatDateTime } from "../utils/domain";
import { canAccessAdminArea } from "../utils/permissions";

type SystemModule =
  | "AUTH"
  | "USER"
  | "PARTNER"
  | "PRODUCT"
  | "PROCUREMENT_PROCESS"
  | "CONTRACT"
  | "CONTRACT_PARTY"
  | "CONTRACT_PRODUCT"
  | "CONTRACT_AMENDMENT"
  | "DOCUMENT"
  | "AUDIT"
  | "EMAIL"
  | "REPORT"
  | "SYSTEM";

type SystemLayer =
  | "ROUTE"
  | "CONTROLLER"
  | "SERVICE"
  | "REPOSITORY"
  | "MIDDLEWARE"
  | "INTEGRATION"
  | "INFRASTRUCTURE";

type ErrorSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
type ErrorStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED" | "IGNORED";
type UserRole = "ADMIN" | "EDITOR" | "VIEWER";

type SystemErrorLogSummary = {
  id: string;
  module: SystemModule;
  layer: SystemLayer;
  severity: ErrorSeverity;
  status: ErrorStatus;
  message: string;
  errorCode?: string | null;
  errorName?: string | null;
  environment?: string | null;
  route?: string | null;
  httpMethod?: string | null;
  requestId?: string | null;
  serviceName?: string | null;
  hostName?: string | null;
  userId?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  fingerprint?: string | null;
  resolvedAt?: string | null;
  resolvedByUserId?: string | null;
  resolutionNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  } | null;
  resolvedByUser?: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  } | null;
};

type SystemErrorLogDetail = SystemErrorLogSummary & {
  stackTrace?: string | null;
  detailsJson?: unknown;
};

type SystemErrorLogListResponse = {
  items: SystemErrorLogSummary[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

type SortDirection = "asc" | "desc";
type SortKey = "createdAt" | "module" | "severity" | "status";

const auth = useAuthStore();
const isLoading = ref(false);
const isLoadingDetail = ref(false);
const isSubmittingStatus = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const selectedLogId = ref<string | null>(null);
const errorLogs = ref<SystemErrorLogSummary[]>([]);
const totalItems = ref(0);
const currentPage = ref(1);
const pageSize = ref(20);
const pageCount = ref(1);
const selectedLog = ref<SystemErrorLogDetail | null>(null);
const isStatusModalOpen = ref(false);
const currentStatusDraft = ref<ErrorStatus>("OPEN");
const resolutionNotesDraft = ref("");
const stackCopied = ref(false);

const moduleOptions: SystemModule[] = [
  "AUTH",
  "USER",
  "PARTNER",
  "PRODUCT",
  "PROCUREMENT_PROCESS",
  "CONTRACT",
  "CONTRACT_PARTY",
  "CONTRACT_PRODUCT",
  "CONTRACT_AMENDMENT",
  "DOCUMENT",
  "AUDIT",
  "EMAIL",
  "REPORT",
  "SYSTEM",
];

const layerOptions: SystemLayer[] = [
  "ROUTE",
  "CONTROLLER",
  "SERVICE",
  "REPOSITORY",
  "MIDDLEWARE",
  "INTEGRATION",
  "INFRASTRUCTURE",
];

const severityOptions: ErrorSeverity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const statusOptions: ErrorStatus[] = ["OPEN", "ACKNOWLEDGED", "RESOLVED", "IGNORED"];

const filters = reactive({
  module: "ALL" as SystemModule | "ALL",
  layer: "ALL" as SystemLayer | "ALL",
  severity: "ALL" as ErrorSeverity | "ALL",
  status: "ALL" as ErrorStatus | "ALL",
  referenceType: "",
  referenceId: "",
  message: "",
  dateFrom: "",
  dateTo: "",
});

const sortState = reactive({
  key: "createdAt" as SortKey,
  direction: "desc" as SortDirection,
});

const isAdmin = computed(() => canAccessAdminArea(auth.role));

const summary = computed(() => ({
  total: totalItems.value,
  open: errorLogs.value.filter((item) => item.status === "OPEN").length,
  critical: errorLogs.value.filter((item) => item.severity === "CRITICAL").length,
}));

const sortedLogs = computed(() =>
  [...errorLogs.value].sort((left, right) => {
    const factor = sortState.direction === "asc" ? 1 : -1;

    switch (sortState.key) {
      case "module":
        return factor * left.module.localeCompare(right.module, "pt-BR");
      case "severity":
        return factor * left.severity.localeCompare(right.severity, "pt-BR");
      case "status":
        return factor * left.status.localeCompare(right.status, "pt-BR");
      case "createdAt":
      default:
        return (
          factor *
          (new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime())
        );
    }
  }),
);

const detailJsonPreview = computed(() => {
  if (!selectedLog.value?.detailsJson) {
    return "Nenhum contexto adicional registrado para esta falha.";
  }

  return JSON.stringify(selectedLog.value.detailsJson, null, 2);
});

const stackTracePreview = computed(
  () => selectedLog.value?.stackTrace || "Stack trace indisponível para este registro.",
);

const canSubmitStatusUpdate = computed(() => {
  if (!selectedLog.value) {
    return false;
  }

  const statusChanged = currentStatusDraft.value !== selectedLog.value.status;
  const notesChanged =
    resolutionNotesDraft.value.trim() !== (selectedLog.value.resolutionNotes?.trim() ?? "");

  return statusChanged || notesChanged;
});

function setFeedback(message: string, tone: "success" | "error" = "success") {
  feedbackMessage.value = message;
  feedbackTone.value = tone;
}

function labelForModule(module: SystemModule) {
  const labels: Record<SystemModule, string> = {
    AUTH: "Autenticação",
    USER: "Usuários",
    PARTNER: "Parceiros",
    PRODUCT: "Serviços",
    PROCUREMENT_PROCESS: "Certames",
    CONTRACT: "Contratos",
    CONTRACT_PARTY: "Partes do contrato",
    CONTRACT_PRODUCT: "Serviços do contrato",
    CONTRACT_AMENDMENT: "Aditivos",
    DOCUMENT: "Documentos",
    AUDIT: "Auditoria",
    EMAIL: "E-mail",
    REPORT: "Relatórios",
    SYSTEM: "Sistema",
  };

  return labels[module] || module;
}

function labelForLayer(layer: SystemLayer) {
  const labels: Record<SystemLayer, string> = {
    ROUTE: "Route",
    CONTROLLER: "Controller",
    SERVICE: "Service",
    REPOSITORY: "Repository",
    MIDDLEWARE: "Middleware",
    INTEGRATION: "Integração",
    INFRASTRUCTURE: "Infraestrutura",
  };

  return labels[layer] || layer;
}

function labelForSeverity(severity: ErrorSeverity) {
  const labels: Record<ErrorSeverity, string> = {
    LOW: "Baixa",
    MEDIUM: "Média",
    HIGH: "Alta",
    CRITICAL: "Crítica",
  };

  return labels[severity] || severity;
}

function labelForStatus(status: ErrorStatus) {
  const labels: Record<ErrorStatus, string> = {
    OPEN: "Aberto",
    ACKNOWLEDGED: "Reconhecido",
    RESOLVED: "Resolvido",
    IGNORED: "Ignorado",
  };

  return labels[status] || status;
}

function labelForUserRole(role: UserRole) {
  const labels: Record<UserRole, string> = {
    ADMIN: "Administrador",
    EDITOR: "Editor",
    VIEWER: "Visualizador",
  };

  return labels[role] || role;
}

function statusClass(status: ErrorStatus) {
  switch (status) {
    case "OPEN":
      return "status-pill status-pill--danger";
    case "ACKNOWLEDGED":
      return "status-pill status-pill--warning";
    case "RESOLVED":
      return "status-pill status-pill--success";
    case "IGNORED":
      return "status-pill status-pill--slate";
    default:
      return "status-pill status-pill--neutral";
  }
}

function severityClass(severity: ErrorSeverity) {
  switch (severity) {
    case "CRITICAL":
      return "status-pill status-pill--danger";
    case "HIGH":
      return "status-pill status-pill--danger-soft";
    case "MEDIUM":
      return "status-pill status-pill--warning";
    case "LOW":
    default:
      return "status-pill status-pill--info";
  }
}

function sortLabel(key: SortKey, label: string) {
  if (sortState.key !== key) {
    return label;
  }

  return `${label} ${sortState.direction === "asc" ? "↑" : "↓"}`;
}

function toggleSort(key: SortKey) {
  if (sortState.key === key) {
    sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    return;
  }

  sortState.key = key;
  sortState.direction = key === "createdAt" ? "desc" : "asc";
}

function clearFilters() {
  filters.module = "ALL";
  filters.layer = "ALL";
  filters.severity = "ALL";
  filters.status = "ALL";
  filters.referenceType = "";
  filters.referenceId = "";
  filters.message = "";
  filters.dateFrom = "";
  filters.dateTo = "";

  if (currentPage.value !== 1) {
    currentPage.value = 1;
    return;
  }

  void loadLogs();
}

function exportLogsCsv() {
  downloadCsv("system-error-logs.csv", sortedLogs.value, [
    { header: "Quando", value: (log) => formatDateTime(log.createdAt) },
    { header: "Módulo", value: (log) => labelForModule(log.module) },
    { header: "Camada", value: (log) => labelForLayer(log.layer) },
    { header: "Severidade", value: (log) => labelForSeverity(log.severity) },
    { header: "Status", value: (log) => labelForStatus(log.status) },
    { header: "Mensagem", value: (log) => log.message },
    {
      header: "Referência",
      value: (log) =>
        log.referenceType && log.referenceId
          ? `${log.referenceType} • ${log.referenceId}`
          : "Sem referência",
    },
    {
      header: "Usuário",
      value: (log) =>
        log.user ? `${log.user.name || log.user.email} • ${log.user.email}` : "Sistema",
    },
  ]);
}

function buildQuery() {
  const query = new URLSearchParams();

  if (filters.module !== "ALL") {
    query.set("module", filters.module);
  }

  if (filters.layer !== "ALL") {
    query.set("layer", filters.layer);
  }

  if (filters.severity !== "ALL") {
    query.set("severity", filters.severity);
  }

  if (filters.status !== "ALL") {
    query.set("status", filters.status);
  }

  if (filters.referenceType.trim()) {
    query.set("referenceType", filters.referenceType.trim());
  }

  if (filters.referenceId.trim()) {
    query.set("referenceId", filters.referenceId.trim());
  }

  if (filters.message.trim()) {
    query.set("message", filters.message.trim());
  }

  if (filters.dateFrom) {
    query.set("dateFrom", new Date(filters.dateFrom).toISOString());
  }

  if (filters.dateTo) {
    query.set("dateTo", new Date(filters.dateTo).toISOString());
  }

  query.set("page", String(currentPage.value));
  query.set("pageSize", String(pageSize.value));

  return query;
}

async function loadLogs() {
  if (!auth.accessToken || !isAdmin.value) {
    return;
  }

  isLoading.value = true;
  feedbackMessage.value = "";

  try {
    const query = buildQuery();
    const path = query.toString()
      ? `/system-error-logs?${query.toString()}`
      : "/system-error-logs";
    const response = await apiRequest<SystemErrorLogListResponse>(path, {
      token: auth.accessToken,
    });

    errorLogs.value = response.items;
    totalItems.value = response.total;
    currentPage.value = response.page;
    pageSize.value = response.pageSize;
    pageCount.value = response.pageCount;

    if (
      selectedLogId.value &&
      !response.items.some((item) => item.id === selectedLogId.value)
    ) {
      selectedLogId.value = null;
      selectedLog.value = null;
    }
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível carregar os logs técnicos.",
      "error",
    );
  } finally {
    isLoading.value = false;
  }
}

async function openLogDetails(logId: string) {
  if (!auth.accessToken) {
    return;
  }

  selectedLogId.value = logId;
  isLoadingDetail.value = true;

  try {
    selectedLog.value = await apiRequest<SystemErrorLogDetail>(
      `/system-error-logs/${logId}`,
      {
        token: auth.accessToken,
      },
    );
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível carregar o detalhe do log técnico.",
      "error",
    );
  } finally {
    isLoadingDetail.value = false;
  }
}

function closeDetails() {
  selectedLogId.value = null;
  selectedLog.value = null;
  isStatusModalOpen.value = false;
  stackCopied.value = false;
}

function openStatusModal() {
  if (!selectedLog.value) {
    return;
  }

  currentStatusDraft.value = selectedLog.value.status;
  resolutionNotesDraft.value = selectedLog.value.resolutionNotes ?? "";
  isStatusModalOpen.value = true;
}

async function submitStatusUpdate() {
  if (!auth.accessToken || !selectedLog.value) {
    return;
  }

  isSubmittingStatus.value = true;

  try {
    const updated = await apiRequest<SystemErrorLogDetail>(
      `/system-error-logs/${selectedLog.value.id}/status`,
      {
        method: "PATCH",
        token: auth.accessToken,
        body: {
          status: currentStatusDraft.value,
          resolutionNotes: resolutionNotesDraft.value.trim() || undefined,
        },
      },
    );

    selectedLog.value = updated;
    errorLogs.value = errorLogs.value.map((item) =>
      item.id === updated.id ? { ...item, ...updated } : item,
    );

    setFeedback("Status do log técnico atualizado com sucesso.");
    isStatusModalOpen.value = false;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível atualizar o status do log técnico.",
      "error",
    );
  } finally {
    isSubmittingStatus.value = false;
  }
}

async function copyStackTrace() {
  if (!selectedLog.value?.stackTrace) {
    return;
  }

  try {
    await navigator.clipboard.writeText(selectedLog.value.stackTrace);
    stackCopied.value = true;
    window.setTimeout(() => {
      stackCopied.value = false;
    }, 1800);
  } catch {
    setFeedback("Não foi possível copiar o stack trace.", "error");
  }
}

function goToPreviousPage() {
  currentPage.value = Math.max(1, currentPage.value - 1);
}

function goToNextPage() {
  currentPage.value = Math.min(pageCount.value, currentPage.value + 1);
}

watch(
  () => [
    filters.module,
    filters.layer,
    filters.severity,
    filters.status,
    filters.referenceType,
    filters.referenceId,
    filters.message,
    filters.dateFrom,
    filters.dateTo,
    pageSize.value,
  ],
  () => {
    if (currentPage.value !== 1) {
      currentPage.value = 1;
      return;
    }

    void loadLogs();
  },
);

watch(
  () => [currentPage.value, pageSize.value],
  () => {
    void loadLogs();
  },
);

onMounted(loadLogs);
</script>

<template>
  <AppShell>
    <section v-if="!isAdmin" class="panel-card users-locked">
      <h4>Acesso restrito</h4>
      <span>Os logs técnicos estão disponíveis apenas para administradores.</span>
    </section>

    <template v-else>
      <section class="users-summary-grid">
        <article class="summary-card">
          <p>Registros</p>
          <h4>{{ totalItems }}</h4>
          <span>Total de registros técnicos encontrados com os filtros atuais.</span>
        </article>
        <article class="summary-card">
          <p>Abertos</p>
          <h4>{{ summary.open }}</h4>
          <span>Ocorrências que ainda aguardam triagem ou tratamento.</span>
        </article>
        <article class="summary-card">
          <p>Críticos</p>
          <h4>{{ summary.critical }}</h4>
          <span>Ocorrências com severidade crítica na página atual.</span>
        </article>
      </section>

      <section class="users-layout" :class="{ 'users-layout--single': !selectedLog }">
        <article class="panel-card users-table-card">
          <div class="users-table-header">
            <div>
              <p class="users-section-label">Falhas registradas</p>
              <h4>{{ isLoading ? "Carregando..." : `${totalItems} registros` }}</h4>
            </div>

            <div class="users-actions">
              <button class="ghost-button" type="button" @click="exportLogsCsv">
                Exportar CSV
              </button>
              <button class="ghost-button" type="button" @click="clearFilters">
                Limpar filtros
              </button>
              <button class="primary-button" type="button" @click="loadLogs">
                Atualizar
              </button>
            </div>
          </div>

          <div class="users-toolbar system-error-toolbar">
            <label class="field users-toolbar__field">
              <span>Módulo</span>
              <select v-model="filters.module" class="select-field">
                <option value="ALL">Todos</option>
                <option v-for="module in moduleOptions" :key="module" :value="module">
                  {{ labelForModule(module) }}
                </option>
              </select>
            </label>

            <label class="field users-toolbar__field">
              <span>Camada</span>
              <select v-model="filters.layer" class="select-field">
                <option value="ALL">Todas</option>
                <option v-for="layer in layerOptions" :key="layer" :value="layer">
                  {{ labelForLayer(layer) }}
                </option>
              </select>
            </label>

            <label class="field users-toolbar__field">
              <span>Severidade</span>
              <select v-model="filters.severity" class="select-field">
                <option value="ALL">Todas</option>
                <option
                  v-for="severity in severityOptions"
                  :key="severity"
                  :value="severity"
                >
                  {{ labelForSeverity(severity) }}
                </option>
              </select>
            </label>

            <label class="field users-toolbar__field">
              <span>Status</span>
              <select v-model="filters.status" class="select-field">
                <option value="ALL">Todos</option>
                <option v-for="status in statusOptions" :key="status" :value="status">
                  {{ labelForStatus(status) }}
                </option>
              </select>
            </label>

            <label class="field users-toolbar__field">
              <span>Referência</span>
              <input
                v-model="filters.referenceType"
                type="text"
                placeholder="Ex.: USER, DOCUMENT"
              />
            </label>

            <label class="field users-toolbar__field">
              <span>ID da referência</span>
              <input
                v-model="filters.referenceId"
                type="text"
                placeholder="ID relacionado"
              />
            </label>

            <label class="field users-toolbar__field system-error-toolbar__message">
              <span>Mensagem</span>
              <input
                v-model="filters.message"
                type="text"
                placeholder="Buscar por texto da falha"
              />
            </label>

            <label class="field users-toolbar__field">
              <span>De</span>
              <input v-model="filters.dateFrom" type="datetime-local" />
            </label>

            <label class="field users-toolbar__field">
              <span>Até</span>
              <input v-model="filters.dateTo" type="datetime-local" />
            </label>
          </div>

          <p
            v-if="feedbackMessage"
            class="feedback users-feedback"
            :class="feedbackTone === 'error' ? 'feedback--error' : 'feedback--success'"
          >
            {{ feedbackMessage }}
          </p>

          <div class="users-table-wrap">
            <table class="users-table system-error-table">
              <thead>
                <tr>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{ 'table-sort-button--active': sortState.key === 'module' }"
                      type="button"
                      @click="toggleSort('module')"
                    >
                      {{ sortLabel("module", "Módulo") }}
                    </button>
                  </th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{ 'table-sort-button--active': sortState.key === 'severity' }"
                      type="button"
                      @click="toggleSort('severity')"
                    >
                      {{ sortLabel("severity", "Severidade") }}
                    </button>
                  </th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{ 'table-sort-button--active': sortState.key === 'status' }"
                      type="button"
                      @click="toggleSort('status')"
                    >
                      {{ sortLabel("status", "Status") }}
                    </button>
                  </th>
                  <th>Falha</th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{ 'table-sort-button--active': sortState.key === 'createdAt' }"
                      type="button"
                      @click="toggleSort('createdAt')"
                    >
                      {{ sortLabel("createdAt", "Quando") }}
                    </button>
                  </th>
                  <th class="table-actions-header">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="log in sortedLogs" :key="log.id">
                  <td class="table-stack-cell">
                    <strong>{{ labelForModule(log.module) }}</strong>
                    <span>{{ labelForLayer(log.layer) }}</span>
                  </td>
                  <td class="table-status-cell">
                    <span :class="severityClass(log.severity)">
                      {{ labelForSeverity(log.severity) }}
                    </span>
                  </td>
                  <td class="table-status-cell">
                    <span :class="statusClass(log.status)">
                      {{ labelForStatus(log.status) }}
                    </span>
                  </td>
                  <td class="system-error-table__message table-stack-cell">
                    <strong>{{ log.message }}</strong>
                    <span>
                      {{
                        log.referenceType && log.referenceId
                          ? `${log.referenceType} • ${log.referenceId}`
                          : log.serviceName || "Sem referência contextual"
                      }}
                    </span>
                  </td>
                  <td class="table-date-cell">
                    <strong>{{ formatDateTime(log.createdAt) }}</strong>
                    <span>{{ log.environment || "Ambiente não informado" }}</span>
                  </td>
                  <td class="table-actions-cell">
                    <div class="users-actions">
                      <button
                        class="table-action"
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

            <div v-if="!isLoading && sortedLogs.length === 0" class="users-empty-state">
              Nenhum registro encontrado no Log Técnico com os filtros atuais.
            </div>

            <div v-else-if="totalItems > 0" class="table-pagination">
              <span>
                Página {{ currentPage }} de {{ pageCount }} · {{ totalItems }} registros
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
                  :disabled="currentPage === pageCount"
                  @click="goToNextPage"
                >
                  Próxima
                </button>
              </div>
            </div>
          </div>
        </article>

        <aside v-if="selectedLogId" class="panel-card users-form-card users-form-card--active">
          <div class="panel-card__header">
            <p class="users-section-label">Log Técnico</p>
            <h4>
              {{
                isLoadingDetail
                  ? "Carregando..."
                  : selectedLog
                    ? labelForModule(selectedLog.module)
                    : "Selecione um registro"
              }}
            </h4>
            <span>
              {{
                selectedLog
                  ? "Use este painel para investigar a falha e registrar o tratamento."
                  : "Selecione um registro para visualizar stack trace e contexto."
              }}
            </span>
          </div>

          <div class="inline-action-bar">
            <span v-if="selectedLog">
              Status atual: {{ labelForStatus(selectedLog.status) }}
            </span>
            <button
              class="ghost-button"
              type="button"
              :disabled="!selectedLog"
              @click="openStatusModal"
            >
              Atualizar status
            </button>
            <button class="ghost-button ghost-button--warning" type="button" @click="closeDetails">
              Fechar detalhe
            </button>
          </div>

          <div v-if="isLoadingDetail" class="users-empty-state">
            Carregando detalhe do Log Técnico...
          </div>

          <template v-else-if="selectedLog">
            <div class="detail-list">
              <div>
                <strong>Mensagem</strong>
                <span>{{ selectedLog.message }}</span>
              </div>
              <div>
                <strong>Módulo e camada</strong>
                <span>{{ labelForModule(selectedLog.module) }} • {{ labelForLayer(selectedLog.layer) }}</span>
              </div>
              <div>
                <strong>Severidade e status</strong>
                <span>{{ labelForSeverity(selectedLog.severity) }} • {{ labelForStatus(selectedLog.status) }}</span>
              </div>
              <div>
                <strong>Quando</strong>
                <span>{{ formatDateTime(selectedLog.createdAt) }}</span>
              </div>
              <div>
                <strong>Serviço</strong>
                <span>{{ selectedLog.serviceName || "Não informado" }}</span>
              </div>
              <div>
                <strong>Rota</strong>
                <span>
                  {{
                    selectedLog.route
                      ? `${selectedLog.httpMethod || "HTTP"} ${selectedLog.route}`
                      : "Não informada"
                  }}
                </span>
              </div>
              <div>
                <strong>Usuário</strong>
                <span>
                  {{
                    selectedLog.user
                      ? `${selectedLog.user.name || selectedLog.user.email} • ${selectedLog.user.email} • ${labelForUserRole(selectedLog.user.role)}`
                      : "Sistema"
                  }}
                </span>
              </div>
              <div>
                <strong>Referência</strong>
                <span>
                  {{
                    selectedLog.referenceType && selectedLog.referenceId
                      ? `${selectedLog.referenceType} • ${selectedLog.referenceId}`
                      : "Sem referência vinculada"
                  }}
                </span>
              </div>
              <div>
                <strong>Request ID</strong>
                <span>{{ selectedLog.requestId || "Não informado" }}</span>
              </div>
              <div>
                <strong>Fingerprint</strong>
                <span class="system-error-inline-code">
                  {{ selectedLog.fingerprint || "Não gerado" }}
                </span>
              </div>
              <div>
                <strong>Tratamento</strong>
                <span>
                  {{
                    selectedLog.resolvedByUser
                      ? `${selectedLog.resolvedByUser.name || selectedLog.resolvedByUser.email} • ${formatDateTime(selectedLog.resolvedAt || selectedLog.updatedAt)}`
                      : "Ainda sem responsável registrado"
                  }}
                </span>
              </div>
            </div>

            <div v-if="selectedLog.resolutionNotes" class="side-note-card">
              <p class="users-section-label">Notas de resolução</p>
              <pre class="audit-json">{{ selectedLog.resolutionNotes }}</pre>
            </div>

            <div class="side-note-card">
              <p class="users-section-label">Contexto registrado</p>
              <pre class="audit-json">{{ detailJsonPreview }}</pre>
            </div>

            <div class="side-note-card">
              <div class="system-error-stack-header">
                <p class="users-section-label">Stack trace</p>
                <button
                  class="icon-copy-button"
                  type="button"
                  :disabled="!selectedLog.stackTrace"
                  :aria-label="stackCopied ? 'Stack trace copiado' : 'Copiar stack trace'"
                  @click="copyStackTrace"
                >
                  <span class="icon-copy-button__glyph" aria-hidden="true">
                    <span></span>
                    <span></span>
                  </span>
                  <span>{{ stackCopied ? "Copiado" : "Copiar" }}</span>
                </button>
              </div>
              <pre class="audit-json">{{ stackTracePreview }}</pre>
            </div>
          </template>
        </aside>
      </section>
    </template>

    <ActionModal
      v-model="isStatusModalOpen"
      title="Atualizar status do Log Técnico"
      description="Use este passo para registrar triagem, resolução ou descarte administrativo da falha."
      confirm-label="Salvar status"
      :confirm-disabled="!canSubmitStatusUpdate || isSubmittingStatus"
      @confirm="submitStatusUpdate"
    >
      <div class="users-form">
        <label class="field">
          <span>Status</span>
          <select v-model="currentStatusDraft" class="select-field">
            <option v-for="status in statusOptions" :key="status" :value="status">
              {{ labelForStatus(status) }}
            </option>
          </select>
        </label>

        <label class="field">
          <span>Notas de tratamento</span>
          <textarea
            v-model="resolutionNotesDraft"
            rows="4"
            placeholder="Descreva o que já foi validado, mitigado ou decidido."
          />
        </label>
      </div>
    </ActionModal>
  </AppShell>
</template>
