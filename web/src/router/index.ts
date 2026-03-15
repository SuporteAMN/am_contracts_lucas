import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "../stores/auth";
import HomeView from "../views/HomeView.vue";
import LoginView from "../views/LoginView.vue";
import PasswordChangeView from "../views/PasswordChangeView.vue";
import UsersView from "../views/UsersView.vue";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/login",
      name: "login",
      component: LoginView,
      meta: { public: true },
    },
    {
      path: "/change-password",
      name: "change-password",
      component: PasswordChangeView,
      meta: { requiresAuth: true },
    },
    {
      path: "/",
      name: "home",
      component: HomeView,
      meta: { requiresAuth: true },
    },
    {
      path: "/users",
      name: "users",
      component: UsersView,
      meta: { requiresAuth: true },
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

  if (!auth.mustUpdatePassword && to.name === "change-password") {
    return { name: "home" };
  }

  return true;
});

export default router;
