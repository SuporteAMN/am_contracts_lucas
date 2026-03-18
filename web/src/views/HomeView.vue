<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";

import AppShell from "../components/AppShell.vue";
import { ApiError, apiDownload, apiRequest } from "../services/api";
import { useAuthStore } from "../stores/auth";
import {
  formatDate,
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

type ExpiringContract = Contract & {
  daysRemaining: number;
};

const auth = useAuthStore();
const isLoading = ref(false);
const feedbackMessage = ref("");

const contracts = ref<Contract[]>([]);
const partners = ref<Partner[]>([]);
const products = ref<Product[]>([]);
const procurementProcesses = ref<ProcurementProcess[]>([]);

const monitoredContracts = computed(() =>
  contracts.value.filter((item) => item.status === "ATIVO" || item.status === "SUSPENSO"),
);

const expiringContracts = computed<ExpiringContract[]>(() => {
  const now = new Date();

  return monitoredContracts.value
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
    .filter((item) => item.daysRemaining >= 0)
    .sort((left, right) => left.daysRemaining - right.daysRemaining);
});

const expirationBuckets = computed(() => [
  {
    days: 45,
    count: expiringContracts.value.filter((item) => item.daysRemaining <= 45).length,
  },
  {
    days: 90,
    count: expiringContracts.value.filter(
      (item) => item.daysRemaining > 45 && item.daysRemaining <= 90,
    ).length,
  },
  {
    days: 180,
    count: expiringContracts.value.filter(
      (item) => item.daysRemaining > 90 && item.daysRemaining <= 180,
    ).length,
  },
]);

const shortExpiringContracts = computed(() =>
  expiringContracts.value.filter((item) => item.daysRemaining <= 180).slice(0, 5),
);

const hasMoreUrgentContracts = computed(
  () => expiringContracts.value.filter((item) => item.daysRemaining <= 180).length > 5,
);

const dashboardSummary = computed(() => {
  const activePartners = partners.value.filter((item) => item.active).length;
  const activeProducts = products.value.filter((item) => item.active).length;
  const activeProcurements = procurementProcesses.value.filter(
    (item) => item.status !== "CANCELLED" && item.status !== "CLOSED",
  ).length;

  return [
    {
      label: "Contratos ativos ou suspensos",
      value: monitoredContracts.value.length,
      description: "Base contratual em acompanhamento operacional.",
      routeName: "contracts",
      actionLabel: "Ver contratos",
    },
    {
      label: "Parceiros ativos",
      value: activePartners,
      description: "Base institucional e fornecedores ativos.",
      routeName: "partners",
      actionLabel: "Ver parceiros",
    },
    {
      label: "Serviços ativos",
      value: activeProducts,
      description: "Serviços e objetos disponíveis para operação.",
      routeName: "products",
      actionLabel: "Ver serviços",
    },
    {
      label: "Certames em curso",
      value: activeProcurements,
      description: "Processos de seleção ainda úteis para a operação.",
      routeName: "procurement-processes",
      actionLabel: "Ver certames",
    },
  ];
});

const baseActiveItems = computed(() => {
  const activePartners = partners.value.filter((item) => item.active).length;
  const activeProducts = products.value.filter((item) => item.active).length;
  const activeProcurements = procurementProcesses.value.filter(
    (item) => item.status !== "CANCELLED" && item.status !== "CLOSED",
  ).length;

  return [
    {
      label: "Parceiros ativos",
      value: activePartners,
      description: "Base institucional e fornecedores ativos.",
      routeName: "partners",
    },
    {
      label: "Serviços ativos",
      value: activeProducts,
      description: "Serviços e objetos disponíveis para operação.",
      routeName: "products",
    },
    {
      label: "Certames em curso",
      value: activeProcurements,
      description: "Processos ainda aproveitáveis na operação.",
      routeName: "procurement-processes",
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
      rawStatus: status,
      status: labelForProcurementStatus(status),
      count,
    }))
    .sort((left, right) => right.count - left.count);
});

function setFeedback(message: string) {
  feedbackMessage.value = message;
}

function urgencyTone(daysRemaining: number) {
  if (daysRemaining <= 45) {
    return "critical";
  }

  if (daysRemaining <= 90) {
    return "warning";
  }

  return "normal";
}

