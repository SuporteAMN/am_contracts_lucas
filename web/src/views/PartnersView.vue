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
  formatCnpj,
  formatDateTime,
  isValidCnpj,
  labelForPartnerType,
  normalizeCnpj,
  partnerTypeOptions,
} from "../utils/domain";

type PartnerType = (typeof partnerTypeOptions)[number];
type SortDirection = "asc" | "desc";
type PartnerSortKey = "name" | "type" | "status" | "updatedAt";

type Partner = {
  id: string;
  name: string;
  type: PartnerType;
  cnpj?: string | null;
  contact?: string | null;
  notes?: string | null;
  active: boolean;
  contractLinksCount: number;
  createdAt: string;
  updatedAt: string;
};

const auth = useAuthStore();
const partners = ref<Partner[]>([]);
const isLoading = ref(false);
const isSubmitting = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const selectedPartnerId = ref<string | null>(null);
const isFormPanelOpen = ref(false);
const partnerPendingStatusToggle = ref<Partner | null>(null);
const isPartnerStatusModalOpen = ref(false);
const partnerPendingTypeChange = ref<Partner | null>(null);
const isPartnerTypeModalOpen = ref(false);
const typeChangeDraft = ref<PartnerType>("OPERADORA");
const fieldErrors = reactive({
  name: "",
  cnpj: "",
});

const filters = reactive({
  search: "",
  status: "ALL" as "ALL" | "ACTIVE" | "INACTIVE",
  type: "ALL" as PartnerType | "ALL",
});
const sortState = reactive({
  key: "name" as PartnerSortKey,
  direction: "asc" as SortDirection,
});

const draft = reactive({
  name: "",
  type: "OPERADORA" as PartnerType,
  cnpj: "",
  contact: "",
  notes: "",
  active: true,
});

const canEdit = computed(() => canOperateDomain(auth.role));
const isEditing = computed(() => Boolean(selectedPartnerId.value));
const selectedPartner = computed(
  () => partners.value.find((partner) => partner.id === selectedPartnerId.value) || null,
);
const identityLocked = computed(
  () => (selectedPartner.value?.contractLinksCount || 0) > 0,
);

const filteredPartners = computed(() => {
  const filtered = partners.value.filter((partner) => {
    const search = filters.search.trim().toLowerCase();
    const numericSearch = search.replace(/\D/g, "");
    const matchesSearch =
      search.length === 0 ||
      partner.name.toLowerCase().includes(search) ||
      (numericSearch.length > 0 &&
        partner.cnpj?.replace(/\D/g, "").includes(numericSearch)) ||
      partner.contact?.toLowerCase().includes(search) ||
      partner.notes?.toLowerCase().includes(search);
    const matchesStatus =
      filters.status === "ALL" ||
      (filters.status === "ACTIVE" ? partner.active : !partner.active);
    const matchesType = filters.type === "ALL" || partner.type === filters.type;

    return matchesSearch && matchesStatus && matchesType;
  });

  return [...filtered].sort((left, right) => {
    const factor = sortState.direction === "asc" ? 1 : -1;

    switch (sortState.key) {
      case "name":
        return factor * left.name.localeCompare(right.name, "pt-BR");
      case "type":
        return factor * left.type.localeCompare(right.type, "pt-BR");
      case "status":
        return factor * (Number(left.active) - Number(right.active));
      case "updatedAt":
      default:
        return (
          factor *
          (new Date(left.updatedAt).getTime() - new Date(right.updatedAt).getTime())
        );
    }
  });
});

const partnerGuidance = computed(() => {
  if (isEditing.value) {
    return {
      title: "Ajuste o cadastro antes de reutilizá-lo em contratos.",
      body: identityLocked.value
        ? "Este parceiro já foi usado em contratos. Nome e tipo ficam preservados para manter o histórico; ajuste CNPJ, contato, observações e status quando necessário."
        : "Atualize o tipo, o CNPJ, o contato e o status para manter os vínculos contratuais coerentes. Parceiros inativos deixam de ser opção nas novas vinculações.",
    };
  }

  return {
    title: "Cadastre parceiros com foco na reutilização contratual.",
    body: "Inclua apenas entidades que possam participar de contratos, aditivos ou fluxos de seleção. O CNPJ ajuda na consistência institucional e o contato facilita a operação diária.",
  };
});

