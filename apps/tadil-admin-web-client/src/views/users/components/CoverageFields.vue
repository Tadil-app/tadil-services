<template>
  <div class="space-y-4 rounded-lg border p-4">
    <div>
      <h2 class="text-base font-semibold">
        {{ $t("users.coverage.title") }}
      </h2>
      <p class="text-sm text-muted-foreground">
        {{ $t("users.coverage.hint") }}
      </p>
    </div>

    <div v-if="addressArea || modelValue.length > 0" class="flex flex-wrap gap-2">
      <span
        v-if="addressArea"
        class="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs"
        :title="$t('users.coverage.fromAddress')"
      >
        <MapPin class="h-3 w-3" :aria-label="$t('users.coverage.fromAddress')" />
        {{ coverageLabel(addressArea) }}
      </span>
      <span
        v-for="(item, index) in modelValue"
        :key="coverageKey(item, index)"
        class="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2.5 py-1 text-xs"
      >
        {{ coverageLabel(item) }}
        <button
          type="button"
          class="text-muted-foreground hover:text-foreground"
          :aria-label="$t('users.coverage.remove')"
          @click="removeAt(index)"
        >
          ×
        </button>
      </span>
    </div>
    <p
      v-else
      class="text-sm text-muted-foreground"
    >
      {{ $t("users.coverage.empty") }}
    </p>

    <div class="space-y-1.5">
      <InputLabel for="coverage-city">
        {{ $t("users.coverage.addCity") }}
      </InputLabel>
      <div class="relative">
        <input
          id="coverage-city"
          :value="citySearch"
          :placeholder="$t('users.address.searchCity')"
          class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-0 placeholder:text-muted-foreground"
          @focus="openCityResults"
          @input="onCityInput"
          @blur="closeCityResultsSoon"
        />
        <div
          v-if="isCityResultsOpen"
          class="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-background shadow-lg"
        >
          <LocationsLoader v-if="loadingCities" />
          <template v-else>
            <button
              v-for="city in cityOptions"
              :key="city.id"
              type="button"
              class="block w-full px-3 py-2 text-start text-sm hover:bg-muted"
              @click="selectCity(city)"
            >
              {{ localizedName(city) }}
            </button>
            <div
              v-if="cityOptions.length === 0"
              class="px-3 py-2 text-sm text-muted-foreground"
            >
              {{ $t("users.address.noCitiesFound") }}
            </div>
          </template>
        </div>
      </div>
    </div>

    <div v-if="draftCity" class="space-y-3 rounded-md border p-3">
      <p class="text-sm font-medium">{{ localizedName(draftCity) }}</p>
      <label class="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          :checked="draftWholeCity"
          @change="toggleWholeCity"
        />
        {{ $t("users.coverage.wholeCity") }}
      </label>
      <div v-if="!draftWholeCity" class="max-h-40 space-y-1 overflow-auto">
        <LocationsLoader v-if="loadingDistricts" />
        <p
          v-else-if="draftDistricts.length === 0"
          class="text-sm text-muted-foreground"
        >
          {{ $t("users.coverage.noDistrictsWholeCity") }}
        </p>
        <label
          v-for="district in draftDistricts"
          :key="district.id"
          class="flex items-center gap-2 text-sm"
        >
          <input
            type="checkbox"
            :checked="draftDistrictIds.has(district.id)"
            @change="toggleDistrict(district)"
          />
          {{ localizedName(district) }}
        </label>
      </div>
      <div class="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" @click="cancelDraft">
          {{ $t("common.buttons.cancel") }}
        </Button>
        <Button type="button" size="sm" :disabled="!canAddDraft" @click="commitDraft">
          {{ $t("users.coverage.add") }}
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { InputLabel } from "@/components";
import Button from "@/components/ui/Button.vue";
import { useLocationsComposable } from "@/composables/useLocations.composable";
import { useLocalizedCityComposable } from "@/composables";
import type { DisplayCityDTO, DisplayDistrictDTO } from "@/integration";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { MapPin } from "lucide-vue-next";
import LocationsLoader from "./LocationsLoader.vue";
import type { CoverageFormValue } from "./coverage.types";

const props = defineProps<{
  modelValue: CoverageFormValue[];
  /** Area of the address, always covered: shown but not removable here. */
  addressArea?: CoverageFormValue | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: CoverageFormValue[]): void;
}>();

const { locale, t } = useI18n();
const locations = useLocationsComposable();
const { cityLabel, districtLabel } = useLocalizedCityComposable();