async function downloadExpiringContractsWorkbook() {
  if (!auth.accessToken) {
    return;
  }

  try {
    const { blob, fileName } = await apiDownload(
      "/contracts/reports/expiring-workbook",
      {
        token: auth.accessToken,
      },
    );

    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(objectUrl);
  } catch (error) {
    setFeedback(
      error instanceof ApiError
        ? error.message
        : "Não foi possível gerar o Excel de vigências.",
    );
  }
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
    <section class="panel-card dashboard-panel dashboard-panel--wide">
      <div class="dashboard-subheader">
        <div>
          <p class="users-section-label">Painel operacional</p>
        </div>
        <button class="ghost-button" type="button" @click="loadDashboard">
          Atualizar painel
        </button>
      </div>

      <div class="dashboard-operational-grid">
        <section class="dashboard-operational-block">
          <div class="dashboard-subheader">
            <strong>Vigências em acompanhamento</strong>
            <button class="ghost-button" type="button" @click="downloadExpiringContractsWorkbook">
              Exportar Excel
            </button>
          </div>

          <div class="deadline-band-grid">
            <article
              v-for="bucket in expirationBuckets"
              :key="bucket.days"
              class="deadline-band-card"
              :class="{
                'deadline-band-card--critical': bucket.days === 45,
                'deadline-band-card--warning': bucket.days === 90,
                'deadline-band-card--attention': bucket.days === 180,
              }"
            >
              <span>Até {{ bucket.days }} dias</span>
              <strong>{{ isLoading ? "..." : bucket.count }}</strong>
            </article>
          </div>

          <div v-if="isLoading" class="users-empty-state">
            Atualizando contratos com vigência monitorada...
          </div>

          <div v-else-if="shortExpiringContracts.length === 0" class="users-empty-state">
            Nenhum contrato ativo ou suspenso vence em até 180 dias. Abra contratos para revisar a base completa.
          </div>

          <div v-else class="module-stack">
            <div
              v-for="contract in shortExpiringContracts"
              :key="contract.id"
              class="module-item"
            >
              <div>
                <RouterLink
                  class="dashboard-inline-link dashboard-inline-link--title"
                  :to="{ name: 'contract-detail', params: { id: contract.id } }"
                >
                  {{ contract.contractNumber }} - {{ contract.title }}
                </RouterLink>
                <span>
                  {{ labelForContractStatus(contract.status) }} | encerra em
                  {{ formatDate(contract.endDate) }}
                </span>
              </div>
              <em
                class="deadline-pill"
                :class="{
                  'deadline-pill--critical': urgencyTone(contract.daysRemaining) === 'critical',
                  'deadline-pill--warning': urgencyTone(contract.daysRemaining) === 'warning',
                }"
              >
                {{ contract.daysRemaining }} dias
              </em>
            </div>
          </div>

          <RouterLink
            v-if="hasMoreUrgentContracts"
            class="dashboard-card-link"
            :to="{ name: 'contracts' }"
          >
            Ver todos
          </RouterLink>
        </section>

        <section class="dashboard-operational-block">
          <div class="dashboard-subheader">
            <strong>Base ativa</strong>
          </div>

          <div v-if="isLoading" class="users-empty-state">
            Consolidando o panorama da base operacional...
          </div>

          <div v-else class="module-stack">
            <div
              v-for="card in baseActiveItems"
              :key="card.label"
              class="module-item"
            >
              <div>
                <RouterLink
                  class="dashboard-inline-link dashboard-inline-link--title"
                  :to="{ name: card.routeName }"
                >
                  {{ card.label }}
                </RouterLink>
                <span>{{ card.description }}</span>
              </div>
              <em>{{ card.value }}</em>
            </div>
          </div>
        </section>
      </div>
    </section>

    <p v-if="feedbackMessage" class="feedback feedback--error dashboard-feedback">
      {{ feedbackMessage }}
    </p>

    <section class="summary-grid summary-grid--dashboard">
      <article
        v-for="card in dashboardSummary"
        :key="card.label"
        class="summary-card"
        :class="{ 'summary-card--loading': isLoading }"
      >
        <p>{{ card.label }}</p>
        <h4>{{ isLoading ? "..." : card.value }}</h4>
        <span>{{ isLoading ? "Atualizando indicador." : card.description }}</span>
        <RouterLink class="summary-card__link" :to="{ name: card.routeName }">
          {{ card.actionLabel }}
        </RouterLink>
      </article>
    </section>

    <section class="content-grid">
      <article class="panel-card panel-card--accent dashboard-panel">
        <div class="dashboard-subheader">
          <div>
            <p class="users-section-label">Certames por fase</p>
            <h4>Distribuição atual do fluxo de seleção</h4>
          </div>
          <RouterLink class="ghost-button" :to="{ name: 'procurement-processes' }">
            Ver certames
          </RouterLink>
        </div>

        <div v-if="isLoading" class="users-empty-state">
          Atualizando a distribuição dos certames...
        </div>

        <div v-else-if="procurementOverview.length === 0" class="users-empty-state">
          Nenhum certame cadastrado para compor a visão por fase. Abra o módulo de certames para iniciar o acompanhamento.
        </div>

        <div v-else class="module-stack">
          <div
            v-for="item in procurementOverview"
            :key="item.rawStatus"
            class="module-item"
          >
            <div>
              <strong>{{ item.status }}</strong>
              <span>Certames nesta etapa do fluxo.</span>
            </div>
            <em>{{ item.count }}</em>
          </div>
        </div>
      </article>

      <article class="panel-card dashboard-panel">
        <div class="panel-card__header">
          <p>Apoio a reports</p>
          <h4>Atalhos úteis para relatórios, reuniões e apresentações</h4>
        </div>

        <div class="module-stack">
          <div class="module-item">
            <div>
              <strong>Contratos e vigências críticas</strong>
              <span>Use contratos como base para relatórios e apresentações.</span>
            </div>
            <RouterLink class="dashboard-inline-link" :to="{ name: 'contracts' }">
              Abrir contratos
            </RouterLink>
          </div>

          <div class="module-item">
            <div>
              <strong>Certames em andamento</strong>
              <span>Consulte o andamento dos processos de seleção.</span>
            </div>
            <RouterLink class="dashboard-inline-link" :to="{ name: 'procurement-processes' }">
              Abrir certames
            </RouterLink>
          </div>

          <div class="module-item">
            <div>
              <strong>Base cadastral ativa</strong>
              <span>Verifique parceiros e serviços para apoio operacional.</span>
            </div>
            <RouterLink class="dashboard-inline-link" :to="{ name: 'partners' }">
              Abrir base cadastral
            </RouterLink>
          </div>
        </div>
      </article>
    </section>
  </AppShell>
</template>
