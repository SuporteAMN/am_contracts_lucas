<script setup lang="ts">
import AppShell from "../components/AppShell.vue";

const summaryCards = [
  {
    label: "Operacao contratual",
    title: "Contratos, aditivos e documentos em uma base unificada",
    body: "O nucleo do dominio ja cobre vigencia, partes, produtos, aditivos e acervo documental com regras de negocio ativas.",
  },
  {
    label: "Seguranca",
    title: "Sessoes e credenciais protegidas para uso interno",
    body: "JWT, refresh token, troca obrigatoria de senha e endurecimento de autenticacao ja suportam o painel atual.",
  },
  {
    label: "Experiencia",
    title: "Frontend evoluindo de shell para produto operacional",
    body: "A proxima camada de valor esta em transformar as telas em fluxos de trabalho claros para a rotina administrativa.",
  },
];

const roadmap = [
  "Login, shell autenticado e troca obrigatoria de senha",
  "Administracao de usuarios",
  "Cadastro de parceiros e produtos",
  "Certames com ciclo de vida controlado",
  "Contratos com visao operacional e detalhe dedicado",
  "Aditivos e documentos por contexto",
];

const modules = [
  {
    title: "Usuarios",
    description: "Administracao de acesso, perfis, status e politica de senha.",
    status: "Frontend e backend ativos",
  },
  {
    title: "Certames",
    description: "Fluxo com status, auditoria e bloqueio para cancelados.",
    status: "Frontend em consolidacao",
  },
  {
    title: "Contratos",
    description: "Nucleo contratual com vinculos, aditivos, partes, produtos e documentos.",
    status: "Frontend em consolidacao",
  },
  {
    title: "Base documental",
    description: "Acervo contratual preparado para evoluir para storage e assinatura digital.",
    status: "MVP operacional",
  },
];
</script>

<template>
  <AppShell>
    <section class="dashboard-hero">
      <div>
        <p class="dashboard-hero__eyebrow">Visao geral</p>
        <h3>Painel institucional para governanca contratual e acompanhamento operacional.</h3>
        <p class="dashboard-hero__text">
          O sistema ja oferece uma base navegavel para usuarios, certames,
          contratos e acervo documental, com backend validando as principais
          regras do dominio.
        </p>
      </div>
      <div class="dashboard-hero__panel">
        <span>Frontend em Vue 3 + Vite + Pinia + Router</span>
        <strong>Produto interno orientado a operacao, rastreabilidade e seguranca.</strong>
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
          <h4>Frentes atuais de consolidacao do MVP</h4>
        </div>

        <ol class="roadmap-list">
          <li v-for="item in roadmap" :key="item">{{ item }}</li>
        </ol>
      </article>

      <article class="panel-card panel-card--accent">
        <div class="panel-card__header">
          <p>Estado dos modulos</p>
          <h4>Entrega em espiral sobre uma base tecnica ja funcional</h4>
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
