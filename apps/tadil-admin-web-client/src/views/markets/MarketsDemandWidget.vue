<template>
  <div class="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7 space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h2 class="text-lg font-semibold">{{ $t('markets.demandTitle') }}</h2>
        <p class="mt-1 text-sm text-muted-foreground">{{ $t('markets.demandHint') }}</p>
      </div>
      <button
        type="button"
        class="rounded-lg border border-border px-3 py-1.5 text-sm"
        :disabled="loading"
        @click="load"
      >
        {{ $t('markets.refreshDistribution') }}
      </button>
    </div>

    <p
      v-if="error"
      class="rounded-lg px-3 py-2 text-sm bg-destructive/10 text-destructive"
      role="status"
    >
      {{ error }}
    </p>

    <div v-if="loading && !data" class="py-8 text-center text-sm text-muted-foreground">
      {{ $t('markets.loading') }}
    </div>

    <template v-else-if="data">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-2">
          <button
            v-for="tab in scopeTabs"
            :key="tab.id"
            type="button"
            class="rounded-full px-3 py-1.5 text-sm"
            :class="
              scope === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-background'
            "
            @click="scope = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="tab in chartTabs"
            :key="tab.id"
            type="button"
            class="rounded-full px-3 py-1.5 text-sm"
            :class="
              chart === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-background'
            "
            @click="chart = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <p v-if="items.length === 0" class="py-8 text-center text-sm text-muted-foreground">
        {{
          scope === 'cities'
            ? $t('markets.noUnservedCityDemand')
            : $t('markets.noUnservedDistrictDemand')
        }}
      </p>

      <div v-else-if="chart === 'histogram'" class="space-y-2">
        <button
          v-for="item in items"
          :key="item.key"
          type="button"
          class="flex w-full flex-col gap-1 rounded-xl border border-border p-3 text-start hover:bg-muted/40"
          @click="openDetails(item)"
        >
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate font-medium">{{ item.label }}</p>
              <p v-if="item.subtitle" class="truncate text-xs text-muted-foreground">
                {{ item.subtitle }}
              </p>
            </div>
            <p class="shrink-0 text-sm font-semibold">
              {{ $t('markets.requestCount', { count: item.requestCount }) }}
            </p>
          </div>
          <div class="h-2.5 overflow-hidden rounded-full bg-muted">
            <div
              class="h-full rounded-full"
              :style="{ width: barWidth(item.requestCount), background: item.color }"
            />
          </div>
        </button>
      </div>

      <div v-else class="grid gap-6 lg:grid-cols-[minmax(0,280px)_1fr] lg:items-center">
        <svg viewBox="0 0 220 220" class="mx-auto h-64 w-64" role="img">
          <g transform="translate(110,110)">
            <path
              v-for="slice in slices"
              :key="slice.key"
              :d="slice.path"
              :fill="slice.color"
              class="cursor-pointer stroke-card stroke-2 hover:opacity-90"
              @click="openDetails(slice.item)"
            >
              <title>{{ slice.item.label }} · {{ slice.item.requestCount }}</title>
            </path>
            <circle r="52" class="fill-card" />
            <text
              text-anchor="middle"
              dominant-baseline="middle"
              class="fill-foreground text-[18px] font-semibold"
            >
              {{ totalRequests }}
            </text>
          </g>
        </svg>
        <ul class="space-y-2">
          <li v-for="item in items" :key="item.key">
            <button
              type="button"
              class="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-start hover:bg-muted/40"
              @click="openDetails(item)"
            >
              <span class="flex min-w-0 items-center gap-2">
                <span
                  class="h-3 w-3 shrink-0 rounded-full"
                  :style="{ background: item.color }"
                />
                <span class="truncate">{{ item.label }}</span>
              </span>
              <span class="shrink-0 text-sm text-muted-foreground">
                {{ item.requestCount }} · {{ percent(item.requestCount) }}
              </span>
            </button>
          </li>
        </ul>
      </div>
    </template>

    <Modal v-model="detailsOpen" class="w-full max-w-2xl">
      <div v-if="selected" class="space-y-4 pe-6">
        <div>
          <h3 class="text-lg font-semibold">{{ selected.label }}</h3>
          <p v-if="selected.subtitle" class="text-sm text-muted-foreground">
            {{ selected.subtitle }}
          </p>
          <p class="mt-1 text-sm text-muted-foreground">
            {{ $t('markets.requestCount', { count: selected.requestCount }) }}
          </p>
        </div>
        <ul class="divide-y divide-border rounded-xl border border-border">
          <li
            v-for="request in selected.requests"
            :key="`${request.kind}-${request.id}`"
            class="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p class="font-medium">
                {{
                  request.kind === 'order'
                    ? request.reference
                    : $t('markets.waitlistRequest')
                }}
              </p>
              <p class="text-xs text-muted-foreground">
                {{ request.customerName || request.phone || $t('markets.anonymous') }}
                <span v-if="request.customerName && request.phone">
                  · {{ request.phone }}
                </span>
                · {{ formatDate(request.createdAt) }}
              </p>
            </div>
            <div class="text-sm text-muted-foreground">
              <span v-if="request.kind === 'order'">
                {{ statusLabel(request.status) }}
                <span v-if="request.totalPrice != null">
                  · {{ request.totalPrice }} SAR
                </span>
              </span>
              <span v-else>{{ $t('markets.waitlistTitle') }}</span>
            </div>
          </li>
        </ul>
      </div>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Modal } from '@/components';