const isFormActive = computed(
  () =>
    isFormPanelOpen.value &&
    (isEditing.value ||
      Boolean(draft.name.trim()) ||
      Boolean(draft.cnpj.trim()) ||
      Boolean(draft.contact.trim()) ||
      Boolean(draft.notes.trim())),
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
  fieldErrors.name = "";
  fieldErrors.cnpj = "";
}

function validatePartnerName() {
  fieldErrors.name = draft.name.trim() ? "" : "Informe o nome do parceiro.";
  return !fieldErrors.name;
}

function validatePartnerCnpj() {
  const normalized = normalizeCnpj(draft.cnpj);

  if (normalized) {
    draft.cnpj = formatCnpj(normalized);
  }

  if (!normalized) {
    fieldErrors.cnpj = "";
    return true;
  }

  fieldErrors.cnpj = isValidCnpj(normalized)
    ? ""
    : "Informe um CNPJ válido com 14 dígitos.";

  return !fieldErrors.cnpj;
}

function applyApiFieldErrors(error: ApiError) {
  clearFieldErrors();

  for (const item of error.errors ?? []) {
    if (item.field === "name") {
      fieldErrors.name = item.message;
    }

    if (item.field === "cnpj") {
      fieldErrors.cnpj = item.message;
    }
  }
}

function promptTogglePartnerStatus(partner: Partner) {
  partnerPendingStatusToggle.value = partner;
  isPartnerStatusModalOpen.value = true;
}

async function confirmTogglePartnerStatus() {
  if (!auth.accessToken || !canEdit.value || !partnerPendingStatusToggle.value) {
    return;
  }

  const targetPartner = partnerPendingStatusToggle.value;

  try {
    const updated = await apiRequest<Partner>(`/partners/${targetPartner.id}`, {
      method: "PUT",
      token: auth.accessToken,
      body: {
        active: !targetPartner.active,
      },
    });

    partners.value = partners.value.map((partner) =>
      partner.id === updated.id ? updated : partner,
    );

    if (selectedPartnerId.value === updated.id) {
      draft.active = updated.active;
    }

    setFeedback(
      updated.active
        ? "Parceiro reativado com sucesso."
        : "Parceiro inativado com sucesso.",
    );
    isPartnerStatusModalOpen.value = false;
    partnerPendingStatusToggle.value = null;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível alterar o status do parceiro.",
      "error",
    );
  }
}

function promptChangePartnerType(partner: Partner) {
  if (partner.contractLinksCount > 0) {
    setFeedback(
      "O tipo do parceiro não pode ser alterado após vínculo contratual.",
      "error",
    );
    return;
  }

  partnerPendingTypeChange.value = partner;
  typeChangeDraft.value = partner.type;
  isPartnerTypeModalOpen.value = true;
}

async function confirmPartnerTypeChange() {
  if (!auth.accessToken || !canEdit.value || !partnerPendingTypeChange.value) {
    return;
  }

  const targetPartner = partnerPendingTypeChange.value;

  try {
    const updated = await apiRequest<Partner>(`/partners/${targetPartner.id}`, {
      method: "PUT",
      token: auth.accessToken,
      body: {
        type: typeChangeDraft.value,
      },
    });

    partners.value = partners.value.map((partner) =>
      partner.id === updated.id ? updated : partner,
    );

    if (selectedPartnerId.value === updated.id) {
      draft.type = updated.type;
    }

    setFeedback(`Tipo de ${updated.name} atualizado com sucesso.`);
    isPartnerTypeModalOpen.value = false;
    partnerPendingTypeChange.value = null;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível alterar o tipo do parceiro.",
      "error",
    );
  }
}

function exportPartnersCsv() {
  downloadCsv(
    "parceiros.csv",
    filteredPartners.value,
    [
      { header: "Nome", value: (partner) => partner.name },
      { header: "CNPJ", value: (partner) => partner.cnpj || "" },
      { header: "Tipo", value: (partner) => labelForPartnerType(partner.type) },
      { header: "Contato", value: (partner) => partner.contact || "" },
      { header: "Status", value: (partner) => (partner.active ? "Ativo" : "Inativo") },
      { header: "Atualizado em", value: (partner) => formatDateTime(partner.updatedAt) },
    ],
  );
}

