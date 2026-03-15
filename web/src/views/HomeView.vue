<script setup lang="ts">
import AppShell from "../components/AppShell.vue";

const summaryCards = [
  {
    label: "Fluxo central",
    title: "Contratos e documentos já integrados ao backend",
    body: "O núcleo do domínio já cobre contratos, aditivos, partes, produtos e documentos com regras de negócio ativas.",
  },
  {
    label: "Segurança",
    title: "Sessões e senhas com proteção operacional",
    body: "JWT, refresh token, troca obrigatória de senha e endurecimento de autenticação já suportados pelo backend.",
  },
  {
    label: "Próxima tela-chave",
    title: "Detalhe do contrato como centro da operação",
    body: "O próximo passo do frontend é transformar o contrato em uma tela de trabalho com abas e ações integradas.",
  },
];

const roadmap = [
  "Login e shell autenticado",
  "Administração de usuários",
  "Cadastro de parceiros e produtos",
  "Certames com ciclo de vida controlado",
  "Contratos com visão operacional",
  "Aditivos e documentos por contexto",
];

const modules = [
  {
    title: "Usuários",
    description: "Administração de acesso, perfis e política de senha.",
    status: "Backend pronto",
  },
  {
    title: "Certames",
    description: "Fluxo com status, auditoria e bloqueio para cancelados.",
    status: "Backend pronto",
  },
  {
    title: "Contratos",
    description: "Núcleo contratual com vínculos, aditivos e documentos.",
    status: "Backend pronto",
  },
  {
    title: "Frontend detalhado",
    description: "Próxima etapa para transformar a base em sistema demonstrável.",
    status: "Em construção",
  },
];
</script>

<template>
  <AppShell>
    <section class="dashboard-hero">
      <div>
        <p class="dashboard-hero__eyebrow">Visão geral</p>
        <h3>Um MVP interno com cara de produto, não de protótipo.</h3>
        <p class="dashboard-hero__text">
          Este shell já prepara a navegação, a identidade visual e o fluxo de
          autenticação para a próxima rodada de telas funcionais.
        </p>
      </div>
      <div class="dashboard-hero__panel">
        <span>Frontend em Vue 3 + Vite + Pinia + Router</span>
        <strong>Identidade preservada. Experiência renovada.</strong>
      </div>
    </section>

    <section class="summary-grid">
      <article v-for="card in summaryCards" :key="card.title" class="summary-card">
        <p>{{ card.label }}</p>
        <h4>{{ card.title }}</h4>
        <span>{{ card.body }}</span>
      </article>
    </section>

    <section class="content-grid">
      <article class="panel-card">
        <div class="panel-card__header">
          <p>Roadmap visual imediato</p>
          <h4>Telas que já fazem sentido construir agora</h4>
        </div>

        <ol class="roadmap-list">
          <li v-for="item in roadmap" :key="item">{{ item }}</li>
        </ol>
      </article>

      <article class="panel-card panel-card--accent">
        <div class="panel-card__header">
          <p>Estado dos módulos</p>
          <h4>Base de backend pronta para receber a experiência de uso</h4>
        </div>

        <div class="module-stack">
          <div v-for="module in modules" :key="module.title" class="module-item">
            <div>
              <strong>{{ module.title }}</strong>
              <span>{{ module.description }}</span>
            </div>
            <em>{{ module.status }}</em>
          </div>
        </div>
      </article>
    </section>
  </AppShell>
</template>