import {
  apiClient,
  type UnservedDemandDTO,
  type UnservedDemandRequestDTO,
  type UnservedDistrictDemandDTO,
} from '@/integration';

type PlaceNames = {
  arabicName: string;
  englishName: string;
  bengaliName: string;
  hindiName: string;
  urduName: string;
};

type ChartItem = {
  key: string;
  label: string;
  subtitle?: string;
  requestCount: number;
  requests: UnservedDemandRequestDTO[];
  color: string;
};

const COLORS = [
  '#2563eb',
  '#0f766e',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#65a30d',
  '#db2777',
  '#4f46e5',
  '#ea580c',
];

const { t, locale } = useI18n();

const data = ref<UnservedDemandDTO | null>(null);
const loading = ref(false);
const error = ref('');
const scope = ref<'cities' | 'districts'>('cities');
const chart = ref<'histogram' | 'pie'>('histogram');
const detailsOpen = ref(false);
const selected = ref<ChartItem | null>(null);

const scopeTabs = computed(() => [
  { id: 'cities' as const, label: t('markets.viewCities') },
  { id: 'districts' as const, label: t('markets.viewDistricts') },
]);

const chartTabs = computed(() => [
  { id: 'histogram' as const, label: t('markets.chartHistogram') },
  { id: 'pie' as const, label: t('markets.chartPie') },
]);

const items = computed<ChartItem[]>(() => {
  if (!data.value) return [];
  if (scope.value === 'cities') {
    return data.value.cities.map((city, index) => ({
      key: `city-${city.id}`,
      label: placeLabel(city),
      requestCount: city.requestCount,
      requests: city.requests,
      color: COLORS[index % COLORS.length] ?? '#2563eb',
    }));
  }
  return data.value.districts.map((district, index) => ({
    key: `district-${district.id}`,
    label: placeLabel(district),
    subtitle: cityLabel(district),
    requestCount: district.requestCount,
    requests: district.requests,
    color: COLORS[index % COLORS.length] ?? '#2563eb',
  }));
});

const totalRequests = computed(() =>
  items.value.reduce((sum, item) => sum + item.requestCount, 0)
);

const maxRequests = computed(() =>
  Math.max(1, ...items.value.map((item) => item.requestCount))
);

const slices = computed(() => {
  const total = totalRequests.value || 1;
  let angle = -Math.PI / 2;
  return items.value.map((item) => {
    const sweep = (item.requestCount / total) * Math.PI * 2;
    const start = angle;
    const end = angle + sweep;
    angle = end;
    return {
      key: item.key,
      item,
      color: item.color,
      path: arcPath(start, end, items.value.length === 1),
    };
  });
});

function placeLabel(place: PlaceNames) {
  const byLocale: Record<string, string> = {
    ar: place.arabicName,
    en: place.englishName,
    bn: place.bengaliName,
    hi: place.hindiName,
    ur: place.urduName,
  };
  return byLocale[locale.value] || place.englishName || place.arabicName;
}

function cityLabel(district: UnservedDistrictDemandDTO) {
  return placeLabel({
    arabicName: district.cityArabicName,
    englishName: district.cityEnglishName,
    bengaliName: district.cityBengaliName,
    hindiName: district.cityHindiName,
    urduName: district.cityUrduName,
  });
}

function barWidth(count: number) {
  return `${Math.max(8, Math.round((count / maxRequests.value) * 100))}%`;
}

function percent(count: number) {
  if (!totalRequests.value) return '0%';
  return `${Math.round((count / totalRequests.value) * 100)}%`;
}

function polar(angle: number, radius: number) {
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

function arcPath(start: number, end: number, full: boolean) {
  const radius = 96;
  if (full) {
    return `M 0 ${-radius} A ${radius} ${radius} 0 1 1 0 ${radius} A ${radius} ${radius} 0 1 1 0 ${-radius}`;
  }
  const [x1, y1] = polar(start, radius);
  const [x2, y2] = polar(end, radius);
  const large = end - start > Math.PI ? 1 : 0;
  return `M 0 0 L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`;
}

function statusLabel(status?: string) {
  if (!status) return '';
  const key = `orderStatus.${status}`;
  const label = t(key);
  return label === key ? status : label;
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function openDetails(item: ChartItem) {
  selected.value = item;
  detailsOpen.value = true;
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const { data: payload } = await apiClient.locationsControllerGetUnservedDemand();
    data.value = payload;
  } catch (err) {
    console.error(err);
    error.value = t('markets.demandLoadError');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>