function exportPartnersExcel() {
  downloadExcelTable(
    "parceiros.xlsx",
    filteredPartners.value,
    [
      { header: "Nome", value: (partner) => partner.name, width: 34 },
      { header: "CNPJ", value: (partner) => partner.cnpj || "", width: 20 },
      { header: "Tipo", value: (partner) => labelForPartnerType(partner.type), width: 20 },
      { header: "Contato", value: (partner) => partner.contact || "", width: 26 },
      { header: "Status", value: (partner) => (partner.active ? "Ativo" : "Inativo"), width: 14 },
      { header: "Atualizado em", value: (partner) => formatDateTime(partner.updatedAt), width: 22 },
    ],
    { worksheetName: "Parceiros" },
  );
}

function clearFilters() {
  filters.search = "";
  filters.status = "ALL";
  filters.type = "ALL";
}

function toggleSort(key: PartnerSortKey) {
  if (sortState.key === key) {
    sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    return;
  }

  sortState.key = key;
  sortState.direction = key === "updatedAt" ? "desc" : "asc";
}

function sortLabel(key: PartnerSortKey, label: string) {
  if (sortState.key !== key) {
    return label;
  }

  return `${label} ${sortState.direction === "asc" ? "↑" : "↓"}`;
}

function resetForm() {
  selectedPartnerId.value = null;
  draft.name = "";
  draft.type = "OPERADORA";
  draft.cnpj = "";
  draft.contact = "";
  draft.notes = "";
  draft.active = true;
  clearFieldErrors();
}

function cancelEditing() {
  resetForm();
  feedbackMessage.value = "";
  isFormPanelOpen.value = false;
}

function startCreatePartner() {
  resetForm();
  feedbackMessage.value = "";
  isFormPanelOpen.value = true;
}

function editPartner(partner: Partner) {
  isFormPanelOpen.value = true;
  selectedPartnerId.value = partner.id;
  draft.name = partner.name;
  draft.type = partner.type;
  draft.cnpj = partner.cnpj || "";
  draft.contact = partner.contact || "";
  draft.notes = partner.notes || "";
  draft.active = partner.active;
  feedbackMessage.value = "";
  clearFieldErrors();
}

async function loadPartners() {
  if (!auth.accessToken) {
    return;
  }

  isLoading.value = true;

  try {
    partners.value = await apiRequest<Partner[]>("/partners", {
      token: auth.accessToken,
    });
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível carregar os parceiros.",
      "error",
    );
  } finally {
    isLoading.value = false;
  }
}

