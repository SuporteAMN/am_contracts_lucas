import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "../stores/auth";
import HomeView from "../views/HomeView.vue";
import LoginView from "../views/LoginView.vue";
import ForgotPasswordView from "../views/ForgotPasswordView.vue";
import PasswordChangeView from "../views/PasswordChangeView.vue";
import ResetPasswordView from "../views/ResetPasswordView.vue";
import PartnersView from "../views/PartnersView.vue";
import ProcurementProcessesView from "../views/ProcurementProcessesView.vue";
import ProductsView from "../views/ProductsView.vue";
import ContractsView from "../views/ContractsView.vue";
import ContractDetailView from "../views/ContractDetailView.vue";
import UsersView from "../views/UsersView.vue";
import AuditLogsView from "../views/AuditLogsView.vue";
import SystemErrorLogsView from "../views/SystemErrorLogsView.vue";
import { canAccessAdminArea } from "../utils/permissions";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/login",
      name: "login",
      component: LoginView,
      meta: { public: true, title: "Entrar" },
    },
    {
      path: "/forgot-password",
      name: "forgot-password",
      component: ForgotPasswordView,
      meta: { public: true, title: "Recuperar acesso" },
    },
    {
      path: "/reset-password",
      name: "reset-password",
      component: ResetPasswordView,
      meta: { public: true, title: "Redefinir senha" },
    },
    {
      path: "/change-password",
      name: "change-password",
      component: PasswordChangeView,
      meta: { requiresAuth: true, title: "Trocar senha" },
    },
    {
      path: "/",
      name: "home",
      component: HomeView,
      meta: { requiresAuth: true, title: "Dashboard" },
    },
    {
      path: "/users",
      name: "users",
      component: UsersView,
      meta: { requiresAuth: true, adminOnly: true, title: "Usuários" },
    },
    {
      path: "/audit-logs",
      name: "audit-logs",
      component: AuditLogsView,
      meta: { requiresAuth: true, adminOnly: true, title: "Auditoria" },
    },
    {
      path: "/system-error-logs",
      name: "system-error-logs",
      component: SystemErrorLogsView,
      meta: { requiresAuth: true, adminOnly: true, title: "Falhas técnicas" },
    },
    {
      path: "/partners",
      name: "partners",
      component: PartnersView,
      meta: { requiresAuth: true, title: "Parceiros" },
    },
    {
      path: "/products",
      name: "products",
      component: ProductsView,
      meta: { requiresAuth: true, title: "Serviços" },
    },
    {
      path: "/procurement-processes",
      name: "procurement-processes",
      component: ProcurementProcessesView,
      meta: { requiresAuth: true, title: "Certames" },
    },
    {
      path: "/contracts",
      name: "contracts",
      component: ContractsView,
      meta: { requiresAuth: true, title: "Contratos" },
    },
    {
      path: "/contracts/:id",
      name: "contract-detail",
      component: ContractDetailView,
      meta: { requiresAuth: true, title: "Detalhe do contrato" },
    },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();

  if (!auth.initialized) {
    await auth.initialize();
  }

  if (to.meta.public) {
    if (auth.isAuthenticated && !auth.mustUpdatePassword) {
      return { name: "home" };
    }

    return true;
  }

  if (!auth.isAuthenticated) {
    return { name: "login" };
  }

  if (auth.mustUpdatePassword && to.name !== "change-password") {
    return { name: "change-password" };
  }

  if (to.meta.adminOnly && !canAccessAdminArea(auth.role)) {
    return { name: "home" };
  }

  return true;
});

export default router;
