<script setup lang="ts">
import AppShell from "../components/AppShell.vue";

const summaryCards = [
  {
    label: "Fluxo central",
    title: "Contratos e documentos ja integrados ao backend",
    body: "O nucleo do dominio ja cobre contratos, aditivos, partes, produtos e documentos com regras de negocio ativas.",
  },
  {
    label: "Seguranca",
    title: "Sessoes e senhas com protecao operacional",
    body: "JWT, refresh token, troca obrigatoria de senha e endurecimento de autenticacao ja suportados pelo backend.",
  },
  {
    label: "Proxima tela-chave",
    title: "Detalhe do contrato como centro da operacao",
    body: "O proximo passo do frontend e transformar o contrato em uma tela de trabalho com abas e acoes integradas.",
  },
];

const roadmap = [
  "Login e shell autenticado",
  "Administracao de usuarios",
  "Cadastro de parceiros e produtos",
  "Certames com ciclo de vida controlado",
  "Contratos com visao operacional",
  "Aditivos e documentos por contexto",
];

const modules = [
  {
    title: "Usuarios",
    description: "Administracao de acesso, perfis e politica de senha.",
    status: "Backend pronto",
  },
  {
    title: "Certames",
    description: "Fluxo com status, auditoria e bloqueio para cancelados.",
    status: "Backend pronto",
  },
  {
    title: "Contratos",
    description: "Nucleo contratual com vinculos, aditivos e documentos.",
    status: "Backend pronto",
  },
  {
    title: "Frontend detalhado",
    description: "Proxima etapa para transformar a base em sistema demonstravel.",
    status: "Em construcao",
  },
];
</script>

<template>
  <AppShell>
    <section class="dashboard-hero">
      <div>
        <p class="dashboard-hero__eyebrow">Visao geral</p>
        <h3>Um MVP interno com cara de produto, nao de prototipo.</h3>
        <p class="dashboard-hero__text">
          Este shell ja prepara a navegacao, a identidade visual e o fluxo de
          autenticacao do AdMirabilis Contracts para a proxima rodada de telas
          funcionais.
        </p>
      </div>
      <div class="dashboard-hero__panel">
        <span>Frontend em Vue 3 + Vite + Pinia + Router</span>
        <strong>AMN em primeiro plano. AdMirabilis como assinatura.</strong>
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
          <h4>Telas que ja fazem sentido construir agora</h4>
        </div>

        <ol class="roadmap-list">
          <li v-for="item in roadmap" :key="item">{{ item }}</li>
        </ol>
      </article>

      <article class="panel-card panel-card--accent">
        <div class="panel-card__header">
          <p>Estado dos modulos</p>
          <h4>Base de backend pronta para receber a experiencia de uso</h4>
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
