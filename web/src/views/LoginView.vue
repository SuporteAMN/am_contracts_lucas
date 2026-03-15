<script setup lang="ts">
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { ApiError } from "../services/api";
import { useAuthStore } from "../stores/auth";

const router = useRouter();
const auth = useAuthStore();

const form = reactive({
  email: "",
  password: "",
});

const isSubmitting = ref(false);
const errorMessage = ref("");

async function submit() {
  errorMessage.value = "";
  isSubmitting.value = true;

  try {
    await auth.login(form);
    await router.push(auth.mustUpdatePassword ? "/change-password" : "/");
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : "Nao foi possivel entrar.";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div class="auth-layout">
    <section class="auth-hero">
      <div class="auth-hero__overlay" />
      <img class="auth-hero__logo" src="/logo-amn.png" alt="AMN" />
      <p class="auth-hero__eyebrow">Abrigo do Marinheiro</p>
      <div class="auth-hero__signature">
        <img src="/logo-admirabilis.png" alt="AdMirabilis" />
        <span>AdMirabilis Contracts</span>
      </div>
      <h1>Contratos, certames e documentos em um painel mais claro e mais fluido.</h1>
      <p class="auth-hero__text">
        O novo frontend preserva a identidade institucional da AMN, mas com uma
        experiencia mais leve, agradavel e orientada a operacao diaria.
      </p>
      <div class="auth-hero__chips">
        <span>JWT + refresh token</span>
        <span>Politica de senhas</span>
        <span>Governanca contratual</span>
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
          <input v-model="form.email" type="email" placeholder="voce@amn.org.br" required />
        </label>

        <label class="field">
          <span>Senha</span>
          <input
            v-model="form.password"
            type="password"
            placeholder="Sua senha atual"
            required
          />
        </label>

        <p v-if="errorMessage" class="feedback feedback--error">
          {{ errorMessage }}
        </p>

        <button class="primary-button" type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? "Entrando..." : "Entrar no AdMirabilis Contracts" }}
        </button>

        <p class="auth-card__footer">
          Se sua senha estiver temporaria ou expirada, o sistema solicitara a
          troca no primeiro acesso.
        </p>
        <p class="auth-card__signature">
          © Adriano Medeiros - AdMirabilis Software
        </p>
      </form>
    </section>
  </div>
</template>
