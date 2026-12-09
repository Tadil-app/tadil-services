<template>
  <IonPage>
    <IonContent class="gate-content ion-padding" :fullscreen="true">
      <div class="gate-page">
        <IonCard color="light" class="gate-card">
          <div class="gate-card-body">
            <div class="gate-lang">
              <LanguageSwitcher />
            </div>

            <div class="gate-brand">
              <img src="/Tadil_logo.svg" alt="Tadil-تعديل" />
            </div>

            <div class="gate-welcome">
              <p class="gate-eyebrow">{{ $t("coverage.gate.welcomeEyebrow") }}</p>
              <h1>{{ $t("coverage.gate.welcomeTitle") }}</h1>
              <p class="gate-lead">{{ $t("coverage.gate.welcomeBody") }}</p>
            </div>

            <div class="gate-actions">
              <IonButton
                expand="block"
                fill="outline"
                color="primary"
                class="locate-btn"
                :disabled="locating"
                @click="useMyLocation"
              >
                <IonSpinner v-if="locating" name="crescent" />
                <template v-else>
                  <IonIcon slot="start" :icon="locateOutline" />
                  {{ $t("coverage.gate.useLocation") }}
                </template>
              </IonButton>
              <p v-if="locateError" class="error">{{ locateError }}</p>
            </div>

            <div class="gate-divider">
              <span>{{ $t("coverage.gate.orChooseCity") }}</span>
            </div>

            <IonSearchbar
              v-model="citySearch"
              class="gate-search"
              :placeholder="$t('coverage.gate.searchCity')"
              :debounce="300"
              @ion-input="onCitySearch"
            />

            <div v-if="locationsStore.loadingCities" class="picker-state">
              <IonSpinner name="crescent" color="primary" />
            </div>
            <div v-else class="city-list">
              <div
                v-for="city in locationsStore.cities"
                :key="city.id"
                class="city-block"
                :class="{ expanded: expandedCityId === city.id }"
              >
                <button
                  type="button"
                  class="city-row"
                  :aria-expanded="expandedCityId === city.id"
                  @click="toggleCity(city)"
                >
                  <span class="city-main">
                    <span class="city-name">{{ localizedCity(city) }}</span>
                    <span
                      class="city-badge"
                      :class="city.isServiceable ? 'is-available' : 'is-soon'"
                    >
                      {{
                        city.isServiceable
                          ? $t("coverage.gate.available")
                          : $t("coverage.gate.comingSoon")
                      }}
                    </span>
                  </span>
                  <IonIcon
                    class="city-chevron"
                    :icon="
                      expandedCityId === city.id
                        ? chevronUpOutline
                        : chevronDownOutline
                    "
                  />
                </button>

                <div v-if="expandedCityId === city.id" class="district-panel">
                  <p class="district-hint">{{ $t("coverage.gate.chooseDistrict") }}</p>

                  <div v-if="loadingDistrictsFor === city.id" class="picker-state compact">
                    <IonSpinner name="crescent" color="primary" />
                  </div>

                  <template v-else>
                    <button
                      v-for="district in districtsFor(city.id)"
                      :key="district.id"
                      type="button"
                      class="district-row"
                      @click="pickDistrict(city, district)"
                    >
                      <span class="district-name">{{ localizedDistrict(district) }}</span>
                      <IonIcon :icon="chevronForwardOutline" class="district-go" />
                    </button>

                    <button
                      v-if="districtsFor(city.id).length === 0"
                      type="button"
                      class="district-row whole-city"
                      @click="pickWholeCity(city)"
                    >
                      <span class="district-name">
                        {{ $t("coverage.gate.wholeCity") }}
                      </span>
                      <IonIcon :icon="chevronForwardOutline" class="district-go" />
                    </button>
                  </template>
                </div>
              </div>

              <p v-if="locationsStore.cities.length === 0" class="picker-state">
                {{ $t("coverage.gate.noCitiesFound") }}
              </p>
            </div>

            <button type="button" class="gate-skip" @click="skipGate">
              {{ $t("coverage.gate.skip") }}
            </button>
          </div>
        </IonCard>
      </div>
    </IonContent>
  </IonPage>