async function savePartner() {
  if (!auth.accessToken || !canEdit.value) {
    return;
  }

  clearFieldErrors();

  const isNameValid = validatePartnerName();
  const isCnpjValid = validatePartnerCnpj();

  if (!isNameValid || !isCnpjValid) {
    setFeedback("Revise os campos destacados antes de salvar.", "error");
    return;
  }

  isSubmitting.value = true;

  try {
    if (isEditing.value && selectedPartnerId.value) {
      const updated = await apiRequest<Partner>(
        `/partners/${selectedPartnerId.value}`,
        {
          method: "PUT",
          token: auth.accessToken,
          body: {
            name: draft.name,
            type: draft.type,
            cnpj: draft.cnpj || undefined,
            contact: draft.contact || undefined,
            notes: draft.notes || undefined,
            active: draft.active,
          },
        },
      );

      partners.value = partners.value.map((partner) =>
        partner.id === updated.id ? updated : partner,
      );
      setFeedback("Parceiro atualizado com sucesso.");
    } else {
      const created = await apiRequest<Partner>("/partners", {
        method: "POST",
        token: auth.accessToken,
        body: {
          name: draft.name,
          type: draft.type,
          cnpj: draft.cnpj || undefined,
          contact: draft.contact || undefined,
          notes: draft.notes || undefined,
          active: draft.active,
        },
      });

      partners.value = [created, ...partners.value];
      setFeedback("Parceiro cadastrado com sucesso.");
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
        : "Não foi possível salvar o parceiro.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadPartners);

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
    <section class="panel-card module-hero">
      <div>
        <p class="users-section-label">Parceiros</p>
        <h4>Base institucional de entidades vinculadas à operação contratual</h4>
        <span>
          Organize operadoras, seguradoras, administradoras, corretores,
          fornecedores e demais parceiros para uso consistente em contratos e
          instrumentos relacionados.
        </span>
      </div>
    </section>

    <section class="users-layout" :class="{ 'users-layout--single': !isFormPanelOpen }">
      <article class="panel-card users-table-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Base de parceiros</p>
            <h4>{{ isLoading ? "Carregando..." : `${filteredPartners.length} registros` }}</h4>
          </div>
          <div class="users-actions">
            <button
              v-if="canEdit"
              class="primary-button"
              type="button"
              @click="startCreatePartner"
            >
              Novo parceiro
            </button>
            <button class="ghost-button" type="button" @click="exportPartnersCsv">
              Exportar CSV
            </button>
            <button class="ghost-button" type="button" @click="exportPartnersExcel">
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
              placeholder="Nome, CNPJ, contato ou observação"
            />
          </label>

          <label class="field users-toolbar__field">
            <span>Tipo</span>
            <select v-model="filters.type" class="select-field">
              <option value="ALL">Todos</option>
              <option v-for="type in partnerTypeOptions" :key="type" :value="type">
                {{ labelForPartnerType(type) }}
              </option>
            </select>
          </label>

          <label class="field users-toolbar__field">
            <span>Status</span>
            <select v-model="filters.status" class="select-field">
              <option value="ALL">Todos</option>
              <option value="ACTIVE">Ativos</option>
              <option value="INACTIVE">Inativos</option>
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
                    :class="{ 'table-sort-button--active': sortState.key === 'name' }"
                    type="button"
                    @click="toggleSort('name')"
                  >
                    {{ sortLabel("name", "Parceiro") }}
                  </button>
                </th>
                <th>
                  <button
                    class="table-sort-button"
                    :class="{ 'table-sort-button--active': sortState.key === 'type' }"
                    type="button"
                    @click="toggleSort('type')"
                  >
                    {{ sortLabel("type", "Tipo") }}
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
                    :class="{ 'table-sort-button--active': sortState.key === 'updatedAt' }"
                    type="button"
                    @click="toggleSort('updatedAt')"
                  >
                    {{ sortLabel("updatedAt", "Atualizado") }}
                  </button>
                </th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="partner in filteredPartners" :key="partner.id">
                <td>
                  <strong>{{ partner.name }}</strong>
                  <span>
                    {{
                      partner.cnpj
                        ? `CNPJ ${formatCnpj(partner.cnpj)}`
                        : "Sem CNPJ cadastrado"
                    }}
                  </span>
                </td>
                <td>
                  <button
                    v-if="canEdit"
                    class="table-action"
                    type="button"
                    :title="`Alterar tipo de ${partner.name}`"
                    @click="promptChangePartnerType(partner)"
                  >
                    {{ labelForPartnerType(partner.type) }}
                  </button>
                  <span v-else>{{ labelForPartnerType(partner.type) }}</span>
                </td>
                <td>
                  <button
                    v-if="canEdit"
                    class="status-pill status-pill--button"
                    :class="partner.active ? 'status-pill--active' : 'status-pill--inactive'"
                    type="button"
                    :title="partner.active ? `Inativar ${partner.name}` : `Reativar ${partner.name}`"
                    @click="promptTogglePartnerStatus(partner)"
                  >
                    {{ partner.active ? "Ativo" : "Inativo" }}
                  </button>
                  <span
                    v-else
                    class="status-pill"
                    :class="partner.active ? 'status-pill--active' : 'status-pill--inactive'"
                  >
                    {{ partner.active ? "Ativo" : "Inativo" }}
                  </span>
                </td>
                <td>{{ formatDateTime(partner.updatedAt) }}</td>
                <td class="users-actions">
                  <button
                    v-if="canEdit"
                    class="table-action"
                    type="button"
                    @click="editPartner(partner)"
                  >
                    Editar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>

          <div v-if="!isLoading && filteredPartners.length === 0" class="users-empty-state">
            Nenhum parceiro encontrado com os filtros atuais. Ajuste a busca ou
            cadastre uma nova entidade para continuar.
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
            {{ isEditing ? "Editar parceiro" : "Novo parceiro" }}
          </p>
          <h4>Cadastro operacional</h4>
          <span>{{ partnerGuidance.title }}</span>
        </div>

        <div class="inline-action-bar">
          <span>
            {{
              isEditing
                ? "Revise os dados e confirme as alterações quando concluir."
                : "Preencha os dados mínimos para incluir um novo parceiro na base."
            }}
          </span>
          <button class="ghost-button ghost-button--warning" type="button" @click="cancelEditing">
            Fechar painel
          </button>
        </div>

        <div class="detail-subsection">
          <strong>Orientação de cadastro</strong>
          <span>{{ partnerGuidance.body }}</span>
        </div>

        <form class="users-form" @submit.prevent="savePartner">
          <label class="field">
            <span>Nome</span>
            <input
              v-model="draft.name"
              type="text"
              placeholder="Ex.: Operadora Alfa"
              required
              :class="{ 'input-error': Boolean(fieldErrors.name) }"
              :disabled="!canEdit || identityLocked"
              @blur="validatePartnerName"
            />
            <small v-if="fieldErrors.name" class="field-error">{{ fieldErrors.name }}</small>
          </label>

          <label class="field">
            <span>Tipo</span>
            <select
              v-model="draft.type"
              class="select-field"
              required
              :disabled="!canEdit || identityLocked"
            >
              <option v-for="type in partnerTypeOptions" :key="type" :value="type">
                {{ labelForPartnerType(type) }}
              </option>
            </select>
          </label>

          <label class="field">
            <span>CNPJ</span>
            <input
              v-model="draft.cnpj"
              type="text"
              inputmode="numeric"
              maxlength="18"
              placeholder="00.000.000/0000-00"
              :class="{ 'input-error': Boolean(fieldErrors.cnpj) }"
              :disabled="!canEdit || (identityLocked && Boolean(selectedPartner?.cnpj))"
              @blur="validatePartnerCnpj"
            />
            <small v-if="fieldErrors.cnpj" class="field-error">{{ fieldErrors.cnpj }}</small>
          </label>

          <div v-if="identityLocked" class="detail-subsection">
            <strong>Identidade preservada</strong>
            <span>
              Este parceiro já possui vínculo contratual em
              {{ selectedPartner?.contractLinksCount }} registro(s). Para preservar o histórico,
              nome e tipo não podem mais ser alterados. Se o CNPJ já estiver preenchido, ele
              também permanece bloqueado.
            </span>
          </div>

          <label class="field">
            <span>Contato principal</span>
            <input
              v-model="draft.contact"
              type="text"
              :disabled="!canEdit"
              placeholder="Nome, e-mail ou telefone"
            />
          </label>

          <label class="field">
            <span>Observações</span>
            <textarea
              v-model="draft.notes"
              rows="4"
              placeholder="Informações úteis para o relacionamento contratual."
              :disabled="!canEdit"
            />
          </label>

          <label v-if="isEditing" class="toggle-field">
            <input v-model="draft.active" type="checkbox" :disabled="!canEdit" />
            <span>Parceiro ativo</span>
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
              {{
                isSubmitting
                  ? "Salvando..."
                  : isEditing
                    ? "Salvar alterações"
                    : "Cadastrar parceiro"
              }}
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

  <ActionModal
    v-model="isPartnerStatusModalOpen"
    title="Alterar status do parceiro"
    :description="
      partnerPendingStatusToggle
        ? partnerPendingStatusToggle.active
          ? `Deseja inativar ${partnerPendingStatusToggle.name}? Ele deixará de aparecer nas novas vinculações.`
          : `Deseja reativar ${partnerPendingStatusToggle.name}? Ele voltará a aparecer nas novas vinculações.`
        : 'Confirme a alteração de status do parceiro selecionado.'
    "
    confirm-label="Confirmar alteração"
    @confirm="confirmTogglePartnerStatus"
    @cancel="partnerPendingStatusToggle = null"
  />

  <ActionModal
    v-model="isPartnerTypeModalOpen"
    title="Alterar tipo do parceiro"
    :description="
      partnerPendingTypeChange
        ? `Selecione o novo tipo de ${partnerPendingTypeChange.name}.`
        : 'Selecione o novo tipo do parceiro.'
    "
    confirm-label="Salvar tipo"
    @confirm="confirmPartnerTypeChange"
    @cancel="partnerPendingTypeChange = null"
  >
    <label class="field">
      <span>Novo tipo</span>
      <select v-model="typeChangeDraft" class="select-field" required>
        <option v-for="type in partnerTypeOptions" :key="type" :value="type">
          {{ labelForPartnerType(type) }}
        </option>
      </select>
    </label>
  </ActionModal>
</template>
