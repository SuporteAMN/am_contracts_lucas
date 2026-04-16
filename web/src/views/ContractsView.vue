<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import ActionModal from "../components/ActionModal.vue";
import AppShell from "../components/AppShell.vue";
import { ApiError, apiDownload, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import { downloadCsv } from "../utils/csv";
import { canOperateDomain } from "../utils/permissions";
import {
  contractStatusOptions,
  contractTypeOptions,
  formatDate,
  labelForContractStatus,
  labelForContractType,
  labelForProcurementModality,
  labelForProcurementStatus,
  procurementModalityOptions,
  statusPillClassForContract,
  toDateInput,
  toIsoDateStartOfDay,
} from "../utils/domain";

type ContractType = (typeof contractTypeOptions)[number];
type ContractStatus = (typeof contractStatusOptions)[number];
type SortDirection = "asc" | "desc";
type ContractSortKey = "contractNumber" | "contractType" | "status" | "endDate" | "procurement";

type ProcurementProcessSummary = {
  id: string;
  number: string;
  title: string;
  status: string;
  modality: string;
};

type Contract = {
  id: string;
  contractNumber: string;
  title: string;
  contractedPartyName?: string | null;
  amendmentCount?: number;
  description?: string | null;
  contractType: ContractType;
  startDate: string;
  endDate: string;
  status: ContractStatus;
  statusReason?: string | null;
  terminatedAt?: string | null;
  procurementProcessId?: string | null;
  parentContractId?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
};

const statusReasonRequired = new Set<ContractStatus>(["RESCINDIDO", "ANULADO"]);
const statusesWithTerminationDate = new Set<ContractStatus>([
  "ENCERRADO",
  "RESCINDIDO",
  "ANULADO",
]);

const contractGuidance: Record<
  ContractType,
  {
    title: string;
    summary: string;
    parentRule: string;
    selectionTip: string;
  }
> = {
  PRINCIPAL: {
    title: "Cadastro de contrato principal",
    summary: "Use esta opção para contratos independentes na base contratual.",
    parentRule: "Não deve receber contrato pai.",
    selectionTip: "Vincule um certame apenas se o contrato tiver origem em um processo de seleção registrado.",
  },
  VINCULADO: {
    title: "Cadastro de contrato vinculado",
    summary: "Use esta opção para contratos derivados de um contrato principal já existente.",
    parentRule: "Exige a seleção de um contrato pai válido.",
    selectionTip: "Confirme o certame e o contrato pai antes de concluir o cadastro para evitar vínculos incorretos.",
  },
};

const auth = useAuthStore();
const contracts = ref<Contract[]>([]);
const procurementProcesses = ref<ProcurementProcessSummary[]>([]);
const isLoading = ref(false);
const isSubmitting = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const selectedContractId = ref<string | null>(null);
const isFormPanelOpen = ref(false);
const isQuickCreateProcurementOpen = ref(false);
const isCreatingProcurement = ref(false);
const isSuggestingContractNumber = ref(false);
const isContractStatusModalOpen = ref(false);
const quickProcurementFeedback = ref("");
const quickProcurementTone = ref<"success" | "error">("success");
const contractPendingStatusChange = ref<Contract | null>(null);

const draft = reactive({
  contractNumber: "",
  title: "",
  description: "",
  contractType: "PRINCIPAL" as ContractType,
  startDate: "",
  endDate: "",
  status: "ATIVO" as ContractStatus,
  statusReason: "",
  terminatedAt: "",
  procurementProcessId: "",
  parentContractId: "",
  notes: "",
});

const fieldErrors = reactive({
  contractNumber: "",
  title: "",
  startDate: "",
  endDate: "",
  parentContractId: "",
  statusReason: "",
  terminatedAt: "",
});

const quickProcurementDraft = reactive({
  number: "",
  title: "",
  modality: "PRICE_RESEARCH",
  publishedAt: "",
  description: "",
});

const statusChangeDraft = reactive({
  status: "ATIVO" as ContractStatus,
  statusReason: "",
  terminatedAt: "",
});

const filters = reactive({
  search: "",
  status: "ALL" as ContractStatus | "ALL",
  contractType: "ALL" as ContractType | "ALL",
});
const sortState = reactive({
  key: "contractNumber" as ContractSortKey,
  direction: "desc" as SortDirection,
});

const relationFilters = reactive({
  procurementSearch: "",
  parentContractSearch: "",
});

const canEdit = computed(() => canOperateDomain(auth.role));
const isEditing = computed(() => Boolean(selectedContractId.value));
const selectedContract = computed(
  () => contracts.value.find((item) => item.id === selectedContractId.value) || null,
);
const parentContractRequired = computed(() => draft.contractType === "VINCULADO");
const shouldShowStatusReason = computed(() => statusReasonRequired.has(draft.status));
const shouldShowTerminationDate = computed(() =>
  statusesWithTerminationDate.has(draft.status),
);
const activeGuidance = computed(() => contractGuidance[draft.contractType]);

const availableParentContracts = computed(() => {
  return contracts.value
    .filter((item) => item.contractType === "PRINCIPAL")
    .filter((item) => item.id !== selectedContractId.value);
});

const availableProcurementProcesses = computed(() => {
  return procurementProcesses.value
    .filter((item) => item.status !== "CANCELLED");
});

const selectedProcurementLabel = computed(() => {
  if (!draft.procurementProcessId) {
    return "Nenhum certame vinculado.";
  }

  const process = procurementProcesses.value.find(
    (item) => item.id === draft.procurementProcessId,
  );

  if (!process) {
    return "Certame selecionado não está disponível na lista carregada.";
  }

  return `${process.number} - ${process.title} (${labelForProcurementStatus(process.status)})`;
});

const selectedParentContractLabel = computed(() => {
  if (!draft.parentContractId) {
    return "Nenhum contrato pai selecionado.";
  }

  const contract = contracts.value.find((item) => item.id === draft.parentContractId);

  if (!contract) {
    return "Contrato pai selecionado não está disponível na lista carregada.";
  }

  return `${contract.contractNumber} - ${contract.title}`;
});

function procurementOptionLabel(process: ProcurementProcessSummary) {
  return `${process.number} - ${process.title} (${labelForProcurementStatus(process.status)})`;
}

function parentContractOptionLabel(contract: Contract) {
  return `${contract.contractNumber} - ${contract.title}`;
}

function applyParentContractDates(contract: Contract) {
  draft.startDate = toDateInput(contract.startDate);
  draft.endDate = toDateInput(contract.endDate);
  fieldErrors.startDate = "";
  fieldErrors.endDate = "";
}

const filteredContracts = computed(() => {
  const filtered = contracts.value.filter((contract) => {
    const search = filters.search.trim().toLowerCase();
    const matchesSearch =
      search.length === 0 ||
      contract.contractNumber.toLowerCase().includes(search) ||
      contract.title.toLowerCase().includes(search);
    const matchesStatus =
      filters.status === "ALL" || contract.status === filters.status;
    const matchesType =
      filters.contractType === "ALL" || contract.contractType === filters.contractType;

    return matchesSearch && matchesStatus && matchesType;
  });

  return [...filtered].sort((left, right) => {
    const factor = sortState.direction === "asc" ? 1 : -1;

    switch (sortState.key) {
      case "contractNumber":
        return factor * left.contractNumber.localeCompare(right.contractNumber, "pt-BR");
      case "contractType":
        return factor * left.contractType.localeCompare(right.contractType, "pt-BR");
      case "status":
        return factor * left.status.localeCompare(right.status, "pt-BR");
      case "procurement":
        return factor * procurementLabel(left.procurementProcessId).localeCompare(procurementLabel(right.procurementProcessId), "pt-BR");
      case "endDate":
      default:
        return factor * (new Date(left.endDate).getTime() - new Date(right.endDate).getTime());
    }
  });
});

const isFormActive = computed(
  () =>
    isFormPanelOpen.value &&
    (isEditing.value ||
      Boolean(draft.contractNumber.trim()) ||
      Boolean(draft.title.trim()) ||
      Boolean(draft.description.trim()) ||
      Boolean(draft.statusReason.trim()) ||
      Boolean(draft.terminatedAt) ||
      Boolean(draft.procurementProcessId) ||
      Boolean(draft.parentContractId) ||
      Boolean(draft.notes.trim()) ||
      Boolean(draft.startDate) ||
      Boolean(draft.endDate)),
);

function setFeedback(message: string, tone: "success" | "error" = "success") {
  feedbackMessage.value = message;
  feedbackTone.value = tone;
}

function resetTransientUiState() {
  feedbackMessage.value = "";
  feedbackTone.value = "success";
  quickProcurementFeedback.value = "";
  quickProcurementTone.value = "success";
}

function clearFieldErrors() {
  fieldErrors.contractNumber = "";
  fieldErrors.title = "";
  fieldErrors.startDate = "";
  fieldErrors.endDate = "";
  fieldErrors.parentContractId = "";
  fieldErrors.statusReason = "";
  fieldErrors.terminatedAt = "";
}

function validateContractNumber() {
  if (isEditing.value) {
    fieldErrors.contractNumber = "";
    return true;
  }

  if (!draft.contractNumber.trim()) {
    fieldErrors.contractNumber = "Informe o número do contrato.";
    return false;
  }

  fieldErrors.contractNumber = "";
  return true;
}

function validateContractTitle() {
  if (!draft.title.trim()) {
    fieldErrors.title = "Informe o título do contrato.";
    return false;
  }

  fieldErrors.title = "";
  return true;
}

function validateContractDates() {
  fieldErrors.startDate = "";
  fieldErrors.endDate = "";
  fieldErrors.terminatedAt = "";

  let isValid = true;

  if (!draft.startDate) {
    fieldErrors.startDate = "Informe a data de início.";
    isValid = false;
  }

  if (!draft.endDate) {
    fieldErrors.endDate = "Informe a data de fim.";
    isValid = false;
  }

  if (draft.startDate && draft.endDate && draft.startDate > draft.endDate) {
    fieldErrors.endDate = "A data de fim não pode ser anterior à data de início.";
    isValid = false;
  }

  if (shouldShowTerminationDate.value && draft.terminatedAt && draft.startDate) {
    if (draft.terminatedAt < draft.startDate) {
      fieldErrors.terminatedAt =
        "A data de encerramento não pode ser anterior à data de início.";
      isValid = false;
    }
  }

  return isValid;
}

function validateContractRelations() {
  fieldErrors.parentContractId = "";
  fieldErrors.statusReason = "";

  let isValid = true;

  if (parentContractRequired.value && !draft.parentContractId) {
    fieldErrors.parentContractId = "Selecione o contrato pai.";
    isValid = false;
  }

  if (shouldShowStatusReason.value && !draft.statusReason.trim()) {
    fieldErrors.statusReason =
      "Informe o motivo para contratos rescindidos ou anulados.";
    isValid = false;
  }

  return isValid;
}

function applyApiFieldErrors(error: ApiError) {
  error.errors?.forEach((item) => {
    if (item.field === "contractNumber") fieldErrors.contractNumber = item.message;
    if (item.field === "title") fieldErrors.title = item.message;
    if (item.field === "startDate") fieldErrors.startDate = item.message;
    if (item.field === "endDate") fieldErrors.endDate = item.message;
    if (item.field === "parentContractId") fieldErrors.parentContractId = item.message;
    if (item.field === "statusReason") fieldErrors.statusReason = item.message;
    if (item.field === "terminatedAt") fieldErrors.terminatedAt = item.message;
  });
}

function setQuickProcurementFeedback(
  message: string,
  tone: "success" | "error" = "success",
) {
  quickProcurementFeedback.value = message;
  quickProcurementTone.value = tone;
}

function procurementLabel(id?: string | null) {
  if (!id) {
    return "Sem certame vinculado";
  }

  const process = procurementProcesses.value.find((item) => item.id === id);

  if (!process) {
    return "Certame não carregado";
  }

  return `${process.number} - ${process.title}`;
}

function syncProcurementSelection() {
  const search = relationFilters.procurementSearch.trim().toLowerCase();

  if (!search) {
    draft.procurementProcessId = "";
    return;
  }

  const exactMatch = availableProcurementProcesses.value.find((process) => {
    const fullLabel = procurementOptionLabel(process).toLowerCase();
    return (
      fullLabel === search ||
      process.number.toLowerCase() === search ||
      process.title.toLowerCase() === search
    );
  });

  const partialMatches = availableProcurementProcesses.value.filter((process) => {
    const fullLabel = procurementOptionLabel(process).toLowerCase();
    return (
      fullLabel.includes(search) ||
      process.number.toLowerCase().includes(search) ||
      process.title.toLowerCase().includes(search)
    );
  });

  const match = exactMatch ?? (partialMatches.length === 1 ? partialMatches[0] : null);

  draft.procurementProcessId = match?.id ?? "";

  if (match) {
    relationFilters.procurementSearch = procurementOptionLabel(match);
  }
}

function syncParentContractSelection() {
  const search = relationFilters.parentContractSearch.trim().toLowerCase();

  if (!search) {
    draft.parentContractId = "";
    validateContractRelations();
    return;
  }

  const exactMatch = availableParentContracts.value.find((contract) => {
    const fullLabel = parentContractOptionLabel(contract).toLowerCase();
    return (
      fullLabel === search ||
      contract.contractNumber.toLowerCase() === search ||
      contract.title.toLowerCase() === search
    );
  });

  const partialMatches = availableParentContracts.value.filter((contract) => {
    const fullLabel = parentContractOptionLabel(contract).toLowerCase();
    return (
      fullLabel.includes(search) ||
      contract.contractNumber.toLowerCase().includes(search) ||
      contract.title.toLowerCase().includes(search)
    );
  });

  const match = exactMatch ?? (partialMatches.length === 1 ? partialMatches[0] : null);

  draft.parentContractId = match?.id ?? "";

  if (match) {
    relationFilters.parentContractSearch = parentContractOptionLabel(match);
    fieldErrors.parentContractId = "";
  }

  if (match && !isEditing.value) {
    applyParentContractDates(match);
  }

  validateContractRelations();
}

function exportContractsCsv() {
  downloadCsv(
    "contratos.csv",
    filteredContracts.value,
    [
      {
        header: "Número",
        value: (contract) => contract.contractNumber,
        preserveAsTextForExcel: true,
      },
      { header: "Título", value: (contract) => contract.title },
      {
        header: "Tipo",
        value: (contract) => labelForContractType(contract.contractType),
      },
      {
        header: "Status",
        value: (contract) => labelForContractStatus(contract.status),
      },
      { header: "Início", value: (contract) => formatDate(contract.startDate) },
      { header: "Fim", value: (contract) => formatDate(contract.endDate) },
      {
        header: "Encerramento",
        value: (contract) => formatDate(contract.terminatedAt),
      },
      {
        header: "Certame",
        value: (contract) => procurementLabel(contract.procurementProcessId),
      },
      {
        header: "Contrato pai",
        value: (contract) =>
          contract.parentContractId
            ? (contracts.value.find((item) => item.id === contract.parentContractId)
                ?.contractNumber || "Contrato não carregado")
            : "",
      },
      { header: "Atualizado em", value: (contract) => formatDate(contract.updatedAt) },
    ],
  );
}

function clearFilters() {
  filters.search = "";
  filters.status = "ALL";
  filters.contractType = "ALL";
}

async function exportContractsWorkbook() {
  if (!auth.accessToken) {
    return;
  }

  try {
    const { blob, fileName } = await apiDownload(
      "/contracts/reports/expiring-workbook",
      {
        token: auth.accessToken,
      },
    );

    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(objectUrl);
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível exportar o Excel de contratos.",
      "error",
    );
  }
}