</template>

<script setup lang="ts">
import {
  IonButton,
  IonCard,
  IonContent,
  IonIcon,
  IonPage,
  IonSearchbar,
  IonSpinner,
} from "@ionic/vue";
import { Geolocation } from "@capacitor/geolocation";
import {
  chevronDownOutline,
  chevronForwardOutline,
  chevronUpOutline,
  locateOutline,
} from "ionicons/icons";
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import LanguageSwitcher from "@/components/ui/LanguageSwitcher.vue";
import { apiClient } from "@/integration/api";
import type { DisplayCityDTO, DisplayDistrictDTO } from "@/integration/dtos";
import { useCoverageStore, useLanguageStore, useLocationsStore } from "@/stores";

const { t } = useI18n();
const router = useRouter();
const coverageStore = useCoverageStore();
const locationsStore = useLocationsStore();
const languageStore = useLanguageStore();

const citySearch = ref("");
const locating = ref(false);
const locateError = ref("");
const expandedCityId = ref<number | null>(null);
const loadingDistrictsFor = ref<number | null>(null);

function localizedCity(city: DisplayCityDTO) {
  const locale = languageStore.currentLocale.key;
  if (locale === "ar") return city.arabicName;
  if (locale === "bn") return city.bengaliName;
  if (locale === "hi") return city.hindiName;
  if (locale === "ur") return city.urduName;
  return city.englishName;
}

function localizedDistrict(district: DisplayDistrictDTO) {
  const locale = languageStore.currentLocale.key;
  if (locale === "ar") return district.arabicName;
  if (locale === "bn") return district.bengaliName;
  if (locale === "hi") return district.hindiName;
  if (locale === "ur") return district.urduName;
  return district.englishName;
}

function districtsFor(cityId: number) {
  return locationsStore.districtsByCity[cityId] ?? [];
}

/** Gate: only cities with ≥1 tailor and ≥1 courier. */
async function loadCities(term: string) {
  await locationsStore.searchCities(term, { servedOnly: true });
}

async function onCitySearch() {
  expandedCityId.value = null;
  await loadCities(citySearch.value);
}

/** Only districts covered by ≥1 tailor and ≥1 courier. */
async function expandCity(city: DisplayCityDTO) {
  expandedCityId.value = city.id;
  loadingDistrictsFor.value = city.id;
  try {
    await locationsStore.fetchDistricts(city.id, { servedOnly: true });
  } finally {
    loadingDistrictsFor.value = null;
  }
}

async function toggleCity(city: DisplayCityDTO) {
  if (expandedCityId.value === city.id) {
    expandedCityId.value = null;
    return;
  }
  await expandCity(city);
}

async function confirmSelection(
  city: DisplayCityDTO,
  district: DisplayDistrictDTO | null
) {
  await coverageStore.selectLocation(city, district);
  if (city.isServiceable) {
    await router.replace({ name: "customer-new-order-category-selection" });
  } else {
    await router.replace({ name: "city-waitlist" });
  }
}

async function pickDistrict(city: DisplayCityDTO, district: DisplayDistrictDTO) {
  await confirmSelection(city, district);
}

async function pickWholeCity(city: DisplayCityDTO) {
  await confirmSelection(city, null);
}

async function readDeviceCoords() {
  try {
    await Geolocation.requestPermissions();
  } catch {
    // Web browsers use the native permission prompt on getCurrentPosition.
  }

  try {
    return await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 12000,
    });
  } catch {
    // Indoor / browser GPS often fails on high accuracy — retry loosely.
    return await Geolocation.getCurrentPosition({
      enableHighAccuracy: false,
      timeout: 15000,
      maximumAge: 60_000,
    });
  }
}

