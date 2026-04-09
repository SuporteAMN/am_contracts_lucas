<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { ApiError, apiRequest } from "../services/api";

const route = useRoute();
const router = useRouter();

const form = reactive({
  newPassword: "",
  confirmPassword: "",
});

const fieldErrors = reactive({
  token: "",
  newPassword: "",
  confirmPassword: "",
});

const isSubmitting = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const showNewPassword = ref(false);
const showConfirmPassword = ref(false);

const token = computed(() => {
  const rawToken = route.query.token;
  return typeof rawToken === "string" ? rawToken.trim() : "";
});

function validateToken() {
  if (!token.value) {
    fieldErrors.token = "O link de recuperação está incompleto ou inválido.";
    return false;
  }

  fieldErrors.token = "";
  return true;
}

function validateNewPassword() {
  if (!form.newPassword) {
    fieldErrors.newPassword = "Informe a nova senha.";
    return false;
  }

  if (!/^.*(?=.{8,})(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).*$/.test(form.newPassword)) {
    fieldErrors.newPassword =
      "Use ao menos 8 caracteres, com maiúscula, número e caractere especial.";
    return false;
  }

  fieldErrors.newPassword = "";
  return true;
}

function validateConfirmPassword() {
  if (!form.confirmPassword) {
    fieldErrors.confirmPassword = "Confirme a nova senha.";
    return false;
  }

  if (form.newPassword !== form.confirmPassword) {
    fieldErrors.confirmPassword = "A confirmação da nova senha não confere.";
    return false;
  }

  fieldErrors.confirmPassword = "";
  return true;
}

async function submit() {
  errorMessage.value = "";
  successMessage.value = "";

  const isTokenValid = validateToken();
  const isNewPasswordValid = validateNewPassword();
  const isConfirmValid = validateConfirmPassword();

  if (!isTokenValid || !isNewPasswordValid || !isConfirmValid) {
    errorMessage.value = "Revise os campos destacados antes de continuar.";
    return;
  }

  isSubmitting.value = true;

  try {
    const response = await apiRequest<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: {
        token: token.value,
        newPassword: form.newPassword,
      },
    });

    successMessage.value = response.message;
    setTimeout(() => {
      router.push("/login");
    }, 1500);
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : "Não foi possível redefinir a senha.";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div class="auth-layout">
    <section class="auth-hero">
      <div class="auth-hero__inner">
        <div class="auth-hero__art" aria-hidden="true" />

        <div class="auth-hero__content">
          <div class="auth-hero__overlay" />
          <img class="auth-hero__logo" src="/logo-amn.png" alt="AMN" />
          <p class="auth-hero__eyebrow">Um mar de benefícios para a Família Naval</p>
          <h1>Sistema de Gestão de Contratos</h1>
          <div class="auth-hero__chips">
            <span>Contratos</span>
            <span>Certames</span>
            <span>Serviços</span>
            <span>Parceiros</span>
            <div class="auth-hero__signature">
              <img src="/admirabilis_contracts_logo.png" alt="AdMirabilis Contracts" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="auth-card-wrap">
      <form class="auth-card" @submit.prevent="submit">
        <div class="auth-card__header">
          <p class="auth-card__eyebrow">Recuperação de acesso</p>
          <h2>Definir nova senha</h2>
          <span>Cadastre uma nova senha para recuperar o acesso à sua conta.</span>
        </div>

        <p v-if="fieldErrors.token" class="feedback feedback--error">{{ fieldErrors.token }}</p>

        <label class="field">
          <span>Nova senha</span>
          <div class="password-input-wrap">
            <input
              v-model="form.newPassword"
              :class="{ 'input-error': Boolean(fieldErrors.newPassword) }"
              :type="showNewPassword ? 'text' : 'password'"
              required
              @blur="validateNewPassword"
            />
            <button
              class="password-toggle"
              type="button"
              @click="showNewPassword = !showNewPassword"
            >
              {{ showNewPassword ? "Ocultar" : "Mostrar" }}
            </button>
          </div>
          <small v-if="fieldErrors.newPassword" class="field-error">{{ fieldErrors.newPassword }}</small>
        </label>

        <label class="field">
          <span>Confirmar nova senha</span>
          <div class="password-input-wrap">
            <input
              v-model="form.confirmPassword"
              :class="{ 'input-error': Boolean(fieldErrors.confirmPassword) }"
              :type="showConfirmPassword ? 'text' : 'password'"
              required
              @blur="validateConfirmPassword"
            />
            <button
              class="password-toggle"
              type="button"
              @click="showConfirmPassword = !showConfirmPassword"
            >
              {{ showConfirmPassword ? "Ocultar" : "Mostrar" }}
            </button>
          </div>
          <small v-if="fieldErrors.confirmPassword" class="field-error">{{ fieldErrors.confirmPassword }}</small>
        </label>

        <div class="rules-box">
          <strong>Regras mínimas</strong>
          <ul>
            <li>8 caracteres ou mais</li>
            <li>1 letra maiúscula</li>
            <li>1 número</li>
            <li>1 caractere especial</li>
          </ul>
        </div>

        <p v-if="errorMessage" class="feedback feedback--error">{{ errorMessage }}</p>
        <p v-if="successMessage" class="feedback feedback--success">{{ successMessage }}</p>

        <div class="users-form__actions">
          <button class="primary-button" type="submit" :disabled="isSubmitting">
            {{ isSubmitting ? "Redefinindo..." : "Redefinir senha" }}
          </button>
          <RouterLink class="ghost-button auth-link-button" to="/login">
            Voltar ao login
          </RouterLink>
        </div>

        <p class="auth-card__footer">
          Use uma senha forte para concluir a recuperação e voltar ao sistema com segurança.
        </p>
        <p class="auth-card__signature">
          © Adriano Medeiros - AdMirabilis Software
        </p>
      </form>
    </section>
  </div>
</template>