const citySearch = ref("");
const isCityResultsOpen = ref(false);
const draftCity = ref<DisplayCityDTO | null>(null);
const draftWholeCity = ref(false);
const draftDistrictIds = ref(new Set<string>());

const cityOptions = computed(() => locations.cities.value);
const loadingCities = computed(() => locations.loadingCities.value);
const loadingDistricts = computed(() => locations.loadingDistricts.value);
const draftDistricts = computed<DisplayDistrictDTO[]>(() =>
  draftCity.value
    ? locations.districtsByCity.value[draftCity.value.id] ?? []
    : [],
);
const canAddDraft = computed(
  () =>
    !!draftCity.value &&
    (draftWholeCity.value ||
      draftDistrictIds.value.size > 0 ||
      (!loadingDistricts.value && draftDistricts.value.length === 0)),
);

function localizedName(item: DisplayCityDTO | DisplayDistrictDTO) {
  const byLocale: Record<string, string | undefined> = {
    ar: item.arabicName,
    en: item.englishName,
    bn: item.bengaliName,
    hi: item.hindiName,
    ur: item.urduName,
  };
  return byLocale[locale.value] || item.englishName || item.arabicName;
}

function coverageLabel(item: CoverageFormValue) {
  const city = cityLabel(item);
  if (!item.districtId && !item.districtNameEn) {
    return `${city} · ${t("users.coverage.wholeCity")}`;
  }
  const district = districtLabel(item);
  return district ? `${city} · ${district}` : city;
}

function coverageKey(item: CoverageFormValue, index: number) {
  return `${item.cityId ?? item.cityNameEn}-${item.districtId ?? "all"}-${index}`;
}

function removeAt(index: number) {
  emit(
    "update:modelValue",
    props.modelValue.filter((_, i) => i !== index),
  );
}

async function openCityResults() {
  isCityResultsOpen.value = true;
  await locations.searchCities(citySearch.value);
}

function onCityInput(event: Event) {
  citySearch.value = (event.target as HTMLInputElement).value;
  isCityResultsOpen.value = true;
  void locations.searchCities(citySearch.value);
}

function closeCityResultsSoon() {
  setTimeout(() => {
    isCityResultsOpen.value = false;
  }, 150);
}

async function selectCity(city: DisplayCityDTO) {
  isCityResultsOpen.value = false;
  citySearch.value = localizedName(city);
  draftCity.value = city;
  draftWholeCity.value = false;
  draftDistrictIds.value = new Set();
  const districts = await locations.fetchDistricts(city.id);
  // Another city may have been picked (or the draft cancelled) meanwhile.
  if (draftCity.value?.id !== city.id) return;
  if (!districts || districts.length === 0) {
    draftWholeCity.value = true;
  }
}

function toggleWholeCity(event: Event) {
  draftWholeCity.value = (event.target as HTMLInputElement).checked;
  if (draftWholeCity.value) draftDistrictIds.value = new Set();
}

function toggleDistrict(district: DisplayDistrictDTO) {
  const next = new Set(draftDistrictIds.value);
  if (next.has(district.id)) next.delete(district.id);
  else next.add(district.id);
  draftDistrictIds.value = next;
}

function cancelDraft() {
  draftCity.value = null;
  draftWholeCity.value = false;
  draftDistrictIds.value = new Set();
  citySearch.value = "";
}

function cityFields(city: DisplayCityDTO) {
  return {
    cityId: city.id,
    cityNameAr: city.arabicName,
    cityNameEn: city.englishName,
    cityNameBn: city.bengaliName,
    cityNameHi: city.hindiName,
    cityNameUr: city.urduName,
  };
}

function commitDraft() {
  const city = draftCity.value;
  if (!city) return;

  const withoutCity = props.modelValue.filter((item) =>
    item.cityId != null ? item.cityId !== city.id : item.cityNameEn !== city.englishName,
  );

  const next: CoverageFormValue[] = [...withoutCity];
  if (draftWholeCity.value || draftDistricts.value.length === 0) {
    next.push({
      ...cityFields(city),
      districtId: null,
    });
  } else {
    for (const district of draftDistricts.value) {
      if (!draftDistrictIds.value.has(district.id)) continue;
      next.push({
        ...cityFields(city),
        districtId: district.id,
        districtNameAr: district.arabicName,
        districtNameEn: district.englishName,
        districtNameBn: district.bengaliName,
        districtNameHi: district.hindiName,
        districtNameUr: district.urduName,
      });
    }
  }

  emit("update:modelValue", next);
  cancelDraft();
}
</script>