async function suggestContractNumber() {
  if (!auth.accessToken || !canEdit.value || isEditing.value) {
    return;
  }

  isSuggestingContractNumber.value = true;

  try {
    const suggestion = await apiRequest<{
      contractNumber: string;
      year: number;
      sequence: number;
    }>("/contracts/suggest-number", {
      token: auth.accessToken,
    });

    draft.contractNumber = suggestion.contractNumber;
    fieldErrors.contractNumber = "";
    setFeedback(
      `Número sugerido: ${suggestion.contractNumber} (${suggestion.sequence}º contrato identificado para ${suggestion.year}).`,
    );
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível sugerir o número do contrato.",
      "error",
    );
  } finally {
    isSuggestingContractNumber.value = false;
  }
}

function toggleSort(key: ContractSortKey) {
  if (sortState.key === key) {
    sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    return;
  }

  sortState.key = key;
  sortState.direction = key === "endDate" ? "desc" : "asc";
}

function sortLabel(key: ContractSortKey, label: string) {
  if (sortState.key !== key) {
    return label;
  }

  return `${label} ${sortState.direction === "asc" ? "↑" : "↓"}`;
}

function syncConditionalFields() {
  if (!parentContractRequired.value) {
    draft.parentContractId = "";
    relationFilters.parentContractSearch = "";
    fieldErrors.parentContractId = "";
  }

  if (!shouldShowStatusReason.value) {
    draft.statusReason = "";
    fieldErrors.statusReason = "";
  }

  if (!shouldShowTerminationDate.value) {
    draft.terminatedAt = "";
    fieldErrors.terminatedAt = "";
  }
}

