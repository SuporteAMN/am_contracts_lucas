<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import AppShell from "../components/AppShell.vue";
import { ApiError, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import {
  formatDate,
  labelForProcurementModality,
  labelForProcurementStatus,
  procurementModalityOptions,
  procurementStatusOptions,
  toDateTimeLocalInput,
  toIsoDateTime,
} from "../utils/domain";

type ProcurementModality = (typeof procurementModalityOptions)[number];
type ProcurementStatus = (typeof procurementStatusOptions)[number];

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

const auth = useAuthStore();
const processes = ref<ProcurementProcess[]>([]);
const isLoading = ref(false);
const isSubmitting = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const selectedProcessId = ref<string | null>(null);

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

const filters = reactive({
  search: "",
  status: "ALL" as ProcurementStatus | "ALL",
  modality: "ALL" as ProcurementModality | "ALL",
});

const canEdit = computed(() => auth.role === "ADMIN" || auth.role === "EDITOR");
const isEditing = computed(() => Boolean(selectedProcessId.value));

const filteredProcesses = computed(() =>
  processes.value.filter((process) => {
    const search = filters.search.trim().toLowerCase();
    const matchesSearch =
      search.length === 0 ||
      process.number.toLowerCase().includes(search) ||
      process.title.toLowerCase().includes(search);
    const matchesStatus =
      filters.status === "ALL" || process.status === filters.status;
    const matchesModality =
      filters.modality === "ALL" || process.modality === filters.modality;

    return matchesSearch && matchesStatus && matchesModality;
  }),
);

function setFeedback(message: string, tone: "success" | "error" = "success") {
  feedbackMessage.value = message;
  feedbackTone.value = tone;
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
}

function cancelEditing() {
  resetForm();
  feedbackMessage.value = "";
}

function editProcess(process: ProcurementProcess) {
  selectedProcessId.value = process.id;
  draft.number = process.number;
  draft.title = process.title;
  draft.description = process.description ?? "";
  draft.modality = process.modality;
  draft.status = process.status;
  draft.publishedAt = toDateTimeLocalInput(process.publishedAt);
  draft.openedAt = toDateTimeLocalInput(process.openedAt);
  draft.homologatedAt = toDateTimeLocalInput(process.homologatedAt);
  draft.notes = process.notes ?? "";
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

  isSubmitting.value = true;

  const payload = {
    number: draft.number,
    title: draft.title,
    description: draft.description || undefined,
    modality: draft.modality,
    status: draft.status,
    publishedAt: toIsoDateTime(draft.publishedAt),
    openedAt: toIsoDateTime(draft.openedAt),
    homologatedAt: toIsoDateTime(draft.homologatedAt),
    notes: draft.notes || undefined,
  };

  try {
    if (isEditing.value && selectedProcessId.value) {
      const updated = await apiRequest<ProcurementProcess>(
        `/procurement-processes/${selectedProcessId.value}`,
        {
          method: "PUT",
          token: auth.accessToken,
          body: payload,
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
        body: payload,
      });

      processes.value = [created, ...processes.value];
      setFeedback("Certame cadastrado com sucesso.");
      resetForm();
    }
  } catch (error) {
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

onMounted(loadProcesses);
</script>

<template>
  <AppShell>
    <section class="panel-card module-hero">
      <div>
        <p class="users-section-label">Certames</p>
        <h4>Gestão do ciclo do certame com fases e datas de referência</h4>
        <span>
          Cadastre, acompanhe e ajuste os processos de seleção que podem
          originar os contratos da base institucional.
        </span>
      </div>
    </section>

    <section class="users-layout">
      <article class="panel-card users-table-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Processos de seleção</p>
            <h4>{{ isLoading ? "Carregando..." : `${filteredProcesses.length} registros` }}</h4>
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
                <th>Certame</th>
                <th>Status</th>
                <th>Modalidade</th>
                <th>Datas</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="process in filteredProcesses" :key="process.id">
                <td>
                  <strong>{{ process.number }}</strong>
                  <span>{{ process.title }}</span>
                </td>
                <td>{{ labelForProcurementStatus(process.status) }}</td>
                <td>{{ labelForProcurementModality(process.modality) }}</td>
                <td>
                  <strong>Publicado: {{ formatDate(process.publishedAt) }}</strong>
                  <span>Abertura: {{ formatDate(process.openedAt) }}</span>
                  <span>Aprovação: {{ formatDate(process.homologatedAt) }}</span>
                </td>
                <td class="users-actions">
                  <button
                    class="table-action"
                    type="button"
                    :disabled="!canEdit"
                    @click="editProcess(process)"
                  >
                    Editar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>

          <div v-if="!isLoading && filteredProcesses.length === 0" class="users-empty-state">
            Nenhum certame encontrado com os filtros atuais.
          </div>
        </div>
      </article>

      <aside class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">
            {{ isEditing ? "Editar certame" : "Novo certame" }}
          </p>
          <h4>{{ canEdit ? "Cadastro e manutenção" : "Consulta somente leitura" }}</h4>
        </div>

        <form class="users-form" @submit.prevent="saveProcess">
          <label class="field">
            <span>Número</span>
            <input v-model="draft.number" type="text" required :disabled="!canEdit" />
          </label>

          <label class="field">
            <span>Título</span>
            <input v-model="draft.title" type="text" required :disabled="!canEdit" />
          </label>

          <label class="field">
            <span>Modalidade</span>
            <select v-model="draft.modality" class="select-field" :disabled="!canEdit">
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
            <select v-model="draft.status" class="select-field" :disabled="!canEdit">
              <option v-for="status in procurementStatusOptions" :key="status" :value="status">
                {{ labelForProcurementStatus(status) }}
              </option>
            </select>
          </label>

          <div class="form-grid">
            <label class="field">
              <span>Publicado em</span>
              <input v-model="draft.publishedAt" type="datetime-local" :disabled="!canEdit" />
            </label>

            <label class="field">
              <span>Abertura</span>
              <input v-model="draft.openedAt" type="datetime-local" :disabled="!canEdit" />
            </label>
          </div>

          <label class="field">
            <span>Aprovação</span>
            <input v-model="draft.homologatedAt" type="datetime-local" :disabled="!canEdit" />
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
          </div>
        </form>
      </aside>
    </section>
  </AppShell>
</template>
