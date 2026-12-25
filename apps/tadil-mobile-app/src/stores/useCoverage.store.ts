import { apiClient } from "@/integration/api";
import type { DisplayCityDTO, DisplayDistrictDTO } from "@/integration/dtos";
import { withTtlCache } from "@/utils/ttlCache.util";
import { Preferences } from "@capacitor/preferences";
import { defineStore } from "pinia";
import { computed, ref } from "vue";

const COVERAGE_TTL_MS = 2 * 60 * 1000;

// Bump when the gate rules change (e.g. served districts) so users re-pick.
const CITY_ID_KEY = "coverageCityId.v2";
const DISTRICT_ID_KEY = "coverageDistrictId.v2";
const CITY_READY_KEY = "coverageReady.v2";

export const useCoverageStore = defineStore("coverage", () => {
  const selectedCity = ref<DisplayCityDTO | null>(null);
  const selectedDistrict = ref<DisplayDistrictDTO | null>(null);
  const ready = ref(false);
  const loading = ref(false);
  const initialized = ref(false);

  const isServiceable = computed(
    () => !!selectedCity.value?.isServiceable
  );
  // Ready alone dismisses the gate (served city pick OR explicit skip).
  // Unserved picks keep ready=false so the waitlist route still wins.
  const needsCityGate = computed(
    () => initialized.value && !ready.value
  );

  async function init() {
    if (initialized.value) return;
    loading.value = true;
    try {
      const [
        { value: cityIdRaw },
        { value: districtIdRaw },
        { value: readyRaw },
      ] = await Promise.all([
        Preferences.get({ key: CITY_ID_KEY }),
        Preferences.get({ key: DISTRICT_ID_KEY }),
        Preferences.get({ key: CITY_READY_KEY }),
      ]);

      ready.value = readyRaw === "1";
      const cityId = cityIdRaw ? Number(cityIdRaw) : NaN;

      if (Number.isFinite(cityId)) {
        try {
          const data = await withTtlCache(
            `coverage.city.${cityId}`,
            COVERAGE_TTL_MS,
            async () => {
              const { data } =
                await apiClient.locationsControllerGetCoverage(cityId);
              return data;
            }
          );
          selectedCity.value = data;

          if (districtIdRaw) {
            try {
              const districts = await withTtlCache(
                `locations.districts.${cityId}.0`,
                COVERAGE_TTL_MS,
                async () => {
                  const { data: districts } =
                    await apiClient.locationsControllerGetDistricts(cityId);
                  return districts;
                }
              );
              selectedDistrict.value =
                districts.find((d) => d.id === districtIdRaw) ?? null;
            } catch {
              selectedDistrict.value = null;
            }
          }

          // If ops later lose coverage in this city, force the gate again.
          if (!data.isServiceable) {
            ready.value = false;
            await Preferences.set({ key: CITY_READY_KEY, value: "0" });
          }
        } catch (error) {
          console.error("Failed to refresh city coverage", error);
          selectedCity.value = null;
          selectedDistrict.value = null;
          ready.value = false;
        }
      }
    } finally {
      initialized.value = true;
      loading.value = false;
    }
  }

  async function selectLocation(
    city: DisplayCityDTO,
    district: DisplayDistrictDTO | null = null
  ) {
    selectedCity.value = city;
    selectedDistrict.value = district;
    await Preferences.set({ key: CITY_ID_KEY, value: String(city.id) });
    if (district) {
      await Preferences.set({ key: DISTRICT_ID_KEY, value: district.id });
    } else {
      await Preferences.remove({ key: DISTRICT_ID_KEY });
    }

    if (city.isServiceable) {
      ready.value = true;
      await Preferences.set({ key: CITY_READY_KEY, value: "1" });
    } else {
      ready.value = false;
      await Preferences.set({ key: CITY_READY_KEY, value: "0" });
    }
  }

  /** @deprecated prefer selectLocation */
  async function selectCity(city: DisplayCityDTO) {
    return selectLocation(city, null);
  }

  async function clearCity() {
    selectedCity.value = null;
    selectedDistrict.value = null;
    ready.value = false;
    await Preferences.remove({ key: CITY_ID_KEY });
    await Preferences.remove({ key: DISTRICT_ID_KEY });
    await Preferences.set({ key: CITY_READY_KEY, value: "0" });
  }

  /** Browse the app without picking a city (gate can show again after clearCity). */
  async function skipGate() {
    selectedCity.value = null;
    selectedDistrict.value = null;
    ready.value = true;
    await Preferences.remove({ key: CITY_ID_KEY });
    await Preferences.remove({ key: DISTRICT_ID_KEY });
    await Preferences.set({ key: CITY_READY_KEY, value: "1" });
  }

  async function joinWaitlist(phone?: string) {
    if (!selectedCity.value) {
      throw new Error("No city selected");
    }
    await apiClient.locationsControllerJoinWaitlist({
      cityId: selectedCity.value.id,
      phone: phone?.trim() || undefined,
    });
  }

  return {
    selectedCity,
    selectedDistrict,
    ready,
    loading,
    initialized,
    isServiceable,
    needsCityGate,
    init,
    selectCity,
    selectLocation,
    clearCity,
    skipGate,
    joinWaitlist,
  };
});
