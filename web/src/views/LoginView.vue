<script setup lang="ts">
import { reactive, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";

import { ApiError } from "../services/api";
import { useAuthStore } from "../stores/auth";

const router = useRouter();
const auth = useAuthStore();

const form = reactive({
  email: "",
  password: "",
});

const fieldErrors = reactive({
  email: "",
  password: "",
});

const isSubmitting = ref(false);
const errorMessage = ref("");
const showPassword = ref(false);

function clearFieldErrors() {
  fieldErrors.email = "";
  fieldErrors.password = "";
}

function validateEmail() {
  const trimmedEmail = form.email.trim();

  if (!trimmedEmail) {
    fieldErrors.email = "Informe o e-mail.";
    return false;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    fieldErrors.email = "Informe um e-mail válido.";
    return false;
  }

  fieldErrors.email = "";
  return true;
}

function validatePassword() {
  if (!form.password) {
    fieldErrors.password = "Informe a senha.";
    return false;
  }

  fieldErrors.password = "";
  return true;
}

async function submit() {
  errorMessage.value = "";
  clearFieldErrors();

  const isEmailValid = validateEmail();
  const isPasswordValid = validatePassword();

  if (!isEmailValid || !isPasswordValid) {
    errorMessage.value = "Revise os campos destacados antes de entrar.";
    return;
  }

  isSubmitting.value = true;

  try {
    await auth.login(form);
    await router.push(auth.mustUpdatePassword ? "/change-password" : "/");
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : "Não foi possível entrar.";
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
          <p class="auth-card__eyebrow">Acesso ao sistema</p>
          <h2>Entrar</h2>
          <span>Use suas credenciais corporativas para acessar o painel.</span>
        </div>

        <label class="field">
          <span>E-mail</span>
          <input
            v-model="form.email"
            :class="{ 'input-error': Boolean(fieldErrors.email) }"
            type="email"
            placeholder="voce@abrigo.org.br"
            required
            @blur="validateEmail"
          />
          <small v-if="fieldErrors.email" class="field-error">{{ fieldErrors.email }}</small>
        </label>

        <label class="field">
          <span>Senha</span>
          <div class="password-input-wrap">
            <input
              v-model="form.password"
              :class="{ 'input-error': Boolean(fieldErrors.password) }"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Sua senha atual"
              required
              @blur="validatePassword"
            />
            <button
              class="password-toggle"
              type="button"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? "Ocultar" : "Mostrar" }}
            </button>
          </div>
          <small v-if="fieldErrors.password" class="field-error">{{ fieldErrors.password }}</small>
        </label>

        <p v-if="errorMessage" class="feedback feedback--error">
          {{ errorMessage }}
        </p>

        <button class="primary-button" type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? "Entrando..." : "Entrar no AdMirabilis Contracts" }}
        </button>

        <RouterLink class="auth-link-button" to="/forgot-password">
          Esqueci minha senha
        </RouterLink>

        <p class="auth-card__footer">
          Se sua senha estiver temporária ou expirada, o sistema solicitará a
          troca no primeiro acesso.
        </p>
        <p class="auth-card__signature">
          © Adriano Medeiros - AdMirabilis Software
        </p>
      </form>
    </section>
  </div>
</template>
