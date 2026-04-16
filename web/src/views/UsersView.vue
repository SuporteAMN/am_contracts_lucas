<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";

import ActionModal from "../components/ActionModal.vue";
import AppShell from "../components/AppShell.vue";
import { ApiError, apiRequest, type AuthUser } from "../services/api";
import { useAuthStore } from "../stores/auth";
import { downloadCsv } from "../utils/csv";
import { canAccessAdminArea } from "../utils/permissions";

type UserRole = "ADMIN" | "EDITOR" | "VIEWER";
type SortDirection = "asc" | "desc";
type UserSortKey = "name" | "role" | "status" | "password" | "updatedAt";

type ManagedUser = AuthUser & {
  mustChangePassword: boolean;
  passwordChangedAt: string;
  createdAt: string;
  updatedAt: string;
};

type CreateUserResponse = {
  user: ManagedUser;
  deliveryMode: "email" | "manual";
  deliveryMessage: string;
  temporaryPassword?: string;
  loginUrl?: string;
};

const auth = useAuthStore();
const users = ref<ManagedUser[]>([]);
const isLoading = ref(false);
const isSubmitting = ref(false);
const feedbackMessage = ref("");
const feedbackTone = ref<"success" | "error">("success");
const selectedUserId = ref<string | null>(null);
const isFormPanelOpen = ref(false);
const temporaryPassword = ref("");
const temporaryLoginUrl = ref("");
const resetPassword = ref("");
const showAdminResetPassword = ref(false);
const copyPasswordFeedback = ref("");
const formCardRef = ref<HTMLElement | null>(null);
const userPendingRemoval = ref<ManagedUser | null>(null);
const isUserRemovalModalOpen = ref(false);
const userPendingStatusToggle = ref<ManagedUser | null>(null);
const isUserStatusModalOpen = ref(false);
const userPendingRoleChange = ref<ManagedUser | null>(null);
const isUserRoleModalOpen = ref(false);
const roleChangeDraft = ref<UserRole>("VIEWER");

const draft = reactive({
  name: "",
  email: "",
  role: "VIEWER" as UserRole,
  active: true,
});

const filters = reactive({
  search: "",
  role: "ALL" as UserRole | "ALL",
  status: "ACTIVE" as "ALL" | "ACTIVE" | "INACTIVE",
});
const sortState = reactive({
  key: "updatedAt" as UserSortKey,
  direction: "desc" as SortDirection,
});

const isAdmin = computed(() => canAccessAdminArea(auth.role));
const isEditing = computed(() => Boolean(selectedUserId.value));
const selectedUser = computed(
  () => users.value.find((user) => user.id === selectedUserId.value) || null,
);

const summary = computed(() => ({
  total: users.value.length,
  active: users.value.filter((user) => user.active).length,
  pendingPasswordChange: users.value.filter((user) => user.mustChangePassword)
    .length,
}));

const filteredUsers = computed(() => {
  const filtered = users.value.filter((user) => {
    const normalizedSearch = filters.search.trim().toLowerCase();
    const matchesSearch =
      normalizedSearch.length === 0 ||
      user.name.toLowerCase().includes(normalizedSearch) ||
      user.email.toLowerCase().includes(normalizedSearch);
    const matchesRole = filters.role === "ALL" || user.role === filters.role;
    const matchesStatus =
      filters.status === "ALL" ||
      (filters.status === "ACTIVE" ? user.active : !user.active);

    return matchesSearch && matchesRole && matchesStatus;
  });

  return [...filtered].sort((left, right) => {
    const factor = sortState.direction === "asc" ? 1 : -1;

    switch (sortState.key) {
      case "name":
        return factor * left.name.localeCompare(right.name, "pt-BR");
      case "role":
        return factor * left.role.localeCompare(right.role, "pt-BR");
      case "status":
        return factor * Number(left.active) - factor * Number(right.active);
      case "password":
        return (
          factor * Number(left.mustChangePassword) -
          factor * Number(right.mustChangePassword)
        );
      case "updatedAt":
      default:
        return (
          factor *
          (new Date(left.updatedAt).getTime() -
            new Date(right.updatedAt).getTime())
        );
    }
  });
});

