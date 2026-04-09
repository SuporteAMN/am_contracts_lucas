<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";

import { ApiError } from "../services/api";
import { useAuthStore } from "../stores/auth";

const router = useRouter();
const auth = useAuthStore();

const form = reactive({
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
});

const fieldErrors = reactive({
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
});

const isSubmitting = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const showCurrentPassword = ref(false);
const showNewPassword = ref(false);
const showConfirmPassword = ref(false);

const isMandatoryChange = computed(() => auth.mustUpdatePassword);

function clearFieldErrors() {
  fieldErrors.currentPassword = "";
  fieldErrors.newPassword = "";
  fieldErrors.confirmPassword = "";
}

function validateCurrentPassword() {
  if (!form.currentPassword) {
    fieldErrors.currentPassword = "Informe a senha atual.";
    return false;
  }

  fieldErrors.currentPassword = "";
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
  clearFieldErrors();

  const isCurrentValid = validateCurrentPassword();
  const isNewValid = validateNewPassword();
  const isConfirmValid = validateConfirmPassword();

  if (!isCurrentValid || !isNewValid || !isConfirmValid) {
    errorMessage.value = "Revise os campos destacados antes de continuar.";
    return;
  }

  isSubmitting.value = true;

  try {
    await auth.changePassword({
      currentPassword: form.currentPassword,
      newPassword: form.newPassword,
    });

    successMessage.value = "Senha atualizada com sucesso.";
    await router.push("/");
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : "Não foi possível atualizar a senha.";
  } finally {
    isSubmitting.value = false;
  }
}

async function goBack() {
  await router.push("/");
}
</script>

<template>
  <div class="password-layout">
    <div class="password-card">
      <div class="password-card__brand">
        <img src="/logo-admirabilis.png" alt="AdMirabilis" />
        <span>AdMirabilis Contracts</span>
      </div>
      <p class="password-card__eyebrow">Segurança da conta</p>
      <h1>
        {{
          isMandatoryChange
            ? "Atualize sua senha para continuar"
            : "Atualize sua senha"
        }}
      </h1>
      <p class="password-card__text">
        {{
          isMandatoryChange
            ? "O sistema exige troca no primeiro acesso e periodicamente para manter a sessão protegida."
            : "Use esta área para trocar sua senha voluntariamente e manter a conta protegida."
        }}
      </p>

      <form class="password-form" @submit.prevent="submit">
        <label class="field">
          <span>Senha atual</span>
          <div class="password-input-wrap">
            <input
              v-model="form.currentPassword"
              :class="{ 'input-error': Boolean(fieldErrors.currentPassword) }"
              :type="showCurrentPassword ? 'text' : 'password'"
              required
              @blur="validateCurrentPassword"
            />
            <button
              class="password-toggle"
              type="button"
              @click="showCurrentPassword = !showCurrentPassword"
            >
              {{ showCurrentPassword ? "Ocultar" : "Mostrar" }}
            </button>
          </div>
          <small v-if="fieldErrors.currentPassword" class="field-error">{{ fieldErrors.currentPassword }}</small>
        </label>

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
        <p v-if="successMessage" class="feedback feedback--success">
          {{ successMessage }}
        </p>

        <div class="users-form__actions">
          <button class="primary-button" type="submit" :disabled="isSubmitting">
            {{ isSubmitting ? "Atualizando..." : "Atualizar senha" }}
          </button>
          <button
            v-if="!isMandatoryChange"
            class="ghost-button"
            type="button"
            @click="goBack"
          >
            Voltar
          </button>
        </div>

        <p class="password-card__signature">
          © Adriano Medeiros - AdMirabilis Software
        </p>
      </form>
    </div>
  </div>
</template>
