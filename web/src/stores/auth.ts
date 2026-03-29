import { computed, ref } from "vue";
import { defineStore } from "pinia";
import {
  apiRequest,
  type AuthProfileResponse,
  type AuthUser,
  type ChangePasswordResponse,
  type LoginResponse,
  registerTokenRefreshHandler,
} from "../services/api";

const ACCESS_TOKEN_KEY = "contracts-manager.access-token";
const REFRESH_TOKEN_KEY = "contracts-manager.refresh-token";
const USER_KEY = "contracts-manager.user";
const MUST_CHANGE_PASSWORD_KEY = "contracts-manager.must-change-password";
const REFRESH_SESSION_MARKER_KEY = "contracts-manager.refresh-session";

type LoginInput = {
  email: string;
  password: string;
};

type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};

export const useAuthStore = defineStore("auth", () => {
  const accessToken = ref<string | null>(null);
  const currentUser = ref<AuthUser | null>(null);
  const mustChangePassword = ref(false);
  const initialized = ref(false);
  let refreshRequest: Promise<string | null> | null = null;

  const isAuthenticated = computed(() => Boolean(accessToken.value));
  const displayName = computed(() => currentUser.value?.name ?? "Usuário");
  const role = computed(() => currentUser.value?.role ?? null);

  function persistRefreshState(hasRefreshSession: boolean) {
    if (hasRefreshSession) {
      sessionStorage.setItem(REFRESH_SESSION_MARKER_KEY, "true");
    } else {
      sessionStorage.removeItem(REFRESH_SESSION_MARKER_KEY);
    }
  }

  function clearLegacyPersistedSession() {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(MUST_CHANGE_PASSWORD_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  }

  function clearInMemorySession() {
    accessToken.value = null;
    currentUser.value = null;
    mustChangePassword.value = false;
  }

  function applySession(data: LoginResponse | ChangePasswordResponse) {
    accessToken.value = data.accessToken;
    mustChangePassword.value = data.mustChangePassword || data.passwordExpired;
    persistRefreshState(true);
  }

  async function fetchProfile() {
    if (!accessToken.value) {
      currentUser.value = null;
      return null;
    }

    const profile = await apiRequest<AuthProfileResponse>("/auth/me", {
      token: accessToken.value,
    });

    currentUser.value = profile.user;
    mustChangePassword.value =
      mustChangePassword.value || profile.passwordExpired;
    return profile.user;
  }

  async function initialize() {
    clearLegacyPersistedSession();
    clearInMemorySession();

    if (sessionStorage.getItem(REFRESH_SESSION_MARKER_KEY) === "true") {
      try {
        await refreshSession();
      } catch {
        await logout();
      }
    }

    initialized.value = true;
  }

  async function login(input: LoginInput) {
    const session = await apiRequest<LoginResponse>("/auth/login", {
      method: "POST",
      body: input,
    });

    applySession(session);
    await fetchProfile();
  }

  async function changePassword(input: ChangePasswordInput) {
    const session = await apiRequest<ChangePasswordResponse>(
      "/auth/change-password",
      {
        method: "POST",
        token: accessToken.value,
        body: input,
      },
    );

    applySession(session);
    await fetchProfile();
  }

  async function refreshSession() {
    if (sessionStorage.getItem(REFRESH_SESSION_MARKER_KEY) !== "true") {
      return null;
    }

    if (refreshRequest) {
      return refreshRequest;
    }

    refreshRequest = (async () => {
      try {
        const session = await apiRequest<LoginResponse>("/auth/refresh", {
          method: "POST",
          retryOnAuthFailure: false,
        });

        applySession(session);
        await fetchProfile();
        return accessToken.value;
      } catch {
        await logout();
        return null;
      } finally {
        refreshRequest = null;
      }
    })();

    return refreshRequest;
  }

  async function logout() {
    const hadRefreshSession =
      sessionStorage.getItem(REFRESH_SESSION_MARKER_KEY) === "true";

    clearInMemorySession();
    persistRefreshState(false);

    if (hadRefreshSession) {
      try {
        await apiRequest("/auth/logout", {
          method: "POST",
          retryOnAuthFailure: false,
        });
      } catch {
        // Local cleanup is enough for the MVP shell.
      }
    }
  }

  registerTokenRefreshHandler(refreshSession);

  return {
    accessToken,
    currentUser,
    displayName,
    initialized,
    isAuthenticated,
    mustUpdatePassword: mustChangePassword,
    role,
    changePassword,
    fetchProfile,
    initialize,
    login,
    logout,
    refreshSession,
  };
});
