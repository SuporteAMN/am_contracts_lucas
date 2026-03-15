<script setup lang="ts">
import { reactive, ref } from "vue";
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

const isSubmitting = ref(false);
const errorMessage = ref("");
const successMessage = ref("");

async function submit() {
  errorMessage.value = "";
  successMessage.value = "";

  if (form.newPassword !== form.confirmPassword) {
    errorMessage.value = "A confirmação da nova senha não confere.";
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
</script>

<template>
  <div class="password-layout">
    <div class="password-card">
      <div class="password-card__brand">
        <img src="/logo-admirabilis.png" alt="AdMirabilis" />
        <span>AdMirabilis Contracts</span>
      </div>
      <p class="password-card__eyebrow">Segurança da conta</p>
      <h1>Atualize sua senha para continuar</h1>
      <p class="password-card__text">
        O sistema exige troca no primeiro acesso e periodicamente para manter a
        sessão protegida.
      </p>

      <form class="password-form" @submit.prevent="submit">
        <label class="field">
          <span>Senha atual</span>
          <input v-model="form.currentPassword" type="password" required />
        </label>

        <label class="field">
          <span>Nova senha</span>
          <input v-model="form.newPassword" type="password" required />
        </label>

        <label class="field">
          <span>Confirmar nova senha</span>
          <input v-model="form.confirmPassword" type="password" required />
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

        <button class="primary-button" type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? "Atualizando..." : "Atualizar senha" }}
        </button>

        <p class="password-card__signature">
          © Adriano Medeiros - AdMirabilis Software
        </p>
      </form>
    </div>
  </div>
</template>
