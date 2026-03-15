<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";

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

const modules = [
  { label: "Dashboard", hint: "Visão geral", routeName: "home" },
  { label: "Contratos", hint: "Base contratual", routeName: "contracts" },
  {
    label: "Certames",
    hint: "Processos de seleção",
    routeName: "procurement-processes",
  },
  { label: "Parceiros", hint: "Partes e entidades", routeName: "partners" },
  { label: "Serviços", hint: "Catálogo operacional", routeName: "products" },
  {
    label: "Usuários",
    hint: "Administração",
    routeName: "users",
    adminOnly: true,
  },
  {
    label: "Auditoria",
    hint: "Logs e rastreabilidade",
    routeName: "audit-logs",
    adminOnly: true,
  },
];

const activeRouteNames = computed(() => {
  if (route.name === "contract-detail") {
    return ["contracts"];
  }

  return route.name ? [String(route.name)] : [];
});

const visibleModules = computed(() =>
  modules.filter((item) => !item.adminOnly || auth.role === "ADMIN"),
);

async function handleLogout() {
  await auth.logout();
  await router.push("/login");
}
</script>

<template>
  <div class="shell">
    <aside class="shell__sidebar">
      <p class="brand-block__eyebrow">AMN | AdMirabilis Contracts</p>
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
        <RouterLink
          v-for="item in visibleModules"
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
      </nav>

      <section class="shell__spotlight">
        <p class="shell__spotlight-label">Momento do produto</p>
        <strong>MVP operacional em evolução guiada pelo uso</strong>
        <span>
          Contratos, certames, usuários, catálogos e auditoria já convivem no mesmo shell.
        </span>
      </section>
    </aside>

    <main class="shell__content">
      <header class="shell__header">
        <div>
          <p class="shell__eyebrow">Painel interno AMN</p>
          <h2 class="shell__headline">
            AdMirabilis Contracts em operação assistida
          </h2>
        </div>

        <div class="shell__profile">
          <div>
            <strong>{{ auth.displayName }}</strong>
            <small>{{ userRoleLabel }}</small>
          </div>
          <button class="ghost-button" type="button" @click="handleLogout">
            Sair
          </button>
        </div>
      </header>

      <slot />

      <footer class="shell__footer">
        <div class="shell__signature">
          <img
            class="shell__signature-logo"
            src="/logo-admirabilis.png"
            alt="AdMirabilis"
          />
          <div>
            <strong>AdMirabilis Contracts</strong>
            <span>Software desenvolvido para a AMN</span>
          </div>
        </div>
        <small>© Adriano Medeiros - AdMirabilis Software</small>
      </footer>
    </main>
  </div>
</template>