async function useMyLocation() {
  locating.value = true;
  locateError.value = "";
  try {
    const { coords } = await readDeviceCoords();
    let data;
    try {
      ({ data } = await apiClient.locationsControllerGetNearest({
        lat: coords.latitude,
        lng: coords.longitude,
      }));
    } catch (apiError: any) {
      const apiMessage = String(
        apiError?.response?.data?.message ?? apiError?.message ?? apiError
      );
      if (/no city found near/i.test(apiMessage)) {
        locateError.value = t("coverage.gate.locateTooFar");
        return;
      }
      throw apiError;
    }
    if (!data.isServiceable) {
      await coverageStore.selectLocation(data, null);
      await router.replace({ name: "city-waitlist" });
      return;
    }
    if (!locationsStore.cities.some((c) => c.id === data.id)) {
      locationsStore.cities = [data, ...locationsStore.cities];
    }
    await expandCity(data);
  } catch (error: any) {
    console.error("Locate for coverage failed", error);
    if (
      error?.code === "OS-PLUG-GLOC-0002" ||
      /denied|permission/i.test(String(error?.message ?? error))
    ) {
      locateError.value = t("coverage.gate.locateDenied");
    } else {
      locateError.value = t("coverage.gate.locateFailed");
    }
  } finally {
    locating.value = false;
  }
}

async function skipGate() {
  await coverageStore.skipGate();
  await router.replace({ name: "customer-new-order-category-selection" });
}

onMounted(async () => {
  await loadCities("");
});
</script>

<style scoped>
.gate-content {
  --background: radial-gradient(
      ellipse at 18% 16%,
      rgba(200, 112, 130, 0.16),
      transparent 34%
    ),
    radial-gradient(
      ellipse at 84% 78%,
      rgba(199, 123, 88, 0.12),
      transparent 32%
    ),
    linear-gradient(135deg, #fffdf9 0%, #fff6f3 48%, #fffaf6 100%);
}

.gate-content::part(scroll) {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}

.gate-page {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding: 8px 4px 12px;
  box-sizing: border-box;
}

.gate-card {
  width: min(100%, 430px);
  min-height: min(100%, calc(100dvh - 24px));
  margin: 0 auto;
  border: 1px solid rgba(80, 26, 46, 0.22);
  border-radius: 24px;
  box-shadow: 0 16px 38px rgba(80, 26, 46, 0.14);
  overflow: hidden;
}

.gate-card-body {
  display: flex;
  flex-direction: column;
  min-height: min(100%, calc(100dvh - 24px));
  padding: 12px 16px 16px;
  box-sizing: border-box;
}

.gate-lang {
  flex: 0 0 auto;
  display: flex;
  justify-content: center;
  margin-bottom: 2px;
}

.gate-brand {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  margin-bottom: 8px;
}

.gate-brand img {
  width: min(128px, 28vw);
  height: min(128px, 28vw);
  object-fit: contain;
}

.gate-welcome {
  flex: 0 0 auto;
  text-align: center;
  margin-bottom: 14px;
  padding-inline: 6px;
}

.gate-eyebrow {
  margin: 0 0 8px;
  color: var(--ion-color-secondary);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.gate-welcome h1 {
  margin: 0 0 10px;
  color: var(--ion-color-primary);
  font-size: 1.45rem;
  font-weight: 800;
  line-height: 1.3;
}

.gate-lead {
  margin: 0;
  color: var(--ion-step-400);
  font-size: 0.95rem;
  line-height: 1.5;
}

.gate-actions {
  flex: 0 0 auto;
  margin-bottom: 10px;
}

.locate-btn {
  --border-radius: 12px;
  --border-width: 1.5px;
  min-height: 52px;
  margin: 0;
  font-weight: 700;
}

.error {
  margin: 8px 0 0;
  color: var(--ion-color-danger);
  font-size: 0.875rem;
  text-align: center;
}

.gate-divider {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 10px;
  margin: 2px 0 8px;
  color: var(--ion-step-350);
  font-size: 12px;
  font-weight: 600;
}

.gate-divider::before,
.gate-divider::after {
  content: "";
  height: 1px;
  background: rgba(80, 26, 46, 0.14);
}

.gate-search {
  flex: 0 0 auto;
  --background: rgba(255, 253, 251, 0.9);
  --border-radius: 12px;
  --box-shadow: none;
  padding: 0;
  margin: 0 0 8px;
}

.city-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1 1 auto;
  min-height: 0;
  max-height: clamp(220px, 42vh, 420px);
  overflow-x: hidden;
  overflow-y: scroll;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  touch-action: pan-y;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  scrollbar-color: rgba(80, 26, 46, 0.42) rgba(80, 26, 46, 0.08);
  padding-inline-end: 6px;
  padding-bottom: 4px;
}

.city-list::-webkit-scrollbar {
  width: 6px;
}

.city-list::-webkit-scrollbar-track {
  background: rgba(80, 26, 46, 0.08);
  border-radius: 999px;
}

.city-list::-webkit-scrollbar-thumb {
  background: rgba(80, 26, 46, 0.42);
  border-radius: 999px;
}

.city-block {
  flex: 0 0 auto;
  border: 1px solid rgba(80, 26, 46, 0.14);
  border-radius: 14px;
  background: rgba(255, 253, 251, 0.88);
  overflow: hidden;
}

.city-block.expanded {
  border-color: rgba(80, 26, 46, 0.28);
  box-shadow: 0 4px 14px rgba(80, 26, 46, 0.08);
}

.city-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 14px;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: start;
  cursor: pointer;
}

