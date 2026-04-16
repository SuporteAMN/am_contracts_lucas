<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  modelValue: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTone?: "primary" | "danger" | "warning";
  cancelTone?: "default" | "danger";
  confirmDisabled?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  confirm: [];
  cancel: [];
}>();

const eyebrowLabel = computed(() =>
  props.confirmTone === "danger" ? "Ação sensível" : "Confirmação",
);

function close() {
  emit("update:modelValue", false);
  emit("cancel");
}

function confirm() {
  emit("confirm");
}
</script>

<template>
  <div v-if="modelValue" class="modal-overlay" @click.self="close">
    <section class="modal-card" role="dialog" aria-modal="true" :aria-label="title">
      <div class="modal-card__header">
        <p
          class="users-section-label"
          :class="{ 'modal-card__eyebrow--danger': confirmTone === 'danger' }"
        >
          {{ eyebrowLabel }}
        </p>
        <button class="modal-card__close" type="button" aria-label="Fechar" @click="close">
          ×
        </button>
      </div>

      <div class="panel-card__header">
        <h4>{{ title }}</h4>
        <span v-if="description">{{ description }}</span>
      </div>

      <div class="modal-card__body">
        <slot />
      </div>

      <div class="users-form__actions modal-card__actions">
        <button
          class="primary-button"
          :class="{
            'primary-button--danger': confirmTone === 'danger',
            'primary-button--warning': confirmTone === 'warning',
          }"
          type="button"
          :disabled="confirmDisabled"
          @click="confirm"
        >
          {{ confirmLabel || "Confirmar" }}
        </button>
        <button
          class="ghost-button"
          :class="{ 'ghost-button--warning': cancelTone === 'danger' }"
          type="button"
          @click="close"
        >
          {{ cancelLabel || "Cancelar" }}
        </button>
      </div>
    </section>
  </div>
</template>
