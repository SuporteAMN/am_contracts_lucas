<script setup lang="ts">
import AppShell from "../components/AppShell.vue";

const summaryCards = [
  {
    label: "Operação contratual",
    title: "Contratos, aditivos e documentos em uma base unificada",
    body: "O núcleo do domínio já cobre vigência, partes, serviços, aditivos e acervo documental com regras de negócio ativas.",
  },
  {
    label: "Segurança",
    title: "Sessoes e credenciais protegidas para uso interno",
    body: "JWT, refresh token, troca obrigatória de senha e endurecimento de autenticação já suportam o painel atual.",
  },
  {
    label: "Experiência",
    title: "Frontend evoluindo de shell para produto operacional",
    body: "A próxima camada de valor está em transformar as telas em fluxos de trabalho claros para a rotina administrativa.",
  },
];

const roadmap = [
  "Login, shell autenticado e troca obrigatória de senha",
  "Administração de usuários",
  "Cadastro de parceiros e serviços",
  "Certames com ciclo de vida controlado",
  "Contratos com visão operacional e detalhe dedicado",
  "Aditivos e documentos por contexto",
];

const modules = [
  {
    title: "Usuarios",
    description: "Administração de acesso, perfis, status e política de senha.",
    status: "Frontend e backend ativos",
  },
  {
    title: "Certames",
    description: "Fluxo com status, auditoria e bloqueio para cancelados.",
    status: "Frontend em consolidação",
  },
  {
    title: "Contratos",
    description: "Núcleo contratual com vínculos, aditivos, partes, serviços e documentos.",
    status: "Frontend em consolidação",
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
        <p class="dashboard-hero__eyebrow">Visão geral</p>
        <h3>Painel institucional para governança contratual e acompanhamento operacional.</h3>
        <p class="dashboard-hero__text">
          O sistema já oferece uma base navegável para usuários, certames,
          contratos e acervo documental, com backend validando as principais
          regras do domínio.
        </p>
      </div>
      <div class="dashboard-hero__panel">
        <span>Frontend em Vue 3 + Vite + Pinia + Router</span>
        <strong>Produto interno orientado à operação, rastreabilidade e segurança.</strong>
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
          <h4>Frentes atuais de consolidação do MVP</h4>
        </div>

        <ol class="roadmap-list">
          <li v-for="item in roadmap" :key="item">{{ item }}</li>
        </ol>
      </article>

      <article class="panel-card panel-card--accent">
        <div class="panel-card__header">
          <p>Estado dos modulos</p>
          <h4>Entrega em espiral sobre uma base técnica já funcional</h4>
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