.city-main {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.city-name {
  font-size: 1rem;
  font-weight: 700;
  color: var(--ion-color-primary);
}

.city-badge {
  flex-shrink: 0;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}

.city-badge.is-available {
  background: rgba(80, 26, 46, 0.1);
  color: var(--ion-color-primary);
}

.city-badge.is-soon {
  background: rgba(199, 123, 88, 0.14);
  color: #9a5a3d;
}

.city-chevron {
  flex-shrink: 0;
  font-size: 18px;
  color: var(--ion-color-secondary);
}

.district-panel {
  padding: 0 10px 10px;
  border-top: 1px solid rgba(80, 26, 46, 0.1);
  background: rgba(80, 26, 46, 0.03);
}

.district-hint {
  margin: 10px 4px 8px;
  color: var(--ion-step-350);
  font-size: 12px;
  font-weight: 600;
}

.district-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  margin-bottom: 6px;
  padding: 12px 12px;
  border: 1px solid rgba(80, 26, 46, 0.1);
  border-radius: 12px;
  background: #fffdfb;
  color: inherit;
  text-align: start;
  cursor: pointer;
}

.district-row:last-child {
  margin-bottom: 0;
}

.district-row:active {
  border-color: var(--ion-color-primary);
  background: rgba(80, 26, 46, 0.06);
}

.district-name {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--ion-text-color);
}

.district-go {
  flex-shrink: 0;
  font-size: 16px;
  color: var(--ion-color-secondary);
}

:global([dir="rtl"]) .district-go {
  transform: scaleX(-1);
}

.picker-state {
  display: flex;
  justify-content: center;
  padding: 1.5rem 0;
  color: var(--ion-step-350);
  font-size: 0.95rem;
}

.picker-state.compact {
  padding: 0.85rem 0;
}

.gate-skip {
  flex: 0 0 auto;
  display: block;
  width: 100%;
  margin-top: 10px;
  padding: 10px 8px;
  border: 0;
  background: transparent;
  color: var(--ion-step-350);
  font-size: 0.92rem;
  font-weight: 600;
  text-align: center;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.gate-skip:active {
  color: var(--ion-color-primary);
}

@media (max-height: 720px) {
  .gate-brand {
    margin-bottom: 4px;
  }

  .gate-brand img {
    width: 88px;
    height: 88px;
  }

  .gate-welcome {
    margin-bottom: 10px;
  }

  .gate-welcome h1 {
    margin-bottom: 6px;
    font-size: 1.25rem;
  }

  .gate-lead {
    font-size: 0.88rem;
    line-height: 1.4;
  }

  .gate-eyebrow {
    margin-bottom: 4px;
  }
}

@media (max-height: 580px) {
  .gate-brand img {
    width: 64px;
    height: 64px;
  }

  .gate-welcome {
    margin-bottom: 8px;
  }

  .gate-lead {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}
</style>