function resetForm() {
  selectedContractId.value = null;
  draft.contractNumber = "";
  draft.title = "";
  draft.description = "";
  draft.contractType = "PRINCIPAL";
  draft.startDate = "";
  draft.endDate = "";
  draft.status = "ATIVO";
  draft.statusReason = "";
  draft.terminatedAt = "";
  draft.procurementProcessId = "";
  draft.parentContractId = "";
  draft.notes = "";
  relationFilters.procurementSearch = "";
  relationFilters.parentContractSearch = "";
  isQuickCreateProcurementOpen.value = false;
  quickProcurementFeedback.value = "";
  resetQuickProcurementForm();
  clearFieldErrors();
}

function openCreateContractForm() {
  resetForm();
  feedbackMessage.value = "";
  isFormPanelOpen.value = true;
}

function resetQuickProcurementForm() {
  quickProcurementDraft.number = "";
  quickProcurementDraft.title = "";
  quickProcurementDraft.modality = "PRICE_RESEARCH";
  quickProcurementDraft.publishedAt = "";
  quickProcurementDraft.description = "";
}

function openQuickCreateProcurement() {
  isQuickCreateProcurementOpen.value = true;
  quickProcurementFeedback.value = "";
}

function promptChangeContractStatus(contract: Contract) {
  contractPendingStatusChange.value = contract;
  statusChangeDraft.status = contract.status;
  statusChangeDraft.statusReason = contract.statusReason ?? "";
  statusChangeDraft.terminatedAt = toDateInput(contract.terminatedAt);
  isContractStatusModalOpen.value = true;
}