const userGuidance = computed(() => {
  if (isEditing.value && selectedUser.value) {
    return {
      title: `Revise o acesso de ${selectedUser.value.name} com cuidado.`,
      body: "Use esta area para ajustar papel, status e dados cadastrais. A redefinicao de senha deve ser reservada a suporte administrativo ou contingencia.",
    };
  }

  return {
    title: "Crie acessos com a menor permissao necessaria para a operacao.",
    body: "Novos usuarios recebem senha temporaria e serao obrigados a troca-la no primeiro acesso. Prefira perfis de visualizacao ou edicao quando nao houver necessidade administrativa.",
  };
});

const isFormActive = computed(
  () =>
    isFormPanelOpen.value &&
    (isEditing.value ||
      Boolean(draft.name.trim()) ||
      Boolean(draft.email.trim()) ||
      Boolean(resetPassword.value.trim())),
);

const roleOptions: UserRole[] = ["ADMIN", "EDITOR", "VIEWER"];

function setFeedback(message: string, tone: "success" | "error" = "success") {
  feedbackMessage.value = message;
  feedbackTone.value = tone;
}

function resetTransientUiState() {
  feedbackMessage.value = "";
  feedbackTone.value = "success";
  temporaryPassword.value = "";
  temporaryLoginUrl.value = "";
  copyPasswordFeedback.value = "";
}

function clearForm() {
  selectedUserId.value = null;
  draft.name = "";
  draft.email = "";
  draft.role = "VIEWER";
  draft.active = true;
  resetPassword.value = "";
  showAdminResetPassword.value = false;
  temporaryLoginUrl.value = "";
  copyPasswordFeedback.value = "";
}

