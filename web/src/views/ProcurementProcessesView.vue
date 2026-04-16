<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";

import ActionModal from "../components/ActionModal.vue";
import AppShell from "../components/AppShell.vue";
import { ApiError, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import { downloadCsv } from "../utils/csv";
import { downloadExcelTable } from "../utils/excel";
import { canOperateDomain } from "../utils/permissions";
import {
  formatDate,
  labelForProcurementModality,
  labelForProcurementStatus,
  procurementModalityOptions,
  procurementStatusOptions,
  statusPillClassForProcurement,
  toDateInput,
  toIsoDateStartOfDay,
} from "../utils/domain";

type ProcurementModality = (typeof procurementModalityOptions)[number];
type ProcurementStatus = (typeof procurementStatusOptions)[number];
type SortDirection = "asc" | "desc";
type ProcurementSortKey = "number" | "status" | "modality" | "publishedAt";

type ProcurementProcess = {
  id: string;
  number: string;
  title: string;
  description?: string | null;
  modality: ProcurementModality;
  status: ProcurementStatus;
  publishedAt?: string | null;
  openedAt?: string | null;
  homologatedAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
};

const allowedTransitions: Record<ProcurementStatus, ProcurementStatus[]> = {
  PLANNED: ["PUBLISHED", "CANCELLED"],
  PUBLISHED: ["OPEN", "CANCELLED"],
  OPEN: ["EVALUATION", "CANCELLED"],
  EVALUATION: ["AWARDED", "CANCELLED"],
  AWARDED: ["APPROVED", "CANCELLED"],
  APPROVED: ["CLOSED", "CANCELLED"],
  CLOSED: [],
  CANCELLED: [],
};

const statusesAtOrBeyondOpen = new Set<ProcurementStatus>([
  "OPEN",
  "EVALUATION",
  "AWARDED",
  "APPROVED",
  "CLOSED",
  "CANCELLED",
]);

const statusesAtOrBeyondEvaluation = new Set<ProcurementStatus>([
  "EVALUATION",
  "AWARDED",
  "APPROVED",
  "CLOSED",
  "CANCELLED",
]);

const auth = useAuthStore();
const processes = ref<ProcurementProcess[]>([]);
const isLoading = ref(false);
const isSubmitting = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const selectedProcessId = ref<string | null>(null);
const isFormPanelOpen = ref(false);

const transitionModal = reactive({
  open: false,
  processId: "",
  processNumber: "",
  nextStatus: "PLANNED" as ProcurementStatus,
  date: "",
  error: "",
});

const cancelModal = reactive({
  open: false,
  processId: "",
  processNumber: "",
});

const draft = reactive({
  number: "",
  title: "",
  description: "",
  modality: "PRICE_RESEARCH" as ProcurementModality,
  status: "PLANNED" as ProcurementStatus,
  publishedAt: "",
  openedAt: "",
  homologatedAt: "",
  notes: "",
});

const fieldErrors = reactive({
  number: "",
  title: "",
  publishedAt: "",
  openedAt: "",
  homologatedAt: "",
});

const filters = reactive({
  search: "",
  status: "ALL" as ProcurementStatus | "ALL",
  modality: "ALL" as ProcurementModality | "ALL",
});

const sortState = reactive({
  key: "number" as ProcurementSortKey,
  direction: "asc" as SortDirection,
});

const canEdit = computed(() => canOperateDomain(auth.role));
const isEditing = computed(() => Boolean(selectedProcessId.value));
const selectedProcess = computed(
  () => processes.value.find((process) => process.id === selectedProcessId.value) ?? null,
);

const availableStatusOptions = computed(() => {
  if (!selectedProcess.value) {
    return ["PLANNED"] as ProcurementStatus[];
  }

  return [
    selectedProcess.value.status,
    ...allowedTransitions[selectedProcess.value.status],
  ];
});

const canEditNumberAndModality = computed(
  () => !selectedProcess.value || !statusesAtOrBeyondOpen.has(selectedProcess.value.status),
);

const canEditPublishedAt = computed(
  () => !selectedProcess.value || !statusesAtOrBeyondOpen.has(selectedProcess.value.status),
);

const canEditOpenedAt = computed(
  () =>
    !selectedProcess.value || !statusesAtOrBeyondEvaluation.has(selectedProcess.value.status),
);

const canEditHomologatedAt = computed(
  () =>
    !selectedProcess.value ||
    selectedProcess.value.status === "APPROVED" ||
    draft.status === "APPROVED",
);

const statusGuidance = computed(() => {
  if (!selectedProcess.value) {
    return "Novos certames nascem como Planejado. As próximas fases ficam disponíveis após o primeiro cadastro.";
  }

  const transitions = allowedTransitions[selectedProcess.value.status];

  if (transitions.length === 0) {
    return "Este certame está em estado terminal e não aceita avanço para novas fases.";
  }

  return `Fase atual: ${labelForProcurementStatus(selectedProcess.value.status)}. Se necessário, avance apenas para: ${transitions.map((status) => labelForProcurementStatus(status)).join(", ")}.`;
});

const nextWorkflowStatus = (status: ProcurementStatus) =>
  allowedTransitions[status].find((item) => item !== "CANCELLED");

const requiresDateForStatus = (status: ProcurementStatus) =>
  status === "PUBLISHED" || status === "OPEN" || status === "APPROVED";

const filteredProcesses = computed(() => {
  const filtered = processes.value.filter((process) => {
    const search = filters.search.trim().toLowerCase();
    const matchesSearch =
      search.length === 0 ||
      process.number.toLowerCase().includes(search) ||
      process.title.toLowerCase().includes(search) ||
      process.description?.toLowerCase().includes(search);
    const matchesStatus = filters.status === "ALL" || process.status === filters.status;
    const matchesModality =
      filters.modality === "ALL" || process.modality === filters.modality;

    return matchesSearch && matchesStatus && matchesModality;
  });

  return [...filtered].sort((left, right) => {
    const factor = sortState.direction === "asc" ? 1 : -1;

    switch (sortState.key) {
      case "number":
        return factor * left.number.localeCompare(right.number, "pt-BR");
      case "status":
        return factor * left.status.localeCompare(right.status, "pt-BR");
      case "modality":
        return factor * left.modality.localeCompare(right.modality, "pt-BR");
      case "publishedAt":
      default:
        return (
          factor *
          (new Date(left.publishedAt ?? 0).getTime() -
            new Date(right.publishedAt ?? 0).getTime())
        );
    }
  });
});

const isFormActive = computed(
  () =>
    isFormPanelOpen.value &&
    (isEditing.value ||
      Boolean(draft.number.trim()) ||
      Boolean(draft.title.trim()) ||
      Boolean(draft.description.trim()) ||
      Boolean(draft.notes.trim()) ||
      Boolean(draft.publishedAt) ||
      Boolean(draft.openedAt) ||
      Boolean(draft.homologatedAt)),
);

function setFeedback(message: string, tone: "success" | "error" = "success") {
  feedbackMessage.value = message;
  feedbackTone.value = tone;
}

function resetTransientUiState() {
  feedbackMessage.value = "";
  feedbackTone.value = "success";
}

function clearFieldErrors() {
  fieldErrors.number = "";
  fieldErrors.title = "";
  fieldErrors.publishedAt = "";
  fieldErrors.openedAt = "";
  fieldErrors.homologatedAt = "";
}

function validateProcessNumber() {
  const trimmedNumber = draft.number.trim();

  if (!trimmedNumber) {
    fieldErrors.number = "Informe o número do certame.";
    return false;
  }

  fieldErrors.number = "";
  return true;
}

function validateProcessTitle() {
  const trimmedTitle = draft.title.trim();

  if (!trimmedTitle) {
    fieldErrors.title = "Informe o título do certame.";
    return false;
  }

  fieldErrors.title = "";
  return true;
}

function exportProcessesExcel() {
  downloadExcelTable(
    "certames.xlsx",
    filteredProcesses.value,
    [
      { header: "Número", value: (process) => process.number, width: 18 },
      { header: "Título", value: (process) => process.title, width: 40 },
      {
        header: "Modalidade",
        value: (process) => labelForProcurementModality(process.modality),
        width: 24,
      },
      {
        header: "Status",
        value: (process) => labelForProcurementStatus(process.status),
        width: 20,
      },
      {
        header: "Publicação",
        value: (process) => formatDate(process.publishedAt),
        width: 16,
      },
      {
        header: "Abertura",
        value: (process) => formatDate(process.openedAt),
        width: 16,
      },
      {
        header: "Homologação",
        value: (process) => formatDate(process.homologatedAt),
        width: 16,
      },
    ],
    { worksheetName: "Certames" },
  );
}

function suggestProcessNumber() {
  const currentYear = new Date().getFullYear();
  const yearToken = String(currentYear);
  const parsedPatterns = processes.value
    .map((process) => process.number.trim().toUpperCase())
    .map((number) => {
      const sequenceFirst = number.match(/^(?<prefix>[A-Z]+-)?(?<sequence>\d{1,6})[-/](?<year>\d{4})$/);
      if (sequenceFirst?.groups?.year === yearToken) {
        return {
          prefix: (sequenceFirst.groups.prefix ?? "PP-").replace(/-?$/, "-"),
          separator: "-",
          sequence: Number(sequenceFirst.groups.sequence),
          order: "sequence-first" as const,
          width: Math.max(3, sequenceFirst.groups.sequence.length),
        };
      }

      const yearFirst = number.match(/^(?<prefix>[A-Z]+-)?(?<year>\d{4})[-/](?<sequence>\d{1,6})$/);
      if (yearFirst?.groups?.year === yearToken) {
        return {
          prefix: (yearFirst.groups.prefix ?? "PP-").replace(/-?$/, "-"),
          separator: "-",
          sequence: Number(yearFirst.groups.sequence),
          order: "year-first" as const,
          width: Math.max(3, yearFirst.groups.sequence.length),
        };
      }

      return null;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const used = new Set(parsedPatterns.map((item) => item.sequence));

  let nextSequence = 1;
  while (used.has(nextSequence)) {
    nextSequence += 1;
  }

  const chosenPattern =
    parsedPatterns.sort((left, right) => right.width - left.width)[0] ?? {
      prefix: "PP-",
      separator: "-",
      order: "sequence-first" as const,
      width: 3,
    };

  const sequenceToken = String(nextSequence).padStart(chosenPattern.width, "0");
  draft.number =
    chosenPattern.order === "year-first"
      ? `${chosenPattern.prefix}${yearToken}${chosenPattern.separator}${sequenceToken}`
      : `${chosenPattern.prefix}${sequenceToken}${chosenPattern.separator}${yearToken}`;
  fieldErrors.number = "";
  setFeedback(`Número sugerido: ${draft.number}.`);
}

function validateStatusDates() {
  fieldErrors.publishedAt = "";
  fieldErrors.openedAt = "";
  fieldErrors.homologatedAt = "";

  let isValid = true;

  if (draft.status !== "PLANNED" && !draft.publishedAt) {
    fieldErrors.publishedAt = "A data de publicação é obrigatória para o status atual.";
    isValid = false;
  }

  if (statusesAtOrBeyondOpen.has(draft.status) && !draft.openedAt) {
    fieldErrors.openedAt = "A data de abertura é obrigatória para o status atual.";
    isValid = false;
  }

  if (draft.status === "APPROVED" || draft.status === "CLOSED") {
    if (!draft.homologatedAt) {
      fieldErrors.homologatedAt = "A data de aprovação é obrigatória para o status atual.";
      isValid = false;
    }
  }

  if (draft.publishedAt && draft.openedAt && draft.openedAt < draft.publishedAt) {
    fieldErrors.openedAt = "A data de abertura não pode ser anterior à publicação.";
    isValid = false;
  }

  if (draft.openedAt && draft.homologatedAt && draft.homologatedAt < draft.openedAt) {
    fieldErrors.homologatedAt = "A data de aprovação não pode ser anterior à abertura.";
    isValid = false;
  }

  return isValid;
}

function applyApiFieldErrors(error: ApiError) {
  error.errors?.forEach((item) => {
    if (item.field === "number") fieldErrors.number = item.message;
    if (item.field === "title") fieldErrors.title = item.message;
    if (item.field === "publishedAt") fieldErrors.publishedAt = item.message;
    if (item.field === "openedAt") fieldErrors.openedAt = item.message;
    if (item.field === "homologatedAt") fieldErrors.homologatedAt = item.message;
  });
}

function exportProcessesCsv() {
  downloadCsv("certames.csv", filteredProcesses.value, [
    { header: "Número", value: (process) => process.number },
    { header: "Título", value: (process) => process.title },
    {
      header: "Modalidade",
      value: (process) => labelForProcurementModality(process.modality),
    },
    { header: "Status", value: (process) => labelForProcurementStatus(process.status) },
    { header: "Publicado em", value: (process) => formatDate(process.publishedAt) },
    { header: "Abertura", value: (process) => formatDate(process.openedAt) },
    { header: "Aprovação", value: (process) => formatDate(process.homologatedAt) },
  ]);
}

function clearFilters() {
  filters.search = "";
  filters.status = "ALL";
  filters.modality = "ALL";
}

function toggleSort(key: ProcurementSortKey) {
  if (sortState.key === key) {
    sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    return;
  }

  sortState.key = key;
  sortState.direction = key === "publishedAt" ? "desc" : "asc";
}

function sortLabel(key: ProcurementSortKey, label: string) {
  if (sortState.key !== key) {
    return label;
  }

  return `${label} ${sortState.direction === "asc" ? "↑" : "↓"}`;
}

function resetForm() {
  selectedProcessId.value = null;
  draft.number = "";
  draft.title = "";
  draft.description = "";
  draft.modality = "PRICE_RESEARCH";
  draft.status = "PLANNED";
  draft.publishedAt = "";
  draft.openedAt = "";
  draft.homologatedAt = "";
  draft.notes = "";
  clearFieldErrors();
}

function openCreateProcessForm() {
  resetForm();
  feedbackMessage.value = "";
  isFormPanelOpen.value = true;
}

function cancelEditing() {
  resetForm();
  feedbackMessage.value = "";
  isFormPanelOpen.value = false;
}

function editProcess(process: ProcurementProcess) {
  isFormPanelOpen.value = true;
  selectedProcessId.value = process.id;
  draft.number = process.number;
  draft.title = process.title;
  draft.description = process.description ?? "";
  draft.modality = process.modality;
  draft.status = process.status;
  draft.publishedAt = toDateInput(process.publishedAt);
  draft.openedAt = toDateInput(process.openedAt);
  draft.homologatedAt = toDateInput(process.homologatedAt);
  draft.notes = process.notes ?? "";
  clearFieldErrors();
  feedbackMessage.value = "";
}

async function loadProcesses() {
  if (!auth.accessToken) {
    return;
  }

  isLoading.value = true;

  try {
    processes.value = await apiRequest<ProcurementProcess[]>("/procurement-processes", {
      token: auth.accessToken,
    });
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível carregar os certames.",
      "error",
    );
  } finally {
    isLoading.value = false;
  }
}

async function saveProcess() {
  if (!auth.accessToken || !canEdit.value) {
    return;
  }

  clearFieldErrors();

  const isNumberValid = validateProcessNumber();
  const isTitleValid = validateProcessTitle();
  const areDatesValid = validateStatusDates();
  const isValid = isNumberValid && isTitleValid && areDatesValid;

  if (!isValid) {
    setFeedback("Revise os campos destacados antes de salvar.", "error");
    return;
  }

  isSubmitting.value = true;

  const payload = {
    title: draft.title,
    description: draft.description || undefined,
    status: draft.status,
    publishedAt: toIsoDateStartOfDay(draft.publishedAt),
    openedAt: toIsoDateStartOfDay(draft.openedAt),
    homologatedAt: toIsoDateStartOfDay(draft.homologatedAt),
    notes: draft.notes || undefined,
  };

  try {
    if (isEditing.value && selectedProcessId.value) {
      const updated = await apiRequest<ProcurementProcess>(
        `/procurement-processes/${selectedProcessId.value}`,
        {
          method: "PUT",
          token: auth.accessToken,
          body: {
            ...payload,
            ...(canEditNumberAndModality.value ? { number: draft.number } : {}),
            ...(canEditNumberAndModality.value ? { modality: draft.modality } : {}),
          },
        },
      );

      processes.value = processes.value.map((process) =>
        process.id === updated.id ? updated : process,
      );
      setFeedback("Certame atualizado com sucesso.");
    } else {
      const created = await apiRequest<ProcurementProcess>("/procurement-processes", {
        method: "POST",
        token: auth.accessToken,
        body: {
          number: draft.number,
          modality: draft.modality,
          ...payload,
        },
      });

      processes.value = [created, ...processes.value];
      setFeedback("Certame cadastrado com sucesso.");
      resetForm();
      isFormPanelOpen.value = false;
    }
  } catch (error) {
    if (error instanceof ApiError) {
      applyApiFieldErrors(error);
    }

    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível salvar o certame.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

function suggestedDateForStatus(currentValue?: string | null) {
  const today = new Date();
  const fallback = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return currentValue ? toDateInput(currentValue) : fallback;
}

function applyUpdatedProcess(updated: ProcurementProcess) {
  processes.value = processes.value.map((process) =>
    process.id === updated.id ? updated : process,
  );

  if (selectedProcessId.value === updated.id) {
    editProcess(updated);
  }
}

async function advanceProcess(process: ProcurementProcess) {
  if (!canEdit.value) {
    return;
  }

  const nextStatus = nextWorkflowStatus(process.status);

  if (!nextStatus) {
    return;
  }

  transitionModal.open = true;
  transitionModal.processId = process.id;
  transitionModal.processNumber = process.number;
  transitionModal.nextStatus = nextStatus;
  transitionModal.date = suggestedDateForStatus(
    nextStatus === "PUBLISHED"
      ? process.publishedAt
      : nextStatus === "OPEN"
        ? process.openedAt
        : process.homologatedAt,
  );
  transitionModal.error = "";
}

async function confirmAdvanceProcess() {
  if (!auth.accessToken || !canEdit.value || !transitionModal.processId) {
    return;
  }

  if (
    requiresDateForStatus(transitionModal.nextStatus) &&
    !/^\d{4}-\d{2}-\d{2}$/.test(transitionModal.date)
  ) {
    transitionModal.error = "Use o formato AAAA-MM-DD para informar a data.";
    return;
  }

  isSubmitting.value = true;

  const payload: Record<string, string> = {
    status: transitionModal.nextStatus,
  };

  if (transitionModal.nextStatus === "PUBLISHED") {
    payload.publishedAt = toIsoDateStartOfDay(transitionModal.date)!;
  }

  if (transitionModal.nextStatus === "OPEN") {
    payload.openedAt = toIsoDateStartOfDay(transitionModal.date)!;
  }

  if (transitionModal.nextStatus === "APPROVED") {
    payload.homologatedAt = toIsoDateStartOfDay(transitionModal.date)!;
  }

  try {
    const updated = await apiRequest<ProcurementProcess>(
      `/procurement-processes/${transitionModal.processId}`,
      {
        method: "PUT",
        token: auth.accessToken,
        body: payload,
      },
    );

    applyUpdatedProcess(updated);
    setFeedback(
      `Certame ${transitionModal.processNumber} avançado para ${labelForProcurementStatus(updated.status)}.`,
    );
    transitionModal.open = false;
    transitionModal.error = "";
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível avançar o certame.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

async function cancelProcess(process: ProcurementProcess) {
  if (!canEdit.value) {
    return;
  }

  cancelModal.open = true;
  cancelModal.processId = process.id;
  cancelModal.processNumber = process.number;
}

async function confirmCancelProcess() {
  if (!auth.accessToken || !canEdit.value || !cancelModal.processId) {
    return;
  }

  isSubmitting.value = true;

  try {
    const updated = await apiRequest<ProcurementProcess>(
      `/procurement-processes/${cancelModal.processId}`,
      {
        method: "PUT",
        token: auth.accessToken,
        body: { status: "CANCELLED" },
      },
    );

    applyUpdatedProcess(updated);
    setFeedback(`Certame ${cancelModal.processNumber} cancelado com sucesso.`);
    cancelModal.open = false;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível cancelar o certame.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadProcesses);

watch(
  () => auth.currentUser?.id ?? null,
  () => {
    resetTransientUiState();
  },
);

onMounted(() => {
  resetTransientUiState();
});
</script>

<template>
  <AppShell>
    <section class="users-layout" :class="{ 'users-layout--single': !isFormPanelOpen }">
      <article class="panel-card users-table-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Processos de seleção</p>
            <h4>{{ isLoading ? "Carregando..." : `${filteredProcesses.length} registros` }}</h4>
          </div>
          <div class="users-actions">
            <button
              v-if="canEdit && !isFormPanelOpen"
              class="primary-button"
              type="button"
              @click="openCreateProcessForm"
            >
              Novo certame
            </button>
            <button class="ghost-button" type="button" @click="exportProcessesCsv">
              Exportar CSV
            </button>
            <button class="ghost-button" type="button" @click="exportProcessesExcel">
              Exportar Excel
            </button>
            <button class="ghost-button" type="button" @click="clearFilters">
              Limpar filtros
            </button>
          </div>
        </div>

        <div class="users-toolbar">
          <label class="field users-toolbar__field">
            <span>Buscar</span>
            <input
              v-model="filters.search"
              type="text"
              placeholder="Número, título ou descrição"
            />
          </label>

          <label class="field users-toolbar__field">
            <span>Status</span>
            <select v-model="filters.status" class="select-field">
              <option value="ALL">Todos</option>
              <option v-for="status in procurementStatusOptions" :key="status" :value="status">
                {{ labelForProcurementStatus(status) }}
              </option>
            </select>
          </label>

          <label class="field users-toolbar__field">
            <span>Modalidade</span>
            <select v-model="filters.modality" class="select-field">
              <option value="ALL">Todas</option>
              <option
                v-for="modality in procurementModalityOptions"
                :key="modality"
                :value="modality"
              >
                {{ labelForProcurementModality(modality) }}
              </option>
            </select>
          </label>
        </div>

        <div class="users-table-wrap">
          <table class="users-table">
            <thead>
              <tr>
                <th>
                  <button
                    class="table-sort-button"
                    :class="{ 'table-sort-button--active': sortState.key === 'number' }"
                    type="button"
                    @click="toggleSort('number')"
                  >
                    {{ sortLabel("number", "Certame") }}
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
                <th>
                  <button
                    class="table-sort-button"
                    :class="{ 'table-sort-button--active': sortState.key === 'modality' }"
                    type="button"
                    @click="toggleSort('modality')"
                  >
                    {{ sortLabel("modality", "Modalidade") }}
                  </button>
                </th>
                <th>
                  <button
                    class="table-sort-button"
                    :class="{ 'table-sort-button--active': sortState.key === 'publishedAt' }"
                    type="button"
                    @click="toggleSort('publishedAt')"
                  >
                    {{ sortLabel("publishedAt", "Datas") }}
                  </button>
                </th>
                <th class="table-actions-header">Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="process in filteredProcesses" :key="process.id">
                <td class="table-stack-cell">
                  <strong>{{ process.number }}</strong>
                  <span>{{ process.title }}</span>
                </td>
                <td class="table-status-cell">
                  <span
                    class="status-pill"
                    :class="statusPillClassForProcurement(process.status)"
                  >
                    {{ labelForProcurementStatus(process.status) }}
                  </span>
                </td>
                <td class="table-meta-cell">{{ labelForProcurementModality(process.modality) }}</td>
                <td class="table-date-cell table-stack-cell">
                  <strong>Publicado: {{ formatDate(process.publishedAt) }}</strong>
                  <span>Abertura: {{ formatDate(process.openedAt) }}</span>
                  <span>Aprovação: {{ formatDate(process.homologatedAt) }}</span>
                </td>
                <td class="table-actions-cell procurement-actions-cell">
                  <div class="users-actions">
                    <button
                      v-if="canEdit && nextWorkflowStatus(process.status)"
                      class="table-action table-action--warning"
                      type="button"
                      :disabled="isSubmitting"
                      @click="advanceProcess(process)"
                    >
                      Avançar
                    </button>
                    <button
                      v-if="canEdit && process.status !== 'CANCELLED' && process.status !== 'CLOSED'"
                      class="table-action table-action--danger"
                      type="button"
                      :disabled="isSubmitting"
                      @click="cancelProcess(process)"
                    >
                      Cancelar
                    </button>
                    <button
                      v-if="canEdit"
                      class="table-action"
                      type="button"
                      :disabled="isSubmitting"
                      @click="editProcess(process)"
                    >
                      Editar
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div v-if="!isLoading && filteredProcesses.length === 0" class="users-empty-state">
            Nenhum certame encontrado com os filtros atuais.
          </div>
        </div>
      </article>

      <aside
        v-if="canEdit && isFormPanelOpen"
        class="panel-card users-form-card"
        :class="{ 'users-form-card--active': isFormActive }"
      >
        <div class="panel-card__header">
          <p class="users-section-label">
            {{ isEditing ? "Editar certame" : "Novo certame" }}
          </p>
          <h4>Cadastro e manutenção</h4>
        </div>

        <div class="inline-action-bar">
          <span>
            {{ isEditing ? "Revise a fase e as datas de referência antes de salvar." : "Preencha os dados iniciais para registrar o certame na base." }}
          </span>
        </div>

        <div class="detail-subsection">
          <strong>Orientação de cadastro</strong>
          <span>{{ statusGuidance }}</span>
          <span v-if="!canEditNumberAndModality">
            Número, modalidade e data de publicação ficam preservados após a abertura do certame.
          </span>
          <span v-if="!canEditOpenedAt">
            A data de abertura não pode mais ser alterada depois que o certame alcança a fase de avaliação.
          </span>
        </div>

        <form class="users-form" @submit.prevent="saveProcess">
          <label class="field">
            <div class="field-label-with-action">
              <span>Número</span>
              <button
                v-if="canEdit && !isEditing"
                class="table-action"
                type="button"
                @click="suggestProcessNumber"
              >
                Sugerir número
              </button>
            </div>
            <input
              v-model="draft.number"
              :class="{ 'input-error': Boolean(fieldErrors.number) }"
              type="text"
              placeholder="Ex.: PP-2026-014"
              required
              :disabled="!canEditNumberAndModality"
              @blur="validateProcessNumber"
            />
            <small v-if="fieldErrors.number" class="field-error">{{ fieldErrors.number }}</small>
          </label>

          <label class="field">
            <span>Título</span>
            <input
              v-model="draft.title"
              :class="{ 'input-error': Boolean(fieldErrors.title) }"
              type="text"
              placeholder="Ex.: Pesquisa de preços para assistência médica"
              required
              :disabled="!canEdit"
              @blur="validateProcessTitle"
            />
            <small v-if="fieldErrors.title" class="field-error">{{ fieldErrors.title }}</small>
          </label>

          <label class="field">
            <span>Modalidade</span>
            <select
              v-model="draft.modality"
              class="select-field"
              required
              :disabled="!canEditNumberAndModality"
            >
              <option
                v-for="modality in procurementModalityOptions"
                :key="modality"
                :value="modality"
              >
                {{ labelForProcurementModality(modality) }}
              </option>
            </select>
          </label>

          <label class="field">
            <span>Status</span>
            <select v-model="draft.status" class="select-field" required :disabled="!canEdit" @change="validateStatusDates">
              <option v-for="status in availableStatusOptions" :key="status" :value="status">
                {{ labelForProcurementStatus(status) }}
              </option>
            </select>
          </label>

          <div class="form-grid">
            <label class="field">
              <span>Publicado em</span>
              <input
                v-model="draft.publishedAt"
                :class="{ 'input-error': Boolean(fieldErrors.publishedAt) }"
                type="date"
                :disabled="!canEditPublishedAt"
                @blur="validateStatusDates"
              />
              <small v-if="fieldErrors.publishedAt" class="field-error">{{ fieldErrors.publishedAt }}</small>
            </label>

            <label class="field">
              <span>Abertura</span>
              <input
                v-model="draft.openedAt"
                :class="{ 'input-error': Boolean(fieldErrors.openedAt) }"
                type="date"
                :disabled="!canEditOpenedAt"
                @blur="validateStatusDates"
              />
              <small v-if="fieldErrors.openedAt" class="field-error">{{ fieldErrors.openedAt }}</small>
            </label>
          </div>

          <label class="field">
            <span>Aprovação</span>
            <input
              v-model="draft.homologatedAt"
              :class="{ 'input-error': Boolean(fieldErrors.homologatedAt) }"
              type="date"
              :disabled="!canEditHomologatedAt"
              @blur="validateStatusDates"
            />
            <small v-if="fieldErrors.homologatedAt" class="field-error">{{ fieldErrors.homologatedAt }}</small>
          </label>

          <label class="field">
            <span>Descrição</span>
            <textarea
              v-model="draft.description"
              rows="3"
              placeholder="Contexto resumido do processo de seleção."
              :disabled="!canEdit"
            />
          </label>

          <label class="field">
            <span>Observações</span>
            <textarea
              v-model="draft.notes"
              rows="3"
              placeholder="Anotações internas para acompanhamento do certame."
              :disabled="!canEdit"
            />
          </label>

          <p
            v-if="feedbackMessage"
            class="feedback users-feedback"
            :class="feedbackTone === 'error' ? 'feedback--error' : 'feedback--success'"
          >
            {{ feedbackMessage }}
          </p>

          <div class="users-form__actions">
            <button class="primary-button" type="submit" :disabled="isSubmitting">
              {{ isSubmitting ? "Salvando..." : isEditing ? "Salvar alterações" : "Cadastrar certame" }}
            </button>
            <button
              v-if="isEditing"
              class="ghost-button ghost-button--warning"
              type="button"
              @click="cancelEditing"
            >
              Cancelar edição
            </button>
            <button class="ghost-button" type="button" @click="resetForm">
              Limpar
            </button>
            <button
              v-if="!isEditing"
              class="ghost-button ghost-button--warning"
              type="button"
              @click="cancelEditing"
            >
              Fechar painel
            </button>
          </div>
        </form>
      </aside>

      <aside v-else-if="false" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Modo consulta</p>
          <h4>Acompanhamento dos certames sem edição direta</h4>
        </div>

        <div class="detail-subsection">
          <strong>Seu perfil atual é de consulta.</strong>
          <span>
            Use filtros, ordenação e exportação CSV para acompanhar o fluxo dos
            processos de seleção sem alterar fases ou datas.
          </span>
          <span>
            Avanço de etapa, cancelamento e manutenção cadastral permanecem disponíveis
            apenas para perfis com permissão operacional.
          </span>
        </div>
      </aside>
    </section>

    <ActionModal
      v-model="transitionModal.open"
      title="Avançar certame"
      :description="`Confirme a mudança do certame ${transitionModal.processNumber} para ${labelForProcurementStatus(transitionModal.nextStatus)}.`"
      confirm-label="Confirmar avanço"
      :confirm-disabled="isSubmitting"
      @confirm="confirmAdvanceProcess"
      @cancel="transitionModal.error = ''"
    >
      <label v-if="requiresDateForStatus(transitionModal.nextStatus)" class="field">
        <span>
          {{ transitionModal.nextStatus === "PUBLISHED"
            ? "Data de publicação"
            : transitionModal.nextStatus === "OPEN"
              ? "Data de abertura"
              : "Data de aprovação" }}
        </span>
        <input v-model="transitionModal.date" type="date" required />
      </label>
      <p v-if="transitionModal.error" class="feedback feedback--error">
        {{ transitionModal.error }}
      </p>
    </ActionModal>

    <ActionModal
      v-model="cancelModal.open"
      title="Cancelar certame"
      :description="`Confirme o cancelamento do certame ${cancelModal.processNumber}. Esta ação encerra o fluxo de seleção.`"
      confirm-label="Cancelar certame"
      confirm-tone="danger"
      :confirm-disabled="isSubmitting"
      @confirm="confirmCancelProcess"
    />
  </AppShell>
</template>
