<template>
  <section class="mx-auto w-full max-w-6xl space-y-6">
    <header class="flex min-w-0 items-start gap-3">
      <span class="mt-1 rounded-2xl bg-primary/10 p-3 text-primary" aria-hidden="true">
        <MapPinned class="h-6 w-6" />
      </span>
      <div class="min-w-0">
        <h1 class="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          {{ $t('markets.title') }}
        </h1>
        <p class="mt-2 max-w-2xl text-sm text-muted-foreground">
          {{ $t('markets.subtitle') }}
        </p>
      </div>
    </header>

    <MarketsDemandWidget />

    <div class="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7 space-y-4">
      <label class="form-label" for="market-search">
        {{ $t('markets.search') }}
        <input
          id="market-search"
          v-model="search"
          class="form-input"
          type="search"
          :placeholder="$t('markets.searchPlaceholder')"
          @input="onSearch"
        />
      </label>

      <p
        v-if="message"
        class="rounded-lg px-3 py-2 text-sm bg-destructive/10 text-destructive"
        role="status"
      >
        {{ message }}
      </p>

      <div v-if="loading" class="py-8 text-center text-sm text-muted-foreground">
        {{ $t('markets.loading') }}
      </div>

      <ul v-else class="divide-y divide-border rounded-xl border border-border">
        <li
          v-for="city in cities"
          :key="city.id"
          class="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="min-w-0">
            <p class="font-medium">{{ cityLabel(city) }}</p>
            <p class="text-xs text-muted-foreground">
              {{
                city.isServiceable
                  ? $t('markets.available')
                  : $t('markets.unavailable')
              }}
              · ID {{ city.id }}
            </p>
          </div>
          <span
            class="rounded-full px-2.5 py-1 text-xs font-medium"
            :class="
              city.isServiceable
                ? 'bg-green-600/10 text-green-700 dark:text-green-400'
                : 'bg-muted text-muted-foreground'
            "
          >
            {{
              city.isServiceable
                ? $t('markets.available')
                : $t('markets.unavailable')
            }}
          </span>
        </li>
        <li v-if="cities.length === 0" class="p-6 text-center text-sm text-muted-foreground">
          {{ $t('markets.empty') }}
        </li>
      </ul>
    </div>

    <div class="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7 space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-lg font-semibold">{{ $t('markets.waitlistTitle') }}</h2>
        <button
          type="button"
          class="rounded-lg border border-border px-3 py-1.5 text-sm"
          :disabled="loadingWaitlist"
          @click="loadWaitlist"
        >
          {{ $t('markets.refreshWaitlist') }}
        </button>
      </div>
      <p class="text-sm text-muted-foreground">{{ $t('markets.waitlistHint') }}</p>

      <div v-if="loadingWaitlist" class="py-6 text-center text-sm text-muted-foreground">
        {{ $t('markets.loading') }}
      </div>
      <ul v-else class="divide-y divide-border rounded-xl border border-border">
        <li
          v-for="entry in waitlist"
          :key="entry.id"
          class="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p class="font-medium">{{ entry.cityNameEn }} · {{ entry.cityNameAr }}</p>
            <p class="text-xs text-muted-foreground">
              {{ entry.phone || $t('markets.anonymous') }}
              · {{ formatDate(entry.createdAt) }}
            </p>
          </div>
        </li>
        <li v-if="waitlist.length === 0" class="p-6 text-center text-sm text-muted-foreground">
          {{ $t('markets.waitlistEmpty') }}
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { MapPinned } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { apiClient, type DisplayCityDTO, type DisplayWaitlistEntryDTO } from '@/integration';
import MarketsDemandWidget from './MarketsDemandWidget.vue';

const { t, locale } = useI18n();

const cities = ref<DisplayCityDTO[]>([]);
const waitlist = ref<DisplayWaitlistEntryDTO[]>([]);
const search = ref('');
const loading = ref(false);
const loadingWaitlist = ref(false);
const message = ref('');
let searchTimer: ReturnType<typeof setTimeout> | undefined;

function cityLabel(city: DisplayCityDTO) {
  return locale.value === 'ar'
    ? `${city.arabicName} / ${city.englishName}`
    : `${city.englishName} / ${city.arabicName}`;
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

async function loadCities() {
  loading.value = true;
  message.value = '';
  try {
    const term = search.value.trim();
    // Empty search → currently served markets (cities with tailor + courier).
    // Typed search → any city so ops can check coverage status.
    const { data } = await apiClient.locationsControllerGetCities(
      term ? { search: term } : { servedOnly: true }
    );
    cities.value = data;
  } catch (error) {
    console.error(error);
    message.value = t('markets.loadError');
  } finally {
    loading.value = false;
  }
}

async function loadWaitlist() {
  loadingWaitlist.value = true;
  try {
    const { data } = await apiClient.locationsControllerGetWaitlist();
    waitlist.value = data;
  } catch (error) {
    console.error(error);
    message.value = t('markets.loadError');
  } finally {
    loadingWaitlist.value = false;
  }
}

function onSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => void loadCities(), 300);
}

onMounted(async () => {
  await Promise.all([loadCities(), loadWaitlist()]);
});
</script>