function resetContractStatusModal() {
  contractPendingStatusChange.value = null;
  statusChangeDraft.status = "ATIVO";
  statusChangeDraft.statusReason = "";
  statusChangeDraft.terminatedAt = "";
}

function closeQuickCreateProcurement() {
  isQuickCreateProcurementOpen.value = false;
  quickProcurementFeedback.value = "";
  resetQuickProcurementForm();
}

function cancelEditing() {
  resetForm();
  feedbackMessage.value = "";
  isFormPanelOpen.value = false;
}

function editContract(contract: Contract) {
  isFormPanelOpen.value = true;
  selectedContractId.value = contract.id;
  draft.contractNumber = contract.contractNumber;
  draft.title = contract.title;
  draft.description = contract.description || "";
  draft.contractType = contract.contractType;
  draft.startDate = toDateInput(contract.startDate);
  draft.endDate = toDateInput(contract.endDate);
  draft.status = contract.status;
  draft.statusReason = contract.statusReason || "";
  draft.terminatedAt = toDateInput(contract.terminatedAt);
  draft.procurementProcessId = contract.procurementProcessId || "";
  draft.parentContractId = contract.parentContractId || "";
  draft.notes = contract.notes || "";
  relationFilters.procurementSearch = selectedProcurementLabel.value.startsWith("Nenhum")
    ? ""
    : selectedProcurementLabel.value;
  relationFilters.parentContractSearch = selectedParentContractLabel.value.startsWith("Nenhum")
    ? ""
    : selectedParentContractLabel.value;
  syncConditionalFields();
  clearFieldErrors();
  feedbackMessage.value = "";
}

async function loadContracts() {
  if (!auth.accessToken) {
    return;
  }

  isLoading.value = true;

  try {
    const [loadedContracts, loadedProcesses] = await Promise.all([
      apiRequest<Contract[]>("/contracts", { token: auth.accessToken }),
      apiRequest<ProcurementProcessSummary[]>("/procurement-processes", {
        token: auth.accessToken,
      }),
    ]);

    contracts.value = loadedContracts;
      procurementProcesses.value = loadedProcesses;
      relationFilters.procurementSearch = draft.procurementProcessId
        ? selectedProcurementLabel.value
        : relationFilters.procurementSearch;
      relationFilters.parentContractSearch = draft.parentContractId
        ? selectedParentContractLabel.value
        : relationFilters.parentContractSearch;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível carregar os contratos.",
      "error",
    );
  } finally {
    isLoading.value = false;
  }
}

