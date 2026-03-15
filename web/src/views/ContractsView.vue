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

const canEdit = computed(() => auth.role === "ADMIN" || auth.role === "EDITOR");
const isEditing = computed(() => Boolean(selectedContractId.value));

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

  isSubmitting.value = true;

  const payload = {
    contractNumber: draft.contractNumber,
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
      const updated = await apiRequest<Contract>(`/contracts/${selectedContractId.value}`, {
        method: "PUT",
        token: auth.accessToken,
        body: payload,
      });

      contracts.value = contracts.value.map((contract) =>
        contract.id === updated.id ? updated : contract,
      );
      setFeedback("Contrato atualizado com sucesso.");
    } else {
      const created = await apiRequest<Contract>("/contracts", {
        method: "POST",
        token: auth.accessToken,
        body: payload,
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

    <p
      v-if="feedbackMessage"
      class="feedback users-feedback"
      :class="feedbackTone === 'error' ? 'feedback--error' : 'feedback--success'"
    >
      {{ feedbackMessage }}
    </p>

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

      <aside class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">
            {{ isEditing ? "Editar contrato" : "Novo contrato" }}
          </p>
          <h4>{{ canEdit ? "Cadastro contratual" : "Consulta somente leitura" }}</h4>
        </div>

        <form class="users-form" @submit.prevent="saveContract">
          <label class="field">
            <span>Número</span>
            <input v-model="draft.contractNumber" type="text" required :disabled="!canEdit" />
          </label>

          <label class="field">
            <span>Título</span>
            <input v-model="draft.title" type="text" required :disabled="!canEdit" />
          </label>

          <div class="form-grid">
            <label class="field">
              <span>Tipo</span>
              <select v-model="draft.contractType" class="select-field" :disabled="!canEdit">
                <option v-for="type in contractTypeOptions" :key="type" :value="type">
                  {{ labelForContractType(type) }}
                </option>
              </select>
            </label>

            <label class="field">
              <span>Status</span>
              <select v-model="draft.status" class="select-field" :disabled="!canEdit">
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
            <span>Certame</span>
            <select v-model="draft.procurementProcessId" class="select-field" :disabled="!canEdit">
              <option value="">Sem vínculo</option>
              <option v-for="process in procurementProcesses" :key="process.id" :value="process.id">
                {{ process.number }} - {{ process.title }} ({{ labelForProcurementStatus(process.status) }})
              </option>
            </select>
          </label>

          <label class="field">
            <span>Contrato pai</span>
            <select v-model="draft.parentContractId" class="select-field" :disabled="!canEdit">
              <option value="">Sem contrato pai</option>
              <option
                v-for="contract in contracts.filter((item) => item.id !== selectedContractId)"
                :key="contract.id"
                :value="contract.id"
              >
                {{ contract.contractNumber }} - {{ contract.title }}
              </option>
            </select>
          </label>

          <label class="field">
            <span>Motivo do status</span>
            <input v-model="draft.statusReason" type="text" :disabled="!canEdit" />
          </label>

          <label class="field">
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

          <div class="users-form__actions">
            <button class="primary-button" type="submit" :disabled="isSubmitting || !canEdit">
              {{ isSubmitting ? "Salvando..." : isEditing ? "Salvar alterações" : "Cadastrar contrato" }}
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
        </div>
      </aside>
    </section>
  </AppShell>
</template>
