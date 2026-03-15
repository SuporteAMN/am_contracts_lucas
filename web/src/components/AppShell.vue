<script setup lang="ts">
import { computed } from "vue";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();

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
  { label: "Dashboard", hint: "Visão geral", active: true },
  { label: "Contratos", hint: "Núcleo do sistema" },
  { label: "Certames", hint: "Fluxo licitatório" },
  { label: "Usuários", hint: "Administração" },
  { label: "Documentos", hint: "Rastreabilidade" },
];
</script>

<template>
  <div class="shell">
    <aside class="shell__sidebar">
      <div class="brand-block">
        <img class="brand-block__logo" src="/logo-amn.png" alt="AMN" />
        <div>
          <p class="brand-block__eyebrow">Contracts Manager</p>
          <h1 class="brand-block__title">Governança contratual</h1>
        </div>
      </div>

      <nav class="shell__nav">
        <a
          v-for="item in modules"
          :key="item.label"
          class="nav-link"
          :class="{ 'nav-link--active': item.active }"
          href="#"
        >
          <span>{{ item.label }}</span>
          <small>{{ item.hint }}</small>
        </a>
      </nav>

      <section class="shell__spotlight">
        <p class="shell__spotlight-label">Próxima evolução</p>
        <strong>Detalhe de contrato com abas operacionais</strong>
        <span>
          Partes, produtos, aditivos e documentos em uma experiência única.
        </span>
      </section>
    </aside>

    <main class="shell__content">
      <header class="shell__header">
        <div>
          <p class="shell__eyebrow">Painel interno AMN</p>
          <h2 class="shell__headline">MVP operacional do Contracts Manager</h2>
        </div>

        <div class="shell__profile">
          <div>
            <strong>{{ auth.displayName }}</strong>
            <small>{{ userRoleLabel }}</small>
          </div>
          <button class="ghost-button" type="button" @click="auth.logout">
            Sair
          </button>
        </div>
      </header>

      <slot />
    </main>
  </div>
</template>