async function saveContract() {
  if (!auth.accessToken || !canEdit.value) {
    return;
  }

  syncConditionalFields();

  clearFieldErrors();

  const isNumberValid = validateContractNumber();
  const isTitleValid = validateContractTitle();
  const areDatesValid = validateContractDates();
  const areRelationsValid = validateContractRelations();
  const isValid =
    isNumberValid && isTitleValid && areDatesValid && areRelationsValid;

  if (!isValid) {
    setFeedback("Revise os campos destacados antes de salvar.", "error");
    return;
  }

  isSubmitting.value = true;

  const payload = {
    title: draft.title,
    description: draft.description || undefined,
    contractType: draft.contractType,
    startDate: toIsoDateStartOfDay(draft.startDate),
    endDate: toIsoDateStartOfDay(draft.endDate),
    status: draft.status,
    statusReason: draft.statusReason || undefined,
    terminatedAt: toIsoDateStartOfDay(draft.terminatedAt),
    procurementProcessId: draft.procurementProcessId || undefined,
    parentContractId: draft.parentContractId || undefined,
    notes: draft.notes || undefined,
  };

  try {
    if (isEditing.value && selectedContractId.value) {
      const updated = await apiRequest<Contract>(
        `/contracts/${selectedContractId.value}`,
        {
          method: "PUT",
          token: auth.accessToken,
          body: payload,
        },
      );

      contracts.value = contracts.value.map((contract) =>
        contract.id === updated.id ? updated : contract,
      );
      setFeedback("Contrato atualizado com sucesso.");
    } else {
      const created = await apiRequest<Contract>("/contracts", {
        method: "POST",
        token: auth.accessToken,
        body: {
          contractNumber: draft.contractNumber,
          ...payload,
        },
      });

      contracts.value = [created, ...contracts.value];
      setFeedback("Contrato cadastrado com sucesso.");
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
        : "Não foi possível salvar o contrato.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

async function confirmContractStatusChange() {
  if (!auth.accessToken || !canEdit.value || !contractPendingStatusChange.value) {
    return;
  }

  const targetContract = contractPendingStatusChange.value;
  const selectedStatus = statusChangeDraft.status;
  const requiresReason = statusReasonRequired.has(selectedStatus);
  const hasTerminationDate = statusesWithTerminationDate.has(selectedStatus);
  const trimmedReason = statusChangeDraft.statusReason.trim();

  if (requiresReason && !trimmedReason) {
    setFeedback("Informe o motivo para contratos rescindidos ou anulados.", "error");
    return;
  }

  isSubmitting.value = true;

  try {
    const updated = await apiRequest<Contract>(`/contracts/${targetContract.id}`, {
      method: "PUT",
      token: auth.accessToken,
      body: {
        status: selectedStatus,
        statusReason: requiresReason ? trimmedReason : null,
        terminatedAt:
          hasTerminationDate && statusChangeDraft.terminatedAt
            ? toIsoDateStartOfDay(statusChangeDraft.terminatedAt)
            : null,
      },
    });

    contracts.value = contracts.value.map((contract) =>
      contract.id === updated.id ? updated : contract,
    );

    if (selectedContractId.value === updated.id) {
      draft.status = updated.status;
      draft.statusReason = updated.statusReason ?? "";
      draft.terminatedAt = toDateInput(updated.terminatedAt);
      syncConditionalFields();
    }

    setFeedback(`Status do contrato ${updated.contractNumber} atualizado com sucesso.`);
    isContractStatusModalOpen.value = false;
    resetContractStatusModal();
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível alterar o status do contrato.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

async function createProcurementInline() {
  if (!auth.accessToken || !canEdit.value) {
    return;
  }

  isCreatingProcurement.value = true;
  quickProcurementFeedback.value = "";

  try {
    const created = await apiRequest<ProcurementProcessSummary>(
      "/procurement-processes",
      {
        method: "POST",
        token: auth.accessToken,
        body: {
          number: quickProcurementDraft.number,
          title: quickProcurementDraft.title,
          modality: quickProcurementDraft.modality,
          status: quickProcurementDraft.publishedAt ? "PUBLISHED" : "PLANNED",
          publishedAt: toIsoDateStartOfDay(quickProcurementDraft.publishedAt),
          description: quickProcurementDraft.description || undefined,
        },
      },
    );

      procurementProcesses.value = [created, ...procurementProcesses.value];
      draft.procurementProcessId = created.id;
      relationFilters.procurementSearch = procurementOptionLabel(created);
      setQuickProcurementFeedback("Certame cadastrado e selecionado no contrato.");
    setFeedback("Certame criado no fluxo do contrato.");
    closeQuickCreateProcurement();
  } catch (error) {
    setQuickProcurementFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível cadastrar o certame neste fluxo.",
      "error",
    );
  } finally {
    isCreatingProcurement.value = false;
  }
}

onMounted(loadContracts);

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
            <p class="users-section-label">Contratos cadastrados</p>
            <h4>{{ isLoading ? "Carregando..." : `${filteredContracts.length} registros` }}</h4>
          </div>
          <div class="users-actions">
            <button
              v-if="canEdit && !isFormPanelOpen"
              class="primary-button"
              type="button"
              @click="openCreateContractForm"
            >
              Novo contrato
            </button>
            <button class="ghost-button" type="button" @click="exportContractsCsv">
              Exportar CSV
            </button>
            <button class="ghost-button" type="button" @click="exportContractsWorkbook">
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
            <input v-model="filters.search" type="text" placeholder="Número ou título" />
          </label>

          <label class="field users-toolbar__field">
            <span>Status</span>
            <select v-model="filters.status" class="select-field">
              <option value="ALL">Todos</option>
              <option v-for="status in contractStatusOptions" :key="status" :value="status">
                {{ labelForContractStatus(status) }}
              </option>
            </select>
          </label>

          <label class="field users-toolbar__field">
            <span>Tipo</span>
            <select v-model="filters.contractType" class="select-field">
              <option value="ALL">Todos</option>
              <option v-for="type in contractTypeOptions" :key="type" :value="type">
                {{ labelForContractType(type) }}
              </option>
            </select>
          </label>
        </div>

        <div class="users-table-wrap">
          <table class="users-table">
            <thead>
              <tr>
                <th class="table-cell-left"><button class="table-sort-button" :class="{ 'table-sort-button--active': sortState.key === 'contractNumber' }" type="button" @click="toggleSort('contractNumber')">{{ sortLabel("contractNumber", "Contrato") }}</button></th>
                <th><button class="table-sort-button" :class="{ 'table-sort-button--active': sortState.key === 'contractType' }" type="button" @click="toggleSort('contractType')">{{ sortLabel("contractType", "Tipo") }}</button></th>
                <th><button class="table-sort-button" :class="{ 'table-sort-button--active': sortState.key === 'status' }" type="button" @click="toggleSort('status')">{{ sortLabel("status", "Status") }}</button></th>
                <th><button class="table-sort-button" :class="{ 'table-sort-button--active': sortState.key === 'endDate' }" type="button" @click="toggleSort('endDate')">{{ sortLabel("endDate", "Vigência") }}</button></th>
                <th><button class="table-sort-button" :class="{ 'table-sort-button--active': sortState.key === 'procurement' }" type="button" @click="toggleSort('procurement')">{{ sortLabel("procurement", "Certame") }}</button></th>
                <th>Aditivos</th>
                <th class="table-actions-header">Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="contract in filteredContracts" :key="contract.id">
                <td class="table-stack-cell table-cell-left">
                  <div class="table-cell-inner table-cell-inner--left">
                    <strong>{{ contract.contractNumber }}</strong>
                    <span>{{ contract.title }}</span>
                    <span v-if="contract.contractedPartyName">
                      Contratado: {{ contract.contractedPartyName }}
                    </span>
                  </div>
                </td>
                <td class="table-meta-cell">{{ labelForContractType(contract.contractType) }}</td>
                <td class="table-status-cell">
                  <button
                    v-if="canEdit"
                    class="status-pill status-pill--button"
                    :class="statusPillClassForContract(contract.status)"
                    type="button"
                    :title="`Alterar status de ${contract.contractNumber}`"
                    @click="promptChangeContractStatus(contract)"
                  >
                    {{ labelForContractStatus(contract.status) }}
                  </button>
                  <span
                    v-else
                    class="status-pill"
                    :class="statusPillClassForContract(contract.status)"
                  >
                    {{ labelForContractStatus(contract.status) }}
                  </span>
                </td>
                <td class="table-date-cell table-stack-cell">
                  <strong>{{ formatDate(contract.endDate) }}</strong>
                  <span>Início: {{ formatDate(contract.startDate) }}</span>
                </td>
                <td class="table-stack-cell">{{ procurementLabel(contract.procurementProcessId) }}</td>
                <td class="table-status-cell">
                  <RouterLink
                    class="table-action"
                    :to="{
                      name: 'contract-detail',
                      params: { id: contract.id },
                      query: { tab: 'amendments' },
                    }"
                  >
                    {{ contract.amendmentCount ?? 0 }}
                  </RouterLink>
                </td>
                <td class="table-actions-cell">
                  <div class="users-actions">
                    <RouterLink
                      class="table-action"
                      :to="{ name: 'contract-detail', params: { id: contract.id } }"
                    >
                      Abrir
                    </RouterLink>
                    <button
                      v-if="canEdit"
                      class="table-action"
                      type="button"
                      @click="editContract(contract)"
                    >
                      Editar
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div v-if="!isLoading && filteredContracts.length === 0" class="users-empty-state">
            Nenhum contrato encontrado com os filtros atuais.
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
            {{ isEditing ? "Editar contrato" : "Novo contrato" }}
          </p>
          <h4>{{ activeGuidance.title }}</h4>
        </div>

        <div class="inline-action-bar">
          <span>
            {{ isEditing ? "Revise os dados e salve as alterações quando concluir." : "Preencha os dados mínimos para registrar o contrato na base." }}
          </span>
        </div>

        <div class="detail-subsection contract-guidance-card">
          <p class="users-section-label">Orientação de cadastro</p>
          <strong>{{ labelForContractType(draft.contractType) }}</strong>
          <span>{{ activeGuidance.summary }}</span>
          <span><strong>Regra do vínculo:</strong> {{ activeGuidance.parentRule }}</span>
          <span><strong>Certame:</strong> {{ activeGuidance.selectionTip }}</span>
          <span v-if="parentContractRequired">
            <strong>Contrato pai:</strong> selecione apenas contratos principais já cadastrados.
          </span>
          <span v-if="shouldShowStatusReason">
            <strong>Motivo do status:</strong> obrigatório para contratos rescindidos ou anulados.
          </span>
          <span v-if="shouldShowTerminationDate">
            <strong>Data de encerramento:</strong> informe quando o contrato já tiver sido encerrado, rescindido ou anulado.
          </span>
          <span v-if="isEditing">
            <strong>Próximo passo:</strong> após salvar, abra o detalhe do contrato para incluir partes, serviços, aditivos e documentos.
          </span>
        </div>

        <form class="users-form" @submit.prevent="saveContract">
          <label class="field">
            <span>Número</span>
            <div class="inline-action-bar inline-action-bar--tight">
              <span>Identificador principal do contrato na base.</span>
              <button
                v-if="canEdit && !isEditing"
                class="ghost-button"
                type="button"
                :disabled="isSuggestingContractNumber"
                @click="suggestContractNumber"
              >
                {{ isSuggestingContractNumber ? "Sugerindo..." : "Sugerir número" }}
              </button>
            </div>
            <input
              v-model="draft.contractNumber"
              :class="{ 'input-error': Boolean(fieldErrors.contractNumber) }"
              type="text"
              placeholder="Ex.: CT-014-2026"
              required
              :disabled="!canEdit || isEditing"
              @blur="validateContractNumber"
            />
            <small v-if="fieldErrors.contractNumber" class="field-error">{{ fieldErrors.contractNumber }}</small>
          </label>

          <label class="field">
            <span>Título</span>
            <input
              v-model="draft.title"
              :class="{ 'input-error': Boolean(fieldErrors.title) }"
              type="text"
              placeholder="Ex.: Contrato de assistência médica dos colaboradores"
              required
              :disabled="!canEdit"
              @blur="validateContractTitle"
            />
            <small v-if="fieldErrors.title" class="field-error">{{ fieldErrors.title }}</small>
          </label>

          <div class="form-grid">
            <label class="field">
              <span>Tipo</span>
              <select
                v-model="draft.contractType"
                class="select-field"
                :disabled="!canEdit"
                @change="syncConditionalFields"
              >
                <option v-for="type in contractTypeOptions" :key="type" :value="type">
                  {{ labelForContractType(type) }}
                </option>
              </select>
            </label>

            <label class="field">
              <span>Status</span>
              <select
                v-model="draft.status"
                class="select-field"
                :disabled="!canEdit"
                @change="syncConditionalFields"
              >
                <option v-for="status in contractStatusOptions" :key="status" :value="status">
                  {{ labelForContractStatus(status) }}
                </option>
              </select>
            </label>
          </div>

          <label v-if="parentContractRequired" class="field">
            <span>Contrato pai</span>
            <input
              v-model="relationFilters.parentContractSearch"
              list="contract-parent-options"
              type="text"
              placeholder="Digite ou selecione o contrato principal"
              :disabled="!canEdit"
              :class="{ 'input-error': Boolean(fieldErrors.parentContractId) }"
              @input="syncParentContractSelection"
              @blur="syncParentContractSelection"
            />
            <datalist id="contract-parent-options">
              <option
                v-for="contract in availableParentContracts"
                :key="contract.id"
                :value="parentContractOptionLabel(contract)"
              />
            </datalist>
            <small v-if="fieldErrors.parentContractId" class="field-error">{{ fieldErrors.parentContractId }}</small>
          </label>

          <div class="form-grid">
            <label class="field">
              <span>Início</span>
              <input
                v-model="draft.startDate"
                :class="{ 'input-error': Boolean(fieldErrors.startDate) }"
                type="date"
                required
                :disabled="!canEdit"
                @blur="validateContractDates"
              />
              <small v-if="fieldErrors.startDate" class="field-error">{{ fieldErrors.startDate }}</small>
            </label>

            <label class="field">
              <span>Fim</span>
              <input
                v-model="draft.endDate"
                :class="{ 'input-error': Boolean(fieldErrors.endDate) }"
                type="date"
                required
                :disabled="!canEdit"
                @blur="validateContractDates"
              />
              <small v-if="fieldErrors.endDate" class="field-error">{{ fieldErrors.endDate }}</small>
            </label>
          </div>

          <label class="field">
            <span>Certame</span>
            <input
              v-model="relationFilters.procurementSearch"
              list="contract-procurement-options"
              type="text"
              placeholder="Digite ou selecione um certame"
              :disabled="!canEdit"
              @input="syncProcurementSelection"
              @blur="syncProcurementSelection"
            />
            <datalist id="contract-procurement-options">
              <option
                v-for="process in availableProcurementProcesses"
                :key="process.id"
                :value="procurementOptionLabel(process)"
              />
            </datalist>
          </label>

          <div v-if="canEdit" class="inline-action-bar">
            <button
              class="ghost-button"
              type="button"
              @click="
                isQuickCreateProcurementOpen
                  ? closeQuickCreateProcurement()
                  : openQuickCreateProcurement()
              "
            >
              {{ isQuickCreateProcurementOpen ? "Fechar cadastro rápido" : "Novo certame" }}
            </button>
            <span>Cadastre um certame sem sair do fluxo do contrato.</span>
          </div>

          <div
            v-if="isQuickCreateProcurementOpen"
            class="detail-subsection inline-create-card"
          >
            <strong>Cadastro rápido de certame</strong>
            <span>
              Use este bloco para registrar um novo certame e já vinculá-lo ao contrato em andamento.
            </span>

            <div class="form-grid">
              <label class="field">
                <span>Número</span>
                <input
                  v-model="quickProcurementDraft.number"
                  type="text"
                  placeholder="Ex.: PP-2026-014"
                  :disabled="isCreatingProcurement"
                />
              </label>

              <label class="field">
                <span>Modalidade</span>
                <select
                  v-model="quickProcurementDraft.modality"
                  class="select-field"
                  :disabled="isCreatingProcurement"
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
            </div>

            <label class="field">
              <span>Título</span>
              <input
                v-model="quickProcurementDraft.title"
                type="text"
                placeholder="Ex.: Pesquisa de preços para assistência médica"
                :disabled="isCreatingProcurement"
              />
            </label>

            <label class="field">
              <span>Data de publicação</span>
              <input
                v-model="quickProcurementDraft.publishedAt"
                type="date"
                :disabled="isCreatingProcurement"
              />
            </label>

            <label class="field">
              <span>Descrição</span>
              <textarea
                v-model="quickProcurementDraft.description"
                rows="2"
                placeholder="Contexto resumido do processo de seleção."
                :disabled="isCreatingProcurement"
              />
            </label>

            <p
              v-if="quickProcurementFeedback"
              class="feedback"
              :class="
                quickProcurementTone === 'error'
                  ? 'feedback--error'
                  : 'feedback--success'
              "
            >
              {{ quickProcurementFeedback }}
            </p>

            <div class="users-form__actions">
              <button
                class="primary-button"
                type="button"
                :disabled="
                  isCreatingProcurement ||
                  !quickProcurementDraft.number.trim() ||
                  !quickProcurementDraft.title.trim()
                "
                @click="createProcurementInline"
              >
                {{ isCreatingProcurement ? "Cadastrando..." : "Cadastrar e selecionar" }}
              </button>
              <button
                class="ghost-button ghost-button--warning"
                type="button"
                :disabled="isCreatingProcurement"
                @click="closeQuickCreateProcurement"
              >
                Cancelar
              </button>
            </div>
          </div>

          <label v-if="shouldShowStatusReason" class="field">
            <span>Motivo do status</span>
            <input
              v-model="draft.statusReason"
              :class="{ 'input-error': Boolean(fieldErrors.statusReason) }"
              type="text"
              placeholder="Explique resumidamente o motivo da rescisão ou anulação"
              :disabled="!canEdit"
              @blur="validateContractRelations"
            />
            <small v-if="fieldErrors.statusReason" class="field-error">{{ fieldErrors.statusReason }}</small>
          </label>

          <label v-if="shouldShowTerminationDate" class="field">
            <span>Data de encerramento</span>
            <input v-model="draft.terminatedAt" :class="{ 'input-error': Boolean(fieldErrors.terminatedAt) }" type="date" :disabled="!canEdit" @blur="validateContractDates" />
            <small v-if="fieldErrors.terminatedAt" class="field-error">{{ fieldErrors.terminatedAt }}</small>
          </label>

          <label class="field">
            <span>Descrição</span>
            <textarea
              v-model="draft.description"
              rows="3"
              placeholder="Resumo executivo do objeto contratual."
              :disabled="!canEdit"
            />
          </label>

          <label class="field">
            <span>Observações</span>
            <textarea
              v-model="draft.notes"
              rows="3"
              placeholder="Informações adicionais para a operação e acompanhamento."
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
            <button class="primary-button" type="submit" :disabled="isSubmitting || !canEdit">
              {{ isSubmitting ? "Salvando..." : isEditing ? "Salvar alterações" : "Cadastrar contrato" }}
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

        <div class="side-note-card">
          <p class="users-section-label">Fluxo operacional</p>
          <span>
            A gestão de partes, serviços, aditivos e documentos fica centralizada
            no detalhe do contrato.
          </span>
          <span v-if="selectedContract">
            <strong>Próximo passo:</strong> abra o detalhe do contrato para completar a operação.
          </span>
        </div>
      </aside>

      <aside v-else-if="false" class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Modo consulta</p>
          <h4>Visualização contratual para leitura e acompanhamento</h4>
        </div>

        <div class="detail-subsection contract-guidance-card">
          <strong>Seu perfil está em modo de consulta.</strong>
          <span>
            Use os filtros, a ordenação, a exportação CSV e o detalhe do contrato
            para acompanhar a base contratual sem risco de alteração.
          </span>
          <span>
            O cadastro e a edição de contratos permanecem disponíveis apenas para
            perfis com permissão operacional.
          </span>
        </div>

        <div class="side-note-card">
          <p class="users-section-label">Ações disponíveis</p>
          <span>Abra um contrato para consultar partes, serviços, aditivos e documentos.</span>
          <span>Use a exportação CSV para apoiar reports e compartilhamentos externos.</span>
        </div>
      </aside>
    </section>
  </AppShell>

  <ActionModal
    v-model="isContractStatusModalOpen"
    title="Alterar status do contrato"
    :description="
      contractPendingStatusChange
        ? `Defina o novo status para ${contractPendingStatusChange.contractNumber}.`
        : 'Defina o novo status do contrato.'
    "
    confirm-label="Confirmar alteração"
    :confirm-disabled="isSubmitting"
    @confirm="confirmContractStatusChange"
    @cancel="resetContractStatusModal"
  >
    <label class="field">
      <span>Novo status</span>
      <select v-model="statusChangeDraft.status" class="select-field" required>
        <option v-for="status in contractStatusOptions" :key="status" :value="status">
          {{ labelForContractStatus(status) }}
        </option>
      </select>
    </label>

    <label v-if="statusReasonRequired.has(statusChangeDraft.status)" class="field">
      <span>Motivo do status</span>
      <input
        v-model="statusChangeDraft.statusReason"
        type="text"
        placeholder="Explique resumidamente o motivo da rescisão ou anulação"
      />
    </label>

    <label v-if="statusesWithTerminationDate.has(statusChangeDraft.status)" class="field">
      <span>Data de encerramento</span>
      <input v-model="statusChangeDraft.terminatedAt" type="date" />
    </label>
  </ActionModal>
</template>
