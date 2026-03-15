<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { RouterLink } from "vue-router";
import AppShell from "../components/AppShell.vue";
import { ApiError, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import {
  contractStatusOptions,
  contractTypeOptions,
  formatDate,
  labelForContractStatus,
  labelForContractType,
  labelForProcurementStatus,
  toDateTimeLocalInput,
  toIsoDateTime,
} from "../utils/domain";

type ContractType = (typeof contractTypeOptions)[number];
type ContractStatus = (typeof contractStatusOptions)[number];

type ProcurementProcessSummary = {
  id: string;
  number: string;
  title: string;
  status: string;
};

type Contract = {
  id: string;
  contractNumber: string;
  title: string;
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

const filters = reactive({
  search: "",
  status: "ALL" as ContractStatus | "ALL",
  contractType: "ALL" as ContractType | "ALL",
});

const relationFilters = reactive({
  procurementSearch: "",
  parentContractSearch: "",
});

const canEdit = computed(() => auth.role === "ADMIN" || auth.role === "EDITOR");
const isEditing = computed(() => Boolean(selectedContractId.value));
const selectedContract = computed(
  () => contracts.value.find((item) => item.id === selectedContractId.value) ?? null,
);
const parentContractRequired = computed(() => draft.contractType === "VINCULADO");
const shouldShowStatusReason = computed(() => statusReasonRequired.has(draft.status));
const shouldShowTerminationDate = computed(() =>
  statusesWithTerminationDate.has(draft.status),
);
const activeGuidance = computed(() => contractGuidance[draft.contractType]);

const availableParentContracts = computed(() => {
  const search = relationFilters.parentContractSearch.trim().toLowerCase();

  return contracts.value
    .filter((item) => item.contractType === "PRINCIPAL")
    .filter((item) => item.id !== selectedContractId.value)
    .filter((item) => {
      if (!search) {
        return true;
      }

      return (
        item.contractNumber.toLowerCase().includes(search) ||
        item.title.toLowerCase().includes(search)
      );
    });
});

const availableProcurementProcesses = computed(() => {
  const search = relationFilters.procurementSearch.trim().toLowerCase();

  return procurementProcesses.value
    .filter((item) => item.status !== "CANCELLED")
    .filter((item) => {
      if (!search) {
        return true;
      }

      return (
        item.number.toLowerCase().includes(search) ||
        item.title.toLowerCase().includes(search)
      );
    });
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

const filteredContracts = computed(() =>
  contracts.value.filter((contract) => {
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
  }),
);

const isFormActive = computed(
  () =>
    isEditing.value ||
    Boolean(draft.contractNumber.trim()) ||
    Boolean(draft.title.trim()) ||
    Boolean(draft.description.trim()) ||
    Boolean(draft.statusReason.trim()) ||
    Boolean(draft.terminatedAt) ||
    Boolean(draft.procurementProcessId) ||
    Boolean(draft.parentContractId) ||
    Boolean(draft.notes.trim()) ||
    Boolean(draft.startDate) ||
    Boolean(draft.endDate),
);

function setFeedback(message: string, tone: "success" | "error" = "success") {
  feedbackMessage.value = message;
  feedbackTone.value = tone;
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

function syncConditionalFields() {
  if (!parentContractRequired.value) {
    draft.parentContractId = "";
    relationFilters.parentContractSearch = "";
  }

  if (!shouldShowStatusReason.value) {
    draft.statusReason = "";
  }

  if (!shouldShowTerminationDate.value) {
    draft.terminatedAt = "";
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
}

function cancelEditing() {
  resetForm();
  feedbackMessage.value = "";
}

function editContract(contract: Contract) {
  selectedContractId.value = contract.id;
  draft.contractNumber = contract.contractNumber;
  draft.title = contract.title;
  draft.description = contract.description ?? "";
  draft.contractType = contract.contractType;
  draft.startDate = toDateTimeLocalInput(contract.startDate);
  draft.endDate = toDateTimeLocalInput(contract.endDate);
  draft.status = contract.status;
  draft.statusReason = contract.statusReason ?? "";
  draft.terminatedAt = toDateTimeLocalInput(contract.terminatedAt);
  draft.procurementProcessId = contract.procurementProcessId ?? "";
  draft.parentContractId = contract.parentContractId ?? "";
  draft.notes = contract.notes ?? "";
  relationFilters.procurementSearch = "";
  relationFilters.parentContractSearch = "";
  syncConditionalFields();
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
  isSubmitting.value = true;

  const payload = {
    title: draft.title,
    description: draft.description || undefined,
    contractType: draft.contractType,
    startDate: toIsoDateTime(draft.startDate),
    endDate: toIsoDateTime(draft.endDate),
    status: draft.status,
    statusReason: draft.statusReason || undefined,
    terminatedAt: toIsoDateTime(draft.terminatedAt),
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
    }
  } catch (error) {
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

onMounted(loadContracts);
</script>

<template>
  <AppShell>
    <section class="panel-card module-hero">
      <div>
        <p class="users-section-label">Contratos</p>
        <h4>Base contratual com vigência, status e vínculo com certames</h4>
        <span>
          Cadastre contratos principais ou vinculados e avance para o detalhe
          operacional com partes, serviços, aditivos e documentos.
        </span>
      </div>
    </section>

    <section class="users-layout">
      <article class="panel-card users-table-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Contratos cadastrados</p>
            <h4>{{ isLoading ? "Carregando..." : `${filteredContracts.length} registros` }}</h4>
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
                <th>Contrato</th>
                <th>Tipo</th>
                <th>Status</th>
                <th>Vigência</th>
                <th>Certame</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="contract in filteredContracts" :key="contract.id">
                <td>
                  <strong>{{ contract.contractNumber }}</strong>
                  <span>{{ contract.title }}</span>
                </td>
                <td>{{ labelForContractType(contract.contractType) }}</td>
                <td>{{ labelForContractStatus(contract.status) }}</td>
                <td>
                  <strong>{{ formatDate(contract.startDate) }}</strong>
                  <span>até {{ formatDate(contract.endDate) }}</span>
                </td>
                <td>{{ procurementLabel(contract.procurementProcessId) }}</td>
                <td class="users-actions">
                  <RouterLink
                    class="table-action"
                    :to="{ name: 'contract-detail', params: { id: contract.id } }"
                  >
                    Abrir
                  </RouterLink>
                  <button
                    class="table-action"
                    type="button"
                    :disabled="!canEdit"
                    @click="editContract(contract)"
                  >
                    Editar
                  </button>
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
        class="panel-card users-form-card"
        :class="{ 'users-form-card--active': isFormActive }"
      >
        <div class="panel-card__header">
          <p class="users-section-label">
            {{ isEditing ? "Editar contrato" : "Novo contrato" }}
          </p>
          <h4>{{ canEdit ? activeGuidance.title : "Consulta somente leitura" }}</h4>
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
            <input
              v-model="draft.contractNumber"
              type="text"
              required
              :disabled="!canEdit || isEditing"
            />
          </label>

          <label class="field">
            <span>Título</span>
            <input v-model="draft.title" type="text" required :disabled="!canEdit" />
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

          <div class="form-grid">
            <label class="field">
              <span>Início</span>
              <input
                v-model="draft.startDate"
                type="datetime-local"
                required
                :disabled="!canEdit"
              />
            </label>

            <label class="field">
              <span>Fim</span>
              <input
                v-model="draft.endDate"
                type="datetime-local"
                required
                :disabled="!canEdit"
              />
            </label>
          </div>

          <label class="field">
            <span>Buscar certame</span>
            <input
              v-model="relationFilters.procurementSearch"
              type="text"
              placeholder="Digite número ou título do certame"
              :disabled="!canEdit"
            />
          </label>

          <label class="field">
            <span>Certame</span>
            <select v-model="draft.procurementProcessId" class="select-field" :disabled="!canEdit">
              <option value="">Sem vínculo</option>
              <option
                v-for="process in availableProcurementProcesses"
                :key="process.id"
                :value="process.id"
              >
                {{ process.number }} - {{ process.title }} ({{ labelForProcurementStatus(process.status) }})
              </option>
            </select>
          </label>

          <div class="field field--readonly">
            <span>Certame selecionado</span>
            <div class="readonly-field">{{ selectedProcurementLabel }}</div>
          </div>

          <label v-if="parentContractRequired" class="field">
            <span>Buscar contrato pai</span>
            <input
              v-model="relationFilters.parentContractSearch"
              type="text"
              placeholder="Digite número ou título do contrato principal"
              :disabled="!canEdit"
            />
          </label>

          <label v-if="parentContractRequired" class="field">
            <span>Contrato pai</span>
            <select v-model="draft.parentContractId" class="select-field" :disabled="!canEdit">
              <option value="">Selecione o contrato principal</option>
              <option
                v-for="contract in availableParentContracts"
                :key="contract.id"
                :value="contract.id"
              >
                {{ contract.contractNumber }} - {{ contract.title }}
              </option>
            </select>
          </label>

          <div v-if="parentContractRequired" class="field field--readonly">
            <span>Contrato pai selecionado</span>
            <div class="readonly-field">{{ selectedParentContractLabel }}</div>
          </div>

          <div v-else class="field field--readonly">
            <span>Contrato pai</span>
            <div class="readonly-field">Não se aplica a contratos principais.</div>
          </div>

          <label v-if="shouldShowStatusReason" class="field">
            <span>Motivo do status</span>
            <input v-model="draft.statusReason" type="text" :disabled="!canEdit" />
          </label>

          <label v-if="shouldShowTerminationDate" class="field">
            <span>Data de encerramento</span>
            <input v-model="draft.terminatedAt" type="datetime-local" :disabled="!canEdit" />
          </label>

          <label class="field">
            <span>Descrição</span>
            <textarea v-model="draft.description" rows="3" :disabled="!canEdit" />
          </label>

          <label class="field">
            <span>Observações</span>
            <textarea v-model="draft.notes" rows="3" :disabled="!canEdit" />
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
    </section>
  </AppShell>
</template>
