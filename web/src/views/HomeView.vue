<script setup lang="ts">
import AppShell from "../components/AppShell.vue";

const summaryCards = [
  {
    label: "Operação contratual",
    title: "Contratos, aditivos e documentos em uma base unificada",
    body: "O núcleo do sistema já sustenta vigência, partes, serviços, aditivos e acervo documental com regras de negócio ativas.",
  },
  {
    label: "Segurança",
    title: "Acesso controlado para uso interno e rastreável",
    body: "Autenticação com refresh token, política de senhas, bloqueios de sessão e auditoria mínima já apoiam o uso administrativo diário.",
  },
  {
    label: "Continuidade",
    title: "Fluxos centrais prontos para expansão funcional",
    body: "Usuários, parceiros, serviços, certames e contratos já podem ser operados pelo frontend, com espaço para refinamento orientado ao uso real.",
  },
];

const nextActions = [
  "Consolidar o cadastro e a consulta de contratos com mais conforto operacional.",
  "Aprimorar o detalhamento documental e os vínculos de aditivos.",
  "Endurecer o backend conforme os atritos identificados no uso do frontend.",
  "Preparar a aplicação para demonstração institucional e validação com usuários-chave.",
];

const modules = [
  {
    title: "Usuários",
    description: "Gestão de acesso, papéis, status e política de senha.",
    status: "Operacional",
  },
  {
    title: "Certames",
    description: "Processos de seleção com modalidade, etapas e datas de referência.",
    status: "Operacional",
  },
  {
    title: "Contratos",
    description: "Base contratual com detalhe próprio para partes, serviços, aditivos e documentos.",
    status: "Operacional",
  },
  {
    title: "Acervo documental",
    description: "Documentos por contrato e aditivo, com histórico e exclusão lógica.",
    status: "MVP funcional",
  },
];
</script>

<template>
  <AppShell>
    <section class="dashboard-hero">
      <div>
        <p class="dashboard-hero__eyebrow">Visão geral</p>
        <h3>Painel institucional para governança contratual e acompanhamento da operação.</h3>
        <p class="dashboard-hero__text">
          O sistema já oferece uma base navegável para gestão de acessos,
          certames, contratos e documentação, com foco em rastreabilidade,
          segurança e evolução contínua.
        </p>
      </div>
      <div class="dashboard-hero__panel">
        <span>Plataforma interna em evolução contínua</span>
        <strong>Base operacional pronta para uso assistido, refinamento e validação institucional.</strong>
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
          <p>Próximos passos</p>
          <h4>Frentes imediatas de consolidação do produto</h4>
        </div>

        <ol class="roadmap-list">
          <li v-for="item in nextActions" :key="item">{{ item }}</li>
        </ol>
      </article>

      <article class="panel-card panel-card--accent">
        <div class="panel-card__header">
          <p>Estado dos módulos</p>
          <h4>Panorama atual da entrega funcional</h4>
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
