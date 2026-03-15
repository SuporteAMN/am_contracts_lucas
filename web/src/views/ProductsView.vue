<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import AppShell from "../components/AppShell.vue";
import { ApiError, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import {
  formatDateTime,
  labelForProductCategory,
  productCategoryOptions,
} from "../utils/domain";

type ProductCategory = (typeof productCategoryOptions)[number];

type Product = {
  id: string;
  name: string;
  category: ProductCategory;
  notes?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

const auth = useAuthStore();
const products = ref<Product[]>([]);
const isLoading = ref(false);
const isSubmitting = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");

const draft = reactive({
  name: "",
  category: "SAUDE" as ProductCategory,
  notes: "",
  active: true,
});

const filters = reactive({
  search: "",
  category: "ALL" as ProductCategory | "ALL",
  status: "ALL" as "ALL" | "ACTIVE" | "INACTIVE",
});

const canEdit = computed(() => auth.role === "ADMIN" || auth.role === "EDITOR");

const filteredProducts = computed(() =>
  products.value.filter((product) => {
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
  }),
);

function setFeedback(message: string, tone: "success" | "error" = "success") {
  feedbackMessage.value = message;
  feedbackTone.value = tone;
}

function resetForm() {
  draft.name = "";
  draft.category = "SAUDE";
  draft.notes = "";
  draft.active = true;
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
        : "Não foi possível carregar os produtos.",
      "error",
    );
  } finally {
    isLoading.value = false;
  }
}

async function createProduct() {
  if (!auth.accessToken || !canEdit.value) {
    return;
  }

  isSubmitting.value = true;

  try {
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
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível cadastrar o serviço.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadProducts);
</script>

<template>
  <AppShell>
    <section class="panel-card module-hero">
      <div>
        <p class="users-section-label">Serviços</p>
        <h4>Portfólio contratual para saúde, seguro, benefícios e serviços</h4>
        <span>
          Organize os serviços disponíveis para compor os contratos e manter a
          base pronta para vinculação operacional.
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
              <p class="users-section-label">Catálogo de serviços</p>
            <h4>{{ isLoading ? "Carregando..." : `${filteredProducts.length} registros` }}</h4>
          </div>
        </div>

        <div class="users-toolbar">
          <label class="field users-toolbar__field">
            <span>Buscar</span>
            <input v-model="filters.search" type="text" placeholder="Nome ou observação" />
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
                  <th>Serviço</th>
                <th>Categoria</th>
                <th>Status</th>
                <th>Atualizado</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="product in filteredProducts" :key="product.id">
                <td>
                  <strong>{{ product.name }}</strong>
                  <span>{{ product.notes || "Sem observações adicionais" }}</span>
                </td>
                <td>{{ labelForProductCategory(product.category) }}</td>
                <td>
                  <span
                    class="status-pill"
                    :class="product.active ? 'status-pill--active' : 'status-pill--inactive'"
                  >
                    {{ product.active ? "Ativo" : "Inativo" }}
                  </span>
                </td>
                <td>{{ formatDateTime(product.updatedAt) }}</td>
              </tr>
            </tbody>
          </table>

          <div v-if="!isLoading && filteredProducts.length === 0" class="users-empty-state">
              Nenhum serviço encontrado com os filtros atuais.
          </div>
        </div>
      </article>

      <aside class="panel-card users-form-card">
        <div class="panel-card__header">
          <p class="users-section-label">Novo serviço</p>
          <h4>{{ canEdit ? "Cadastro operacional" : "Consulta somente leitura" }}</h4>
        </div>

        <form class="users-form" @submit.prevent="createProduct">
          <label class="field">
            <span>Nome</span>
            <input v-model="draft.name" type="text" required :disabled="!canEdit" />
          </label>

          <label class="field">
            <span>Categoria</span>
            <select v-model="draft.category" class="select-field" :disabled="!canEdit">
              <option
                v-for="category in productCategoryOptions"
                :key="category"
                :value="category"
              >
                {{ labelForProductCategory(category) }}
              </option>
            </select>
          </label>

          <label class="field">
            <span>Observações</span>
            <textarea v-model="draft.notes" rows="4" :disabled="!canEdit" />
          </label>

          <div class="users-form__actions">
            <button class="primary-button" type="submit" :disabled="isSubmitting || !canEdit">
              {{ isSubmitting ? "Salvando..." : "Cadastrar serviço" }}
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
