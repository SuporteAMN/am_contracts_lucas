<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";

import AppShell from "../components/AppShell.vue";
import { ApiError, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import {
  formatDate,
  formatDateTime,
  labelForContractStatus,
  labelForProcurementStatus,
} from "../utils/domain";

type Contract = {
  id: string;
  contractNumber: string;
  title: string;
  status: string;
  endDate: string;
};

type Partner = {
  id: string;
  active: boolean;
};

type Product = {
  id: string;
  active: boolean;
};

type ProcurementProcess = {
  id: string;
  number: string;
  title: string;
  status: string;
};

type AuditLog = {
  id: string;
  action: string;
  entityType: string;
  timestamp: string;
  description?: string | null;
};

const auth = useAuthStore();
const isLoading = ref(false);
const feedbackMessage = ref("");

const contracts = ref<Contract[]>([]);
const partners = ref<Partner[]>([]);
const products = ref<Product[]>([]);
const procurementProcesses = ref<ProcurementProcess[]>([]);
const latestActions = ref<AuditLog[]>([]);

const upcomingWindowDays = 45;

const upcomingExpirations = computed(() => {
  const now = new Date();
  const limit = new Date();
  limit.setDate(limit.getDate() + upcomingWindowDays);

  return contracts.value
    .filter((item) => item.status === "ATIVO" || item.status === "SUSPENSO")
    .map((item) => {
      const endDate = new Date(item.endDate);
      const daysRemaining = Math.ceil(
        (endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );

      return {
        ...item,
        daysRemaining,
      };
    })
    .filter((item) => item.daysRemaining >= 0 && new Date(item.endDate) <= limit)
    .sort((left, right) => left.daysRemaining - right.daysRemaining)
    .slice(0, 6);
});

const dashboardSummary = computed(() => {
  const activeContracts = contracts.value.filter(
    (item) => item.status === "ATIVO" || item.status === "SUSPENSO",
  );
  const activePartners = partners.value.filter((item) => item.active).length;
  const activeProducts = products.value.filter((item) => item.active).length;
  const activeProcurements = procurementProcesses.value.filter(
    (item) => item.status !== "CANCELLED" && item.status !== "CLOSED",
  ).length;

  return [
    {
      label: "Contratos na base",
      value: contracts.value.length,
      description: `${activeContracts.length} com operação em curso.`,
      routeName: "contracts",
      actionLabel: "Ver contratos",
    },
    {
      label: "Vigências próximas",
      value: upcomingExpirations.value.length,
      description: `Encerram nos próximos ${upcomingWindowDays} dias.`,
      routeName: "contracts",
      actionLabel: "Acompanhar vigências",
    },
    {
      label: "Parceiros e serviços",
      value: activePartners + activeProducts,
      description: `${activePartners} parceiros e ${activeProducts} serviços ativos.`,
      routeName: "partners",
      actionLabel: "Ver base cadastral",
    },
    {
      label: "Certames ativos",
      value: activeProcurements,
      description: "Processos ainda em andamento ou passíveis de vínculo.",
      routeName: "procurement-processes",
      actionLabel: "Ver certames",
    },
  ];
});

const procurementOverview = computed(() => {
  const counts = new Map<string, number>();

  procurementProcesses.value.forEach((item) => {
    counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
  });

  return Array.from(counts.entries())
    .map(([status, count]) => ({
      status: labelForProcurementStatus(status),
      count,
    }))
    .sort((left, right) => right.count - left.count);
});

const roleActionsTitle = computed(() =>
  auth.role === "ADMIN" ? "Minhas últimas ações" : "Sua sessão atual",
);

const roleActionsDescription = computed(() =>
  auth.role === "ADMIN"
    ? "Eventos recentes registrados para o seu usuário na trilha de auditoria."
    : "A auditoria detalhada permanece disponível apenas para administradores.",
);

const dashboardStatusMessage = computed(() => {
  if (isLoading.value) {
    return "Atualizando indicadores operacionais do painel.";
  }

  if (upcomingExpirations.value.length > 0) {
    return `${upcomingExpirations.value.length} contratos exigem atenção de vigência.`;
  }

  return "Nenhuma vigência próxima identificada no momento.";
});

function setFeedback(message: string) {
  feedbackMessage.value = message;
}

function actionLabel(action: string) {
  const labels: Record<string, string> = {
    CREATE: "Criação",
    UPDATE: "Atualização",
    DELETE: "Exclusão",
    STATUS_CHANGE: "Mudança de status",
    LOGIN: "Login",
    UPLOAD: "Envio",
  };

  return labels[action] ?? action;
}

function entityLabel(entityType: string) {
  const labels: Record<string, string> = {
    USER: "Usuário",
    PARTNER: "Parceiro",
    PRODUCT: "Serviço",
    PROCUREMENT_PROCESS: "Certame",
    CONTRACT: "Contrato",
    CONTRACT_PARTY: "Parte do contrato",
    CONTRACT_PRODUCT: "Serviço do contrato",
    CONTRACT_AMENDMENT: "Aditivo",
    DOCUMENT: "Documento",
  };

  return labels[entityType] ?? entityType;
}

async function loadDashboard() {
  if (!auth.accessToken) {
    return;
  }

  isLoading.value = true;
  feedbackMessage.value = "";

  try {
    const [loadedContracts, loadedPartners, loadedProducts, loadedProcesses] =
      await Promise.all([
        apiRequest<Contract[]>("/contracts", { token: auth.accessToken }),
        apiRequest<Partner[]>("/partners", { token: auth.accessToken }),
        apiRequest<Product[]>("/products", { token: auth.accessToken }),
        apiRequest<ProcurementProcess[]>("/procurement-processes", {
          token: auth.accessToken,
        }),
      ]);

    contracts.value = loadedContracts;
    partners.value = loadedPartners;
    products.value = loadedProducts;
    procurementProcesses.value = loadedProcesses;

    if (auth.role === "ADMIN" && auth.currentUser?.id) {
      latestActions.value = await apiRequest<AuditLog[]>(
        `/audit-logs?userId=${auth.currentUser.id}&limit=5`,
        { token: auth.accessToken },
      );
    } else {
      latestActions.value = [];
    }
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível carregar o painel inicial.",
    );
  } finally {
    isLoading.value = false;
  }
}

onMounted(loadDashboard);
</script>

<template>
  <AppShell>
    <section class="dashboard-hero">
      <div>
        <p class="dashboard-hero__eyebrow">Painel operacional</p>
        <h3>Governança contratual com visão prática da base e dos próximos prazos.</h3>
        <p class="dashboard-hero__text">
          Acompanhe contratos, certames, parceiros, serviços e a movimentação do
          usuário atual a partir de uma visão consolidada da operação.
        </p>
      </div>
      <div class="dashboard-hero__panel">
        <span>{{ isLoading ? "Atualizando dados do painel" : "Situação da base" }}</span>
        <strong>{{ dashboardStatusMessage }}</strong>
      </div>
    </section>

    <p v-if="feedbackMessage" class="feedback feedback--error dashboard-feedback">
      {{ feedbackMessage }}
    </p>

    <section class="summary-grid">
      <article
        v-for="card in dashboardSummary"
        :key="card.label"
        class="summary-card"
        :class="{ 'summary-card--loading': isLoading }"
      >
        <p>{{ card.label }}</p>
        <h4>{{ isLoading ? "..." : card.value }}</h4>
        <span>{{ isLoading ? "Atualizando informações do indicador." : card.description }}</span>
        <RouterLink class="summary-card__link" :to="{ name: card.routeName }">
          {{ card.actionLabel }}
        </RouterLink>
      </article>
    </section>

    <section class="content-grid">
      <article class="panel-card">
        <div class="panel-card__header">
          <p>Vigências próximas</p>
          <h4>Contratos que merecem atenção nos próximos {{ upcomingWindowDays }} dias</h4>
        </div>

        <div v-if="isLoading" class="users-empty-state">
          Atualizando contratos com vigência próxima...
        </div>

        <div v-else-if="upcomingExpirations.length === 0" class="users-empty-state">
          Nenhum contrato ativo ou suspenso com encerramento próximo.
        </div>

        <div v-else class="module-stack">
          <div
            v-for="contract in upcomingExpirations"
            :key="contract.id"
            class="module-item"
          >
            <div>
              <strong>{{ contract.contractNumber }} - {{ contract.title }}</strong>
              <span>
                {{ labelForContractStatus(contract.status) }} | encerra em
                {{ formatDate(contract.endDate) }}
              </span>
            </div>
            <em>{{ contract.daysRemaining }} dias</em>
          </div>
        </div>

        <RouterLink class="ghost-button dashboard-card-link" :to="{ name: 'contracts' }">
          Ver contratos
        </RouterLink>
      </article>

      <article class="panel-card panel-card--accent">
        <div class="panel-card__header">
          <p>Panorama da base</p>
          <h4>Distribuição atual dos certames e dos cadastros operacionais</h4>
        </div>

        <div v-if="isLoading" class="users-empty-state">
          Consolidando panorama da base e das fases dos certames...
        </div>

        <div v-else class="module-stack">
          <div class="module-item">
            <div>
              <strong>Parceiros</strong>
              <span>{{ partners.length }} registros na base institucional.</span>
            </div>
            <em>{{ partners.filter((item) => item.active).length }} ativos</em>
          </div>

          <div class="module-item">
            <div>
              <strong>Serviços</strong>
              <span>{{ products.length }} itens disponíveis para composição contratual.</span>
            </div>
            <em>{{ products.filter((item) => item.active).length }} ativos</em>
          </div>

          <div
            v-for="item in procurementOverview"
            :key="item.status"
            class="module-item"
          >
            <div>
              <strong>{{ item.status }}</strong>
              <span>Certames nesta fase do fluxo.</span>
            </div>
            <em>{{ item.count }}</em>
          </div>

          <div v-if="procurementOverview.length === 0" class="users-empty-state">
            Nenhum certame cadastrado para compor a visão por fase.
          </div>
        </div>

        <RouterLink
          class="ghost-button dashboard-card-link"
          :to="{ name: 'procurement-processes' }"
        >
          Ver certames
        </RouterLink>
      </article>
    </section>

    <section class="content-grid">
      <article class="panel-card">
        <div class="panel-card__header">
          <p>{{ roleActionsTitle }}</p>
          <h4>{{ roleActionsDescription }}</h4>
        </div>

        <div v-if="isLoading" class="users-empty-state">
          Carregando o histórico recente da sua sessão...
        </div>

        <div v-else-if="auth.role !== 'ADMIN'" class="users-empty-state">
          Seu perfil atual é <strong>{{ auth.role }}</strong>. O painel segue
          mostrando a situação geral da base, e a auditoria detalhada permanece
          acessível apenas para administradores.
        </div>

        <div v-else-if="latestActions.length === 0" class="users-empty-state">
          Nenhuma ação recente foi encontrada para o seu usuário na janela consultada.
        </div>

        <div v-else class="module-stack">
          <div
            v-for="item in latestActions"
            :key="item.id"
            class="module-item"
          >
            <div>
              <strong>{{ actionLabel(item.action) }} em {{ entityLabel(item.entityType) }}</strong>
              <span>{{ item.description || "Evento registrado na trilha de auditoria." }}</span>
            </div>
            <em>{{ formatDateTime(item.timestamp) }}</em>
          </div>
        </div>

        <RouterLink
          v-if="auth.role === 'ADMIN'"
          class="ghost-button dashboard-card-link"
          :to="{ name: 'audit-logs' }"
        >
          Ir para auditoria
        </RouterLink>
      </article>

      <article class="panel-card">
        <div class="panel-card__header">
          <p>Direção do produto</p>
          <h4>Próximos incrementos mais valiosos para a operação</h4>
        </div>

        <ol class="roadmap-list">
          <li>Transformar certames e contratos em fluxos ainda mais guiados e menos interrompidos.</li>
          <li>Reforçar o dashboard com visões filtradas e saídas úteis para relatórios.</li>
          <li>Preparar armazenamento real de documentos e integrações de apoio operacional.</li>
          <li>Consolidar a experiência por perfil com menos ruído e mais foco na tarefa.</li>
        </ol>
      </article>
    </section>
  </AppShell>
</template>