async function openCreateForm() {
  clearForm();
  temporaryPassword.value = "";
  temporaryLoginUrl.value = "";
  copyPasswordFeedback.value = "";
  isFormPanelOpen.value = true;
  await nextTick();
  formCardRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function cancelEditing() {
  clearForm();
  temporaryPassword.value = "";
  temporaryLoginUrl.value = "";
  copyPasswordFeedback.value = "";
  feedbackMessage.value = "";
  isFormPanelOpen.value = false;
}

function loadUserIntoForm(user: ManagedUser) {
  isFormPanelOpen.value = true;
  selectedUserId.value = user.id;
  draft.name = user.name;
  draft.email = user.email;
  draft.role = user.role;
  draft.active = user.active;
  resetPassword.value = "";
  showAdminResetPassword.value = false;
  temporaryPassword.value = "";
  temporaryLoginUrl.value = "";
  copyPasswordFeedback.value = "";
  feedbackMessage.value = "";

  nextTick(() => {
    formCardRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function formatRole(role: UserRole) {
  switch (role) {
    case "ADMIN":
      return "Administrador";
    case "EDITOR":
      return "Editor";
    default:
      return "Visualizador";
  }
}

function toggleSort(key: UserSortKey) {
  if (sortState.key === key) {
    sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
    return;
  }

  sortState.key = key;
  sortState.direction = key === "updatedAt" ? "desc" : "asc";
}

function sortLabel(key: UserSortKey, label: string) {
  if (sortState.key !== key) {
    return label;
  }

  return `${label} ${sortState.direction === "asc" ? "↑" : "↓"}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function exportUsersCsv() {
  downloadCsv("usuarios.csv", filteredUsers.value, [
    { header: "Nome", value: (user) => user.name },
    { header: "E-mail", value: (user) => user.email },
    { header: "Papel", value: (user) => formatRole(user.role) },
    { header: "Status", value: (user) => (user.active ? "Ativo" : "Inativo") },
    {
      header: "Troca de senha pendente",
      value: (user) => (user.mustChangePassword ? "Sim" : "Nao"),
    },
    { header: "Atualizado em", value: (user) => formatDate(user.updatedAt) },
  ]);
}

function clearFilters() {
  filters.search = "";
  filters.role = "ALL";
  filters.status = "ACTIVE";
}

async function loadUsers() {
  if (!auth.accessToken || !isAdmin.value) {
    return;
  }

  isLoading.value = true;

  try {
    users.value = await apiRequest<ManagedUser[]>("/users", {
      token: auth.accessToken,
    });
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Nao foi possivel carregar os usuarios.",
      "error",
    );
  } finally {
    isLoading.value = false;
  }
}

async function saveUser() {
  if (!auth.accessToken) {
    return;
  }

  isSubmitting.value = true;
  temporaryPassword.value = "";
  temporaryLoginUrl.value = "";
  copyPasswordFeedback.value = "";

  try {
    if (isEditing.value && selectedUserId.value) {
      const updatedUser = await apiRequest<ManagedUser>(
        `/users/${selectedUserId.value}`,
        {
          method: "PATCH",
          token: auth.accessToken,
          body: {
            name: draft.name,
            email: draft.email,
            role: draft.role,
            active: draft.active,
          },
        },
      );

      users.value = users.value.map((user) =>
        user.id === updatedUser.id ? updatedUser : user,
      );
      setFeedback("Usuario atualizado com sucesso.");
    } else {
      const created = await apiRequest<CreateUserResponse>("/users", {
        method: "POST",
        token: auth.accessToken,
        body: {
          name: draft.name,
          email: draft.email,
          role: draft.role,
        },
      });

      users.value = [created.user, ...users.value];
      clearForm();
      temporaryPassword.value = created.temporaryPassword ?? "";
      temporaryLoginUrl.value = created.loginUrl ?? "";
      setFeedback(created.deliveryMessage || "Usuario criado com sucesso.");
      isFormPanelOpen.value = true;
      await nextTick();
      formCardRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Nao foi possivel salvar o usuario.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

async function copyTemporaryPassword() {
  if (!temporaryPassword.value) {
    return;
  }

  try {
    await navigator.clipboard.writeText(temporaryPassword.value);
    copyPasswordFeedback.value = "Senha copiada para a area de transferencia.";
  } catch {
    copyPasswordFeedback.value =
      "Nao foi possivel copiar automaticamente. Tente novamente.";
  }
}

async function reissueInitialAccess() {
  if (!auth.accessToken || !selectedUserId.value) {
    return;
  }

  isSubmitting.value = true;
  temporaryPassword.value = "";
  temporaryLoginUrl.value = "";
  copyPasswordFeedback.value = "";

  try {
    const result = await apiRequest<CreateUserResponse>(
      `/users/${selectedUserId.value}/reissue-access`,
      {
        method: "POST",
        token: auth.accessToken,
      },
    );

    users.value = users.value.map((user) =>
      user.id === result.user.id ? result.user : user,
    );

    if (selectedUserId.value === result.user.id) {
      draft.active = result.user.active;
      draft.role = result.user.role;
    }

    temporaryPassword.value = result.temporaryPassword ?? "";
    temporaryLoginUrl.value = result.loginUrl ?? "";
    setFeedback(
      result.deliveryMessage || "Acesso inicial reenviado com sucesso.",
    );
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Nao foi possivel reenviar o acesso inicial.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

async function submitPasswordReset() {
  if (!auth.accessToken || !selectedUserId.value || !resetPassword.value) {
    return;
  }

  isSubmitting.value = true;

  try {
    const updatedUser = await apiRequest<ManagedUser>(
      `/users/${selectedUserId.value}/password`,
      {
        method: "PATCH",
        token: auth.accessToken,
        body: {
          newPassword: resetPassword.value,
        },
      },
    );

    users.value = users.value.map((user) =>
      user.id === updatedUser.id ? updatedUser : user,
    );
    resetPassword.value = "";
    setFeedback(
      "Senha redefinida. O usuario precisara troca-la no proximo acesso.",
    );
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Nao foi possivel redefinir a senha.",
      "error",
    );
  } finally {
    isSubmitting.value = false;
  }
}

async function removeUser(user: ManagedUser) {
  userPendingRemoval.value = user;
  isUserRemovalModalOpen.value = true;
}

function promptToggleUserStatus(user: ManagedUser) {
  userPendingStatusToggle.value = user;
  isUserStatusModalOpen.value = true;
}

function promptChangeUserRole(user: ManagedUser) {
  userPendingRoleChange.value = user;
  roleChangeDraft.value = user.role;
  isUserRoleModalOpen.value = true;
}

async function confirmToggleUserStatus() {
  if (!auth.accessToken || !userPendingStatusToggle.value) {
    return;
  }

  const targetUser = userPendingStatusToggle.value;

  try {
    const updatedUser = await apiRequest<ManagedUser>(
      `/users/${targetUser.id}`,
      {
        method: "PATCH",
        token: auth.accessToken,
        body: {
          active: !targetUser.active,
        },
      },
    );

    users.value = users.value.map((user) =>
      user.id === updatedUser.id ? updatedUser : user,
    );

    if (selectedUserId.value === updatedUser.id) {
      draft.active = updatedUser.active;
    }

    setFeedback(
      updatedUser.active
        ? "Usuario reativado com sucesso."
        : "Usuario inativado com sucesso.",
    );
    isUserStatusModalOpen.value = false;
    userPendingStatusToggle.value = null;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Nao foi possivel alterar o status do usuario.",
      "error",
    );
  }
}

async function confirmUserRoleChange() {
  if (!auth.accessToken || !userPendingRoleChange.value) {
    return;
  }

  const targetUser = userPendingRoleChange.value;

  try {
    const updatedUser = await apiRequest<ManagedUser>(
      `/users/${targetUser.id}`,
      {
        method: "PATCH",
        token: auth.accessToken,
        body: {
          role: roleChangeDraft.value,
        },
      },
    );

    users.value = users.value.map((user) =>
      user.id === updatedUser.id ? updatedUser : user,
    );

    if (selectedUserId.value === updatedUser.id) {
      draft.role = updatedUser.role;
    }

    setFeedback(`Perfil de ${updatedUser.name} atualizado com sucesso.`);
    isUserRoleModalOpen.value = false;
    userPendingRoleChange.value = null;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Nao foi possivel alterar o perfil do usuario.",
      "error",
    );
  }
}

async function confirmUserRemoval() {
  if (!auth.accessToken || !userPendingRemoval.value) {
    return;
  }

  try {
    await apiRequest(`/users/${userPendingRemoval.value.id}`, {
      method: "DELETE",
      token: auth.accessToken,
    });

    users.value = users.value.filter(
      (current) => current.id !== userPendingRemoval.value?.id,
    );

    if (selectedUserId.value === userPendingRemoval.value.id) {
      clearForm();
    }

    setFeedback("Usu?rio excluido com sucesso.");
    isUserRemovalModalOpen.value = false;
    userPendingRemoval.value = null;
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Nao foi possivel excluir o usuario.",
      "error",
    );
  }
}

onMounted(loadUsers);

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
    <section v-if="!isAdmin" class="panel-card users-locked">
      <h4>Acesso restrito</h4>
      <span>
        Apenas administradores podem acessar a gestao de usuarios no estado
        atual do sistema.
      </span>
    </section>

    <template v-else>
      <section class="users-summary-grid">
        <article class="summary-card">
          <p>Usuarios totais</p>
          <h4>{{ summary.total }}</h4>
          <span>Contas atualmente cadastradas no ambiente.</span>
        </article>
        <article class="summary-card">
          <p>Usuarios ativos</p>
          <h4>{{ summary.active }}</h4>
          <span>Contas aptas a autenticar no sistema.</span>
        </article>
        <article class="summary-card">
          <p>Troca pendente</p>
          <h4>{{ summary.pendingPasswordChange }}</h4>
          <span>Usuarios que ainda precisam redefinir a senha.</span>
        </article>
      </section>

      <section
        class="users-layout"
        :class="{ 'users-layout--single': !isFormPanelOpen }"
      >
        <article class="panel-card users-table-card">
          <div class="users-table-header">
            <div>
              <p class="users-section-label">Usuarios atuais</p>
              <h4>
                {{
                  isLoading
                    ? "Carregando..."
                    : `${filteredUsers.length} registros visiveis`
                }}
              </h4>
            </div>
            <div class="users-actions">
              <button
                class="primary-button"
                type="button"
                @click="openCreateForm"
              >
                Novo usuario
              </button>
              <button
                class="ghost-button"
                type="button"
                @click="exportUsersCsv"
              >
                Exportar CSV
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
                placeholder="Nome ou e-mail"
              />
            </label>

            <label class="field users-toolbar__field">
              <span>Papel</span>
              <select v-model="filters.role" class="select-field">
                <option value="ALL">Todos</option>
                <option v-for="role in roleOptions" :key="role" :value="role">
                  {{ formatRole(role) }}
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
                      :class="{
                        'table-sort-button--active': sortState.key === 'name',
                      }"
                      type="button"
                      @click="toggleSort('name')"
                    >
                      {{ sortLabel("name", "Usuario") }}
                    </button>
                  </th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{
                        'table-sort-button--active': sortState.key === 'role',
                      }"
                      type="button"
                      @click="toggleSort('role')"
                    >
                      {{ sortLabel("role", "Papel") }}
                    </button>
                  </th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{
                        'table-sort-button--active': sortState.key === 'status',
                      }"
                      type="button"
                      @click="toggleSort('status')"
                    >
                      {{ sortLabel("status", "Status") }}
                    </button>
                  </th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{
                        'table-sort-button--active':
                          sortState.key === 'password',
                      }"
                      type="button"
                      @click="toggleSort('password')"
                    >
                      {{ sortLabel("password", "Senha") }}
                    </button>
                  </th>
                  <th>
                    <button
                      class="table-sort-button"
                      :class="{
                        'table-sort-button--active':
                          sortState.key === 'updatedAt',
                      }"
                      type="button"
                      @click="toggleSort('updatedAt')"
                    >
                      {{ sortLabel("updatedAt", "Atualizado") }}
                    </button>
                  </th>
                  <th class="table-actions-header">Acoes</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="user in filteredUsers" :key="user.id">
                  <td class="table-stack-cell">
                    <strong>{{ user.name }}</strong>
                    <span>{{ user.email }}</span>
                  </td>
                  <td>
                    <button
                      class="table-action"
                      type="button"
                      :title="`Alterar perfil de ${user.name}`"
                      @click="promptChangeUserRole(user)"
                    >
                      {{ formatRole(user.role) }}
                    </button>
                  </td>
                  <td class="table-status-cell">
                    <button
                      class="status-pill status-pill--button"
                      :class="
                        user.active
                          ? 'status-pill--active'
                          : 'status-pill--inactive'
                      "
                      type="button"
                      :title="
                        user.active
                          ? `Inativar ${user.name}`
                          : `Reativar ${user.name}`
                      "
                      @click="promptToggleUserStatus(user)"
                    >
                      {{ user.active ? "Ativo" : "Inativo" }}
                    </button>
                  </td>
                  <td>
                    {{
                      user.mustChangePassword ? "Troca pendente" : "Atualizada"
                    }}
                  </td>
                  <td class="table-date-cell">
                    {{ formatDate(user.updatedAt) }}
                  </td>
                  <td class="table-actions-cell">
                    <div class="users-actions">
                      <button
                        class="table-action"
                        type="button"
                        :title="`Editar ${user.name}`"
                        @click="loadUserIntoForm(user)"
                      >
                        Editar
                      </button>
                      <button
                        class="table-action table-action--danger"
                        type="button"
                        @click="removeUser(user)"
                      >
                        Excluir
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            <div
              v-if="!isLoading && filteredUsers.length === 0"
              class="users-empty-state"
            >
              Nenhum usuario encontrado com os filtros atuais. Ajuste a busca ou
              crie um novo acesso para continuar.
            </div>
          </div>
        </article>

        <aside
          v-if="isFormPanelOpen"
          ref="formCardRef"
          class="panel-card users-form-card"
          :class="{ 'users-form-card--active': isFormActive }"
        >
          <div class="panel-card__header">
            <p class="users-section-label">
              {{ isEditing ? "Editar usuario" : "Novo usuario" }}
            </p>
            <h4>
              {{
                isEditing
                  ? "Atualize dados e politicas"
                  : "Cadastrar novo acesso"
              }}
            </h4>
            <span>{{ userGuidance.title }}</span>
          </div>

          <div class="inline-action-bar">
            <span>
              {{
                isEditing
                  ? "Revise permissoes, status e senha administrativa com cuidado."
                  : "Preencha os dados minimos para liberar um novo acesso ao sistema."
              }}
            </span>
          </div>

          <div class="detail-subsection">
            <strong>Orientacao de cadastro</strong>
            <span>{{ userGuidance.body }}</span>
          </div>

          <form class="users-form" @submit.prevent="saveUser">
            <label class="field">
              <span>Nome</span>
              <input
                v-model="draft.name"
                type="text"
                placeholder="Ex.: Digite o nome do usuário"
                required
              />
            </label>

            <label class="field">
              <span>E-mail</span>
              <input
                v-model="draft.email"
                type="email"
                placeholder="usuario@amn.org.br"
                required
              />
            </label>

            <label class="field">
              <span>Papel</span>
              <select v-model="draft.role" class="select-field" required>
                <option v-for="role in roleOptions" :key="role" :value="role">
                  {{ formatRole(role) }}
                </option>
              </select>
            </label>

            <label v-if="isEditing" class="toggle-field">
              <input v-model="draft.active" type="checkbox" />
              <span>Usuario ativo</span>
            </label>

            <p
              v-if="feedbackMessage"
              class="feedback users-feedback"
              :class="
                feedbackTone === 'error'
                  ? 'feedback--error'
                  : 'feedback--success'
              "
            >
              {{ feedbackMessage }}
            </p>

            <div class="users-form__actions">
              <button
                class="primary-button"
                type="submit"
                :disabled="isSubmitting"
              >
                {{
                  isSubmitting
                    ? "Salvando..."
                    : isEditing
                      ? "Salvar alteracoes"
                      : "Cadastrar usuario"
                }}
              </button>
              <button
                v-if="isEditing"
                class="ghost-button"
                type="button"
                :disabled="isSubmitting || !selectedUser?.active"
                @click="reissueInitialAccess"
              >
                Reemitir acesso inicial
              </button>
              <button
                v-if="isEditing"
                class="ghost-button ghost-button--warning"
                type="button"
                @click="cancelEditing"
              >
                Cancelar edicao
              </button>
              <button
                v-if="!isEditing"
                class="ghost-button"
                type="button"
                @click="openCreateForm"
              >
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

            <div
              v-if="temporaryPassword"
              class="panel-card temporary-password-card"
            >
              <p class="users-section-label">Entrega manual de credenciais</p>
              <div class="temporary-password-card__row">
                <h4 class="temporary-password-card__value">
                  {{ temporaryPassword }}
                </h4>
                <button
                  class="ghost-button temporary-password-card__copy"
                  type="button"
                  @click="copyTemporaryPassword"
                >
                  Copiar senha
                </button>
              </div>
              <small
                v-if="copyPasswordFeedback"
                class="temporary-password-card__feedback"
              >
                {{ copyPasswordFeedback }}
              </small>
              <span>
                Registre essa senha com cuidado e encaminhe-a por canal seguro.
                O usuario sera obrigado a troca-la no primeiro acesso.
              </span>
              <span
                v-if="temporaryLoginUrl"
                class="temporary-password-card__feedback temporary-password-card__link"
              >
                URL de acesso: {{ temporaryLoginUrl }}
              </span>
            </div>
          </form>

          <section v-if="selectedUser" class="reset-card">
            <div class="panel-card__header">
              <p class="users-section-label">Redefinicao administrativa</p>
              <h4>Definir nova senha para {{ selectedUser.name }}</h4>
              <span>
                Use esse recurso apenas quando o usuario estiver sem acesso ou
                houver necessidade de contingencia.
              </span>
            </div>

            <form class="users-form" @submit.prevent="submitPasswordReset">
              <label class="field">
                <span>Nova senha</span>
                <input
                  v-model="resetPassword"
                  :type="showAdminResetPassword ? 'text' : 'password'"
                  placeholder="NovaSenha@123"
                  required
                />
                <button
                  class="password-toggle"
                  type="button"
                  @click="showAdminResetPassword = !showAdminResetPassword"
                >
                  {{ showAdminResetPassword ? "Ocultar" : "Mostrar" }}
                </button>
              </label>

              <button
                class="ghost-button"
                type="submit"
                :disabled="isSubmitting"
              >
                Redefinir senha
              </button>
            </form>
          </section>
        </aside>
      </section>
    </template>
  </AppShell>

  <ActionModal
    v-model="isUserStatusModalOpen"
    title="Alterar status do usuario"
    :description="
      userPendingStatusToggle
        ? userPendingStatusToggle.active
          ? `Deseja inativar ${userPendingStatusToggle.name}? O acesso ao sistema sera bloqueado ate nova ativacao.`
          : `Deseja reativar ${userPendingStatusToggle.name}? O acesso ao sistema sera restabelecido com a senha atual.`
        : 'Confirme a alteracao de status do usuario selecionado.'
    "
    confirm-label="Confirmar alteracao"
    confirm-tone="primary"
    @confirm="confirmToggleUserStatus"
    @cancel="userPendingStatusToggle = null"
  />

  <ActionModal
    v-model="isUserRoleModalOpen"
    title="Alterar perfil do usuario"
    :description="
      userPendingRoleChange
        ? `Selecione o novo perfil de ${userPendingRoleChange.name}.`
        : 'Selecione o novo perfil do usuario.'
    "
    confirm-label="Salvar perfil"
    :confirm-tone="roleChangeDraft === 'ADMIN' ? 'warning' : 'primary'"
    :cancel-tone="roleChangeDraft === 'ADMIN' ? 'danger' : 'default'"
    @confirm="confirmUserRoleChange"
    @cancel="userPendingRoleChange = null"
  >
    <p
      v-if="roleChangeDraft === 'ADMIN'"
      class="feedback feedback--error"
      style="margin-bottom: 1rem"
    >
      Tem certeza que deseja transformar o usuario em Administrador?
    </p>
    <label class="field">
      <span>Novo perfil</span>
      <select v-model="roleChangeDraft" class="select-field" required>
        <option v-for="role in roleOptions" :key="role" :value="role">
          {{ formatRole(role) }}
        </option>
      </select>
    </label>
  </ActionModal>

  <ActionModal
    v-model="isUserRemovalModalOpen"
    title="Excluir usuario"
    :description="
      userPendingRemoval
        ? `Confirme a exclusao de ${userPendingRemoval.name}. Esta acao nao podera ser desfeita.`
        : 'Confirme a exclusao do usuario selecionado.'
    "
    confirm-label="Excluir usuario"
    confirm-tone="danger"
    @confirm="confirmUserRemoval"
    @cancel="userPendingRemoval = null"
  />
</template>
