<template>
  <RouterView />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from "vue";
import { RouterView, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "./stores/auth";

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
  "pointerdown",
  "keydown",
  "scroll",
  "touchstart",
];

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

let inactivityTimeoutId: number | null = null;

function clearInactivityTimeout() {
  if (inactivityTimeoutId !== null) {
    window.clearTimeout(inactivityTimeoutId);
    inactivityTimeoutId = null;
  }
}

async function handleInactivityLogout() {
  clearInactivityTimeout();

  if (!auth.isAuthenticated) {
    return;
  }

  await auth.logout();

  if (route.name !== "login") {
    await router.push("/login");
  }
}

function resetInactivityTimeout() {
  if (!auth.isAuthenticated) {
    clearInactivityTimeout();
    return;
  }

  clearInactivityTimeout();
  inactivityTimeoutId = window.setTimeout(() => {
    void handleInactivityLogout();
  }, INACTIVITY_TIMEOUT_MS);
}

function handleActivity() {
  resetInactivityTimeout();
}

onMounted(() => {
  for (const eventName of ACTIVITY_EVENTS) {
    window.addEventListener(eventName, handleActivity, { passive: true });
  }
});

onUnmounted(() => {
  clearInactivityTimeout();

  for (const eventName of ACTIVITY_EVENTS) {
    window.removeEventListener(eventName, handleActivity);
  }
});

watch(
  () => auth.isAuthenticated,
  (isAuthenticated) => {
    if (!isAuthenticated) {
      clearInactivityTimeout();
      return;
    }

    resetInactivityTimeout();
  },
  { immediate: true },
);

watch(
  () => route.fullPath,
  () => {
    resetInactivityTimeout();
  },
);
</script>
