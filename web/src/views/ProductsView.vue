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
  formatDateTime,
  labelForProductCategory,
  productCategoryOptions,
} from "../utils/domain";

type ProductCategory = (typeof productCategoryOptions)[number];
type SortDirection = "asc" | "desc";
type ProductSortKey = "name" | "category" | "status" | "updatedAt";

type Product = {
  id: string;
  name: string;
  category: ProductCategory;
  notes?: string | null;
  active: boolean;
  contractLinksCount: number;
  createdAt: string;
  updatedAt: string;
};

const auth = useAuthStore();
const products = ref<Product[]>([]);
const isLoading = ref(false);
const isSubmitting = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const selectedServiceId = ref<string | null>(null);
const isFormPanelOpen = ref(false);
const productPendingStatusToggle = ref<Product | null>(null);
const isProductStatusModalOpen = ref(false);
const productPendingCategoryChange = ref<Product | null>(null);
const isProductCategoryModalOpen = ref(false);
const categoryChangeDraft = ref<ProductCategory>("SAUDE");

const draft = reactive({
  name: "",
  category: "SAUDE" as ProductCategory,
  notes: "",
  active: true,
});

const fieldErrors = reactive({
  name: "",
});

const filters = reactive({
  search: "",
  category: "ALL" as ProductCategory | "ALL",
  status: "ALL" as "ALL" | "ACTIVE" | "INACTIVE",
});
const sortState = reactive({
  key: "name" as ProductSortKey,
  direction: "asc" as SortDirection,
});

const canEdit = computed(() => canOperateDomain(auth.role));
const isEditing = computed(() => Boolean(selectedServiceId.value));
const selectedService = computed(
  () => products.value.find((product) => product.id === selectedServiceId.value) || null,
);
const identityLocked = computed(
  () => (selectedService.value?.contractLinksCount || 0) > 0,
);

