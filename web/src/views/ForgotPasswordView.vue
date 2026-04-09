<script setup lang="ts">
import { reactive, ref } from "vue";
import { RouterLink } from "vue-router";
import { ApiError, apiRequest } from "../services/api";

const form = reactive({
  email: "",
});

const fieldErrors = reactive({
  email: "",
});

const isSubmitting = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const resetUrl = ref("");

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

async function submit() {
  errorMessage.value = "";
  successMessage.value = "";
  resetUrl.value = "";

  if (!validateEmail()) {
    errorMessage.value = "Revise o e-mail informado antes de continuar.";
    return;
  }

  isSubmitting.value = true;

  try {
    const response = await apiRequest<{ message: string; resetUrl?: string }>(
      "/auth/request-password-reset",
      {
      method: "POST",
      body: {
        email: form.email.trim(),
      },
      },
    );

    successMessage.value = response.message;
    resetUrl.value = response.resetUrl ?? "";
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : "Não foi possível solicitar a recuperação de senha.";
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
          <h2>Esqueci minha senha</h2>
          <span>Informe seu e-mail para receber um link seguro de redefinição de senha.</span>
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

        <p v-if="errorMessage" class="feedback feedback--error">{{ errorMessage }}</p>
        <p v-if="successMessage" class="feedback feedback--success">{{ successMessage }}</p>
        <div v-if="resetUrl" class="feedback feedback--info">
          <!-- TODO: Remove this manual reset link block after homologation environments use SMTP. -->
          <strong>Link de recuperação para homologação:</strong>
          <a :href="resetUrl">{{ resetUrl }}</a>
        </div>

        <div class="users-form__actions">
          <button class="primary-button" type="submit" :disabled="isSubmitting">
            {{ isSubmitting ? "Enviando..." : "Enviar instruções" }}
          </button>
          <RouterLink class="ghost-button auth-link-button" to="/login">
            Voltar ao login
          </RouterLink>
        </div>

        <p class="auth-card__footer">
          Se houver uma conta ativa com esse e-mail, enviaremos as instruções de redefinição.
        </p>
        <p class="auth-card__signature">
          © Adriano Medeiros - AdMirabilis Software
        </p>
      </form>
    </section>
  </div>
</template>
