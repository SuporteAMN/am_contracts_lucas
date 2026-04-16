<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";

import { useAuthStore } from "../stores/auth";
import { canAccessAdminArea } from "../utils/permissions";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const userRoleLabel = computed(() => {
  switch (auth.role) {
    case "ADMIN":
      return "Administrador";
    case "EDITOR":
      return "Editor";
    case "VIEWER":
      return "Visualizador";
    default:
      return "Usuário";
  }
});

type ShellModule = {
  label: string;
  hint: string;
  routeName: string;
};

type ShellModuleGroup = {
  section: string;
  adminOnly?: boolean;
  items: ShellModule[];
};

const moduleGroups: ShellModuleGroup[] = [
  {
    section: "Operação",
    items: [
      { label: "Dashboard", hint: "Visão geral", routeName: "home" },
      { label: "Contratos", hint: "Base contratual", routeName: "contracts" },
      {
        label: "Certames",
        hint: "Processos de seleção",
        routeName: "procurement-processes",
      },
      { label: "Parceiros", hint: "Partes e entidades", routeName: "partners" },
      { label: "Serviços", hint: "Catálogo operacional", routeName: "products" },
    ],
  },
  {
    section: "Administração",
    adminOnly: true,
    items: [
      { label: "Usuários", hint: "Acessos e papéis", routeName: "users" },
      { label: "Auditoria", hint: "Logs e rastreabilidade", routeName: "audit-logs" },
      {
        label: "Falhas técnicas",
        hint: "Erros e integrações",
        routeName: "system-error-logs",
      },
    ],
  },
];

const activeRouteNames = computed(() => {
  if (route.name === "contract-detail") {
    return ["contracts"];
  }

  return route.name ? [String(route.name)] : [];
});

const visibleModuleGroups = computed(() =>
  moduleGroups.filter((group) => !group.adminOnly || canAccessAdminArea(auth.role)),
);

const currentModuleTitle = computed(() => {
  const routeTitle =
    typeof route.meta.title === "string" && route.meta.title.trim()
      ? route.meta.title.trim()
      : null;

  if (routeTitle) {
    return routeTitle;
  }

  const visibleItem = visibleModuleGroups.value
    .flatMap((group) => group.items)
    .find((item) => item.routeName === route.name);

  return visibleItem?.label ?? "AMContracts";
});

async function handleLogout() {
  await auth.logout();
  await router.push("/login");
}

async function handleChangePassword() {
  await router.push("/change-password");
}
</script>

<template>
  <div class="shell">
    <aside class="shell__sidebar">
      <p class="brand-block__eyebrow">AMN | AMContracts</p>

      <div class="brand-block">
        <img class="brand-block__logo" src="/logo-amn.png" alt="AMN" />
        <div>
          <h1 class="brand-block__title">Abrigo do Marinheiro</h1>
          <small class="brand-block__subtle">
            Gerenciamento de contratos e processos com excelência.
          </small>
        </div>
      </div>

      <nav class="shell__nav">
        <section
          v-for="group in visibleModuleGroups"
          :key="group.section"
          class="shell__nav-group"
        >
          <p class="shell__nav-group-label">{{ group.section }}</p>

          <RouterLink
            v-for="item in group.items"
            :key="item.label"
            class="nav-link"
            :class="{
              'nav-link--active':
                item.routeName && activeRouteNames.includes(item.routeName),
            }"
            :to="item.routeName ? { name: item.routeName } : { name: 'home' }"
          >
            <span>{{ item.label }}</span>
            <small>{{ item.hint }}</small>
          </RouterLink>
        </section>
      </nav>

      <small class="shell__sidebar-note">© Adriano Medeiros - AdMirabilis Software</small>
    </aside>

    <main class="shell__content">
      <header class="shell__header">
        <div>
          <h2 class="shell__headline">{{ currentModuleTitle }}</h2>
        </div>

        <div class="shell__profile">
          <div>
            <strong>{{ auth.displayName }}</strong>
            <small>{{ userRoleLabel }}</small>
          </div>

          <button class="ghost-button" type="button" @click="handleChangePassword">
            Trocar senha
          </button>
          <button class="ghost-button" type="button" @click="handleLogout">
            Sair
          </button>
        </div>
      </header>

      <slot />
    </main>
  </div>
</template>
