<template>
  <div class="lang-switcher" role="group" :aria-label="$t('profileSettings.preferences.language')">
    <button
      v-for="locale in languageStore.availableLocales"
      :key="locale.key"
      type="button"
      class="lang-chip"
      :class="{ active: languageStore.currentLocale.key === locale.key }"
      :aria-pressed="languageStore.currentLocale.key === locale.key"
      @click="languageStore.changeLocale(locale)"
    >
      {{ locale.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { useLanguageStore } from "@/stores";

const languageStore = useLanguageStore();
</script>

<style scoped>
.lang-switcher {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
}

.lang-chip {
  min-width: 42px;
  padding: 6px 10px;
  border: 1px solid rgba(80, 26, 46, 0.18);
  border-radius: 999px;
  background: rgba(255, 253, 251, 0.75);
  color: var(--ion-step-400);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.lang-chip.active {
  border-color: var(--ion-color-primary);
  background: var(--ion-color-primary);
  color: #fff;
}

.lang-chip:active:not(.active) {
  border-color: var(--ion-color-secondary);
  color: var(--ion-color-primary);
}
</style>
