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
  const refreshToken = ref<string | null>(null);
  const currentUser = ref<AuthUser | null>(null);
  const mustChangePassword = ref(false);
  const initialized = ref(false);
  let refreshRequest: Promise<string | null> | null = null;

  const isAuthenticated = computed(() => Boolean(accessToken.value));
  const displayName = computed(() => currentUser.value?.name ?? "Usuário");
  const role = computed(() => currentUser.value?.role ?? null);

  function persist() {
    if (accessToken.value) {
      localStorage.setItem(ACCESS_TOKEN_KEY, accessToken.value);
    } else {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
    }

    if (refreshToken.value) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken.value);
    } else {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    }

    if (currentUser.value) {
      localStorage.setItem(USER_KEY, JSON.stringify(currentUser.value));
    } else {
      localStorage.removeItem(USER_KEY);
    }

    localStorage.setItem(
      MUST_CHANGE_PASSWORD_KEY,
      String(mustChangePassword.value),
    );
  }

  function applySession(data: LoginResponse | ChangePasswordResponse) {
    accessToken.value = data.accessToken;
    refreshToken.value = data.refreshToken;
    mustChangePassword.value = data.mustChangePassword || data.passwordExpired;
    persist();
  }

  async function fetchProfile() {
    if (!accessToken.value) {
      currentUser.value = null;
      persist();
      return null;
    }

    const profile = await apiRequest<AuthProfileResponse>("/auth/me", {
      token: accessToken.value,
    });

    currentUser.value = profile.user;
    mustChangePassword.value =
      mustChangePassword.value || profile.passwordExpired;
    persist();
    return profile.user;
  }

  async function initialize() {
    accessToken.value = localStorage.getItem(ACCESS_TOKEN_KEY);
    refreshToken.value = localStorage.getItem(REFRESH_TOKEN_KEY);

    const storedUser = localStorage.getItem(USER_KEY);
    currentUser.value = storedUser ? (JSON.parse(storedUser) as AuthUser) : null;
    mustChangePassword.value =
      localStorage.getItem(MUST_CHANGE_PASSWORD_KEY) === "true";

    if (accessToken.value) {
      try {
        await fetchProfile();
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
    if (!refreshToken.value) {
      return null;
    }

    if (refreshRequest) {
      return refreshRequest;
    }

    refreshRequest = (async () => {
      try {
        const session = await apiRequest<LoginResponse>("/auth/refresh", {
          method: "POST",
          body: { refreshToken: refreshToken.value },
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
    const currentRefreshToken = refreshToken.value;

    accessToken.value = null;
    refreshToken.value = null;
    currentUser.value = null;
    mustChangePassword.value = false;
    persist();

    if (currentRefreshToken) {
      try {
        await apiRequest("/auth/logout", {
          method: "POST",
          body: { refreshToken: currentRefreshToken },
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