const filteredProducts = computed(() => {
  const filtered = products.value.filter((product) => {
    const search = filters.search.trim().toLowerCase();
    const matchesSearch =
      search.length === 0 ||
      product.name.toLowerCase().includes(search) ||
      product.notes?.toLowerCase().includes(search);
    const matchesCategory =
      filters.category === "ALL" || product.category === filters.category;
    const matchesStatus =
      filters.status === "ALL" ||
      (filters.status === "ACTIVE" ? product.active : !product.active);

    return matchesSearch && matchesCategory && matchesStatus;
  });

  return [...filtered].sort((left, right) => {
    const factor = sortState.direction === "asc" ? 1 : -1;

    switch (sortState.key) {
      case "name":
        return factor * left.name.localeCompare(right.name, "pt-BR");
      case "category":
        return factor * left.category.localeCompare(right.category, "pt-BR");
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

const serviceGuidance = computed(() => {
  if (isEditing.value) {
    return {
      title: "Mantenha a descrição do serviço aderente ao uso contratual.",
      body: identityLocked.value
        ? "Este serviço já foi usado em contratos. Nome e categoria ficam preservados para manter o histórico; ajuste observações e status quando necessário."
        : "Ajuste categoria, observações e status para que o serviço continue disponível apenas quando fizer sentido operacionalmente.",
    };
  }

  return {
    title: "Cadastre serviços como itens reutilizáveis do catálogo contratual.",
    body: "Use nomes claros, categoria coerente e observações objetivas. O serviço cadastrado aqui poderá ser vinculado a vários contratos ao longo do tempo.",
  };
});

const isFormActive = computed(
  () =>
    isFormPanelOpen.value &&
    (isEditing.value ||
      Boolean(draft.name.trim()) ||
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
}

function validateProductName() {
  const trimmedName = draft.name.trim();

  if (trimmedName.length === 0) {
    fieldErrors.name = "Informe o nome do serviço.";
    return false;
  }

  if (trimmedName.length < 2) {
    fieldErrors.name = "O nome deve ter pelo menos 2 caracteres.";
    return false;
  }

  fieldErrors.name = "";
  return true;
}

function applyApiFieldErrors(error: ApiError) {
  error.errors?.forEach((item) => {
    if (item.field === "name") {
      fieldErrors.name = item.message;
    }
  });
}

function promptToggleProductStatus(product: Product) {
  productPendingStatusToggle.value = product;
  isProductStatusModalOpen.value = true;
}

async function confirmToggleProductStatus() {
  if (!auth.accessToken || !canEdit.value || !productPendingStatusToggle.value) {
    return;
  }

  const targetProduct = productPendingStatusToggle.value;

  try {
    const updated = await apiRequest<Product>(`/products/${targetProduct.id}`, {
      method: "PUT",
      token: auth.accessToken,
      body: {
        active: !targetProduct.active,
      },
    });

    products.value = products.value.map((product) =>
      product.id === updated.id ? updated : product,
    );

    if (selectedServiceId.value === updated.id) {
      draft.active = updated.active;
    }

    setFeedback(
      updated.active
        ? "Serviço reativado com sucesso."
        : "Serviço inativado com sucesso.",
    );
    isProductStatusModalOpen.value = false;
    productPendingStatusToggle.value = null;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível alterar o status do serviço.",
      "error",
    );
  }
}

function promptChangeProductCategory(product: Product) {
  if (product.contractLinksCount > 0) {
    setFeedback(
      "A categoria do serviço não pode ser alterada após vínculo contratual.",
      "error",
    );
    return;
  }

  productPendingCategoryChange.value = product;
  categoryChangeDraft.value = product.category;
  isProductCategoryModalOpen.value = true;
}

async function confirmProductCategoryChange() {
  if (!auth.accessToken || !canEdit.value || !productPendingCategoryChange.value) {
    return;
  }

  const targetProduct = productPendingCategoryChange.value;

  try {
    const updated = await apiRequest<Product>(`/products/${targetProduct.id}`, {
      method: "PUT",
      token: auth.accessToken,
      body: {
        category: categoryChangeDraft.value,
      },
    });

    products.value = products.value.map((product) =>
      product.id === updated.id ? updated : product,
    );

    if (selectedServiceId.value === updated.id) {
      draft.category = updated.category;
    }

    setFeedback(`Categoria de ${updated.name} atualizada com sucesso.`);
    isProductCategoryModalOpen.value = false;
    productPendingCategoryChange.value = null;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível alterar a categoria do serviço.",
      "error",
    );
  }
}

function exportProductsCsv() {
  downloadCsv(
    "servicos.csv",
    filteredProducts.value,
    [
      { header: "Nome", value: (product) => product.name },
      { header: "Categoria", value: (product) => labelForProductCategory(product.category) },
      { header: "Status", value: (product) => (product.active ? "Ativo" : "Inativo") },
      { header: "Observa??es", value: (product) => product.notes || "" },
      { header: "Atualizado em", value: (product) => formatDateTime(product.updatedAt) },
    ],
  );
}

function exportProductsExcel() {
  downloadExcelTable(
    "servicos.xlsx",
    filteredProducts.value,
    [
      { header: "Nome", value: (product) => product.name, width: 34 },
      {
        header: "Categoria",
        value: (product) => labelForProductCategory(product.category),
        width: 22,
      },
      {
        header: "Status",
        value: (product) => (product.active ? "Ativo" : "Inativo"),
        width: 14,
      },
      { header: "Observações", value: (product) => product.notes || "", width: 42 },
      {
        header: "Atualizado em",
        value: (product) => formatDateTime(product.updatedAt),
        width: 22,
      },
    ],
    { worksheetName: "Serviços" },
  );
}

function clearFilters() {
  filters.search = "";
  filters.category = "ALL";
  filters.status = "ALL";
}

function toggleSort(key: ProductSortKey) {
  if (sortState.key === key) {
    sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    return;
  }

  sortState.key = key;
  sortState.direction = key === "updatedAt" ? "desc" : "asc";
}

function sortLabel(key: ProductSortKey, label: string) {
  if (sortState.key !== key) {
    return label;
  }

  return `${label} ${sortState.direction === "asc" ? "↑" : "↓"}`;
}

function resetForm() {
  selectedServiceId.value = null;
  draft.name = "";
  draft.category = "SAUDE";
  draft.notes = "";
  draft.active = true;
  clearFieldErrors();
}

function cancelEditing() {
  resetForm();
  feedbackMessage.value = "";
  isFormPanelOpen.value = false;
}

function startCreateService() {
  resetForm();
  feedbackMessage.value = "";
  isFormPanelOpen.value = true;
}

function editService(product: Product) {
  isFormPanelOpen.value = true;
  selectedServiceId.value = product.id;
  draft.name = product.name;
  draft.category = product.category;
  draft.notes = product.notes || "";
  draft.active = product.active;
  clearFieldErrors();
  feedbackMessage.value = "";
}

async function loadProducts() {
  if (!auth.accessToken) {
    return;
  }

  isLoading.value = true;

  try {
    products.value = await apiRequest<Product[]>("/products", {
      token: auth.accessToken,
    });
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível carregar os serviços.",
      "error",
    );
  } finally {
    isLoading.value = false;
  }
}

async function saveProduct() {
  if (!auth.accessToken || !canEdit.value) {
    return;
  }

  clearFieldErrors();

  if (!validateProductName()) {
    setFeedback("Revise os campos destacados antes de salvar.", "error");
    return;
  }

  isSubmitting.value = true;

  try {
    if (isEditing.value && selectedServiceId.value) {
      const updated = await apiRequest<Product>(
        `/products/${selectedServiceId.value}`,
        {
          method: "PUT",
          token: auth.accessToken,
          body: {
            name: draft.name,
            category: draft.category,
            notes: draft.notes || undefined,
            active: draft.active,
          },
        },
      );

      products.value = products.value.map((product) =>
        product.id === updated.id ? updated : product,
      );
      setFeedback("Serviço atualizado com sucesso.");
    } else {
      const created = await apiRequest<Product>("/products", {
        method: "POST",
        token: auth.accessToken,
        body: {
          name: draft.name,
          category: draft.category,
          notes: draft.notes || undefined,
          active: draft.active,
        },
      });

      products.value = [created, ...products.value];
      setFeedback("Serviço cadastrado com sucesso.");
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
        : "Não foi possível salvar o serviço.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadProducts);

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
        <p class="users-section-label">Serviços</p>
        <h4>Catálogo operacional para saúde, seguro, benefícios e serviços de apoio</h4>
        <span>
          Mantenha os serviços organizados para compor contratos, aditivos e
          vínculos operacionais com consistência ao longo do tempo.
        </span>
      </div>
    </section>

    <section class="users-layout" :class="{ 'users-layout--single': !isFormPanelOpen }">
      <article class="panel-card users-table-card">
        <div class="users-table-header">
          <div>
            <p class="users-section-label">Catálogo de serviços</p>
            <h4>{{ isLoading ? "Carregando..." : `${filteredProducts.length} registros` }}</h4>
          </div>
          <div class="users-actions">
            <button
              v-if="canEdit"
              class="primary-button"
              type="button"
              @click="startCreateService"
            >
              Novo serviço
            </button>
            <button class="ghost-button" type="button" @click="exportProductsCsv">
              Exportar CSV
            </button>
            <button class="ghost-button" type="button" @click="exportProductsExcel">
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
              placeholder="Nome ou observação"
            />
          </label>

          <label class="field users-toolbar__field">
            <span>Categoria</span>
            <select v-model="filters.category" class="select-field">
              <option value="ALL">Todas</option>
              <option
                v-for="category in productCategoryOptions"
                :key="category"
                :value="category"
              >
                {{ labelForProductCategory(category) }}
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
                <th><button class="table-sort-button" :class="{ 'table-sort-button--active': sortState.key === 'name' }" type="button" @click="toggleSort('name')">{{ sortLabel("name", "Serviço") }}</button></th>
                <th><button class="table-sort-button" :class="{ 'table-sort-button--active': sortState.key === 'category' }" type="button" @click="toggleSort('category')">{{ sortLabel("category", "Categoria") }}</button></th>
                <th><button class="table-sort-button" :class="{ 'table-sort-button--active': sortState.key === 'status' }" type="button" @click="toggleSort('status')">{{ sortLabel("status", "Status") }}</button></th>
                <th><button class="table-sort-button" :class="{ 'table-sort-button--active': sortState.key === 'updatedAt' }" type="button" @click="toggleSort('updatedAt')">{{ sortLabel("updatedAt", "Atualizado") }}</button></th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="product in filteredProducts" :key="product.id">
                <td>
                  <strong>{{ product.name }}</strong>
                  <span>{{ product.notes || "Sem observações adicionais" }}</span>
                </td>
                <td>
                  <button
                    v-if="canEdit"
                    class="table-action"
                    type="button"
                    @click="promptChangeProductCategory(product)"
                  >
                    {{ labelForProductCategory(product.category) }}
                  </button>
                  <span v-else>{{ labelForProductCategory(product.category) }}</span>
                </td>
                <td>
                  <button
                    v-if="canEdit"
                    class="status-pill status-pill--button"
                    :class="product.active ? 'status-pill--active' : 'status-pill--inactive'"
                    type="button"
                    @click="promptToggleProductStatus(product)"
                  >
                    {{ product.active ? "Ativo" : "Inativo" }}
                  </button>
                  <span
                    v-else
                    class="status-pill"
                    :class="product.active ? 'status-pill--active' : 'status-pill--inactive'"
                  >
                    {{ product.active ? "Ativo" : "Inativo" }}
                  </span>
                </td>
                <td>{{ formatDateTime(product.updatedAt) }}</td>
                <td class="users-actions">
                  <button
                    v-if="canEdit"
                    class="table-action"
                    type="button"
                    @click="editService(product)"
                  >
                    Editar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>

          <div v-if="!isLoading && filteredProducts.length === 0" class="users-empty-state">
            Nenhum serviço encontrado com os filtros atuais. Revise a busca ou
            inclua um item no catálogo para continuar.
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
            {{ isEditing ? "Editar serviço" : "Novo serviço" }}
          </p>
          <h4>Cadastro operacional</h4>
          <span>{{ serviceGuidance.title }}</span>
        </div>

        <div class="inline-action-bar">
          <span>
            {{ isEditing ? "Revise categoria, status e observações antes de salvar." : "Preencha os dados mínimos para incluir um novo serviço no catálogo." }}
          </span>
          <button class="ghost-button ghost-button--warning" type="button" @click="cancelEditing">
            Fechar painel
          </button>
        </div>

        <div class="detail-subsection">
          <strong>Orientação de cadastro</strong>
          <span>{{ serviceGuidance.body }}</span>
        </div>

        <form class="users-form" @submit.prevent="saveProduct">
          <label class="field">
            <span>Nome</span>
            <input
              v-model="draft.name"
              :class="{ 'input-error': Boolean(fieldErrors.name) }"
              type="text"
              placeholder="Ex.: Assistência médica integral"
              required
              :disabled="!canEdit || identityLocked"
              @blur="validateProductName"
            />
            <small v-if="fieldErrors.name" class="field-error">{{ fieldErrors.name }}</small>
          </label>

          <label class="field">
            <span>Categoria</span>
            <select
              v-model="draft.category"
              class="select-field"
              required
              :disabled="!canEdit || identityLocked"
            >
              <option
                v-for="category in productCategoryOptions"
                :key="category"
                :value="category"
              >
                {{ labelForProductCategory(category) }}
              </option>
            </select>
          </label>

          <div v-if="identityLocked" class="detail-subsection">
            <strong>Identidade preservada</strong>
            <span>
              Este serviço já possui vínculo contratual em
              {{ selectedService?.contractLinksCount }} registro(s). Para preservar o histórico,
              nome e categoria não podem mais ser alterados.
            </span>
          </div>

          <label class="field">
            <span>Observações</span>
            <textarea
              v-model="draft.notes"
              rows="4"
              placeholder="Complementos operacionais, limites ou observações úteis."
              :disabled="!canEdit"
            />
          </label>

          <label v-if="isEditing" class="toggle-field">
            <input v-model="draft.active" type="checkbox" :disabled="!canEdit" />
            <span>Serviço ativo</span>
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
                    : "Cadastrar serviço"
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

    <ActionModal
      v-model="isProductStatusModalOpen"
      title="Alterar status do serviço"
      :description="
        productPendingStatusToggle?.active
          ? `Deseja inativar o serviço ${productPendingStatusToggle.name}?`
          : `Deseja reativar o serviço ${productPendingStatusToggle?.name}?`
      "
      confirm-label="Confirmar"
      cancel-label="Cancelar"
      @confirm="confirmToggleProductStatus"
      @cancel="
        productPendingStatusToggle = null;
      "
    />

    <ActionModal
      v-model="isProductCategoryModalOpen"
      title="Alterar categoria do serviço"
      :description="
        productPendingCategoryChange
          ? `Selecione a nova categoria para ${productPendingCategoryChange.name}.`
          : ''
      "
      confirm-label="Salvar categoria"
      cancel-label="Cancelar"
      @confirm="confirmProductCategoryChange"
      @cancel="
        productPendingCategoryChange = null;
      "
    >
      <label class="field">
        <span>Categoria</span>
        <select v-model="categoryChangeDraft" class="select-field" required>
          <option
            v-for="category in productCategoryOptions"
            :key="category"
            :value="category"
          >
            {{ labelForProductCategory(category) }}
          </option>
        </select>
      </label>
    </ActionModal>
  </AppShell>
</template>
