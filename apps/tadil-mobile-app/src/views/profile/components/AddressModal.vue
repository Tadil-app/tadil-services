<template>
  <IonHeader>
    <IonToolbar>
      <IonButtons slot="start">
        <IonButton @click="closeModal">{{ $t("common.buttons.cancel") }}</IonButton>
      </IonButtons>
      <IonTitle>{{ !canEdit ? $t("profileSettings.profile.viewAddress") : addressId ? $t("profileSettings.profile.editAddress") : $t("profileSettings.profile.addAddress") }}</IonTitle>
      <IonButtons v-if="canEdit" slot="end">
        <IonButton :disabled="isLoading || !canSave" @click="handleSubmit">
          <IonSpinner v-if="isLoading" name="crescent" />
          <span v-else>{{ $t("common.buttons.save") }}</span>
        </IonButton>
      </IonButtons>
    </IonToolbar>
  </IonHeader>
  <IonContent class="ion-padding">
    <div class="space-y-4">
      <IonItem :button="canEdit" :detail="canEdit" :disabled="!canEdit" @click="openCityPicker">
        <IonLabel>
          <p class="picker-label">{{ $t("profileSettings.profile.city") }}</p>
          <span v-if="cityLabel">{{ cityLabel }}</span>
          <span v-else class="placeholder">{{ $t("profileSettings.profile.selectCity") }}</span>
        </IonLabel>
      </IonItem>

      <IonItem
        :button="canEdit"
        :detail="canEdit"
        :disabled="!canEdit || !selectedCityId || locationsStore.loadingDistricts"
        @click="openDistrictPicker"
      >
        <IonLabel>
          <p class="picker-label">{{ $t("profileSettings.profile.district") }}</p>
          <span v-if="districtLabel">{{ districtLabel }}</span>
          <span v-else class="placeholder">{{ $t("profileSettings.profile.selectDistrict") }}</span>
        </IonLabel>
      </IonItem>

      <IonItem
        :button="canEdit && canPickOnMap"
        :detail="canEdit && canPickOnMap"
        :disabled="!canEdit || !canPickOnMap || loadingBoundary"
        @click="openMapPicker"
      >
        <IonLabel>
          <p class="picker-label">{{ $t("profileSettings.profile.location") }}</p>
          <span v-if="hasLocation">{{ $t("profileSettings.profile.locationSet") }}</span>
          <span v-else-if="!selectedCityId" class="placeholder">
            {{ $t("profileSettings.profile.pickCityFirst") }}
          </span>
          <span
            v-else-if="cityHasDistricts && !selectedDistrictId"
            class="placeholder"
          >
            {{ $t("profileSettings.profile.pickDistrictFirst") }}
          </span>
          <span v-else class="placeholder">{{ $t("profileSettings.profile.pickOnMap") }}</span>
        </IonLabel>
        <IonSpinner v-if="loadingBoundary" slot="end" name="crescent" />
      </IonItem>

      <!-- Read-only label: the name of the point chosen on the map. -->
      <IonItem>
        <IonLabel>
          <p class="picker-label">{{ $t("profileSettings.profile.selectedLocation") }}</p>
          <span v-if="isGeocoding" class="placeholder">{{ $t("profileSettings.profile.locating") }}</span>
          <span v-else-if="form.street">{{ form.street }}</span>
          <span v-else class="placeholder">{{ $t("profileSettings.profile.pickOnMapFirst") }}</span>
        </IonLabel>
      </IonItem>
    </div>

    <IonModal :is-open="isCityPickerOpen" @did-dismiss="isCityPickerOpen = false">
      <IonHeader>
        <IonToolbar>
          <IonTitle>{{ $t("profileSettings.profile.selectCity") }}</IonTitle>
          <IonButtons slot="end">
            <IonButton @click="isCityPickerOpen = false">{{ $t("common.buttons.cancel") }}</IonButton>
          </IonButtons>
        </IonToolbar>
        <IonToolbar>
          <IonSearchbar
            v-model="citySearch"
            :placeholder="$t('profileSettings.profile.searchCity')"
            :debounce="300"
            @ion-input="onCitySearch"
          />
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div v-if="locationsStore.loadingCities" class="picker-state">
          <IonSpinner name="crescent" />
        </div>
        <IonList v-else>
          <IonItem
            v-for="city in locationsStore.cities"
            :key="city.id"
            button
            @click="selectCity(city)"
          >
            <IonLabel>{{ localizedName(city) }}</IonLabel>
          </IonItem>
          <div v-if="locationsStore.cities.length === 0" class="picker-state">
            {{ $t("profileSettings.profile.noCitiesFound") }}
          </div>
        </IonList>
      </IonContent>
    </IonModal>

    <IonModal :is-open="isDistrictPickerOpen" @did-dismiss="isDistrictPickerOpen = false">
      <IonHeader>
        <IonToolbar>
          <IonTitle>{{ $t("profileSettings.profile.selectDistrict") }}</IonTitle>
          <IonButtons slot="end">
            <IonButton @click="isDistrictPickerOpen = false">{{ $t("common.buttons.cancel") }}</IonButton>
          </IonButtons>
        </IonToolbar>
        <IonToolbar>
          <IonSearchbar
            v-model="districtSearch"
            :placeholder="$t('profileSettings.profile.searchDistrict')"
            :debounce="150"
          />
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div v-if="locationsStore.loadingDistricts" class="picker-state">
          <IonSpinner name="crescent" />
        </div>
        <IonList v-else>
          <IonItem
            v-for="district in filteredDistricts"
            :key="district.id"
            button
            @click="selectDistrict(district)"
          >
            <IonLabel>{{ localizedName(district) }}</IonLabel>
          </IonItem>
          <div v-if="filteredDistricts.length === 0" class="picker-state">
            {{ $t("profileSettings.profile.noDistrictsFound") }}
          </div>
        </IonList>
      </IonContent>
    </IonModal>

    <IonModal :is-open="isMapPickerOpen" @did-dismiss="isMapPickerOpen = false">
      <StreetMapPicker
        v-if="isMapPickerOpen && mapCenter"
        :center="mapCenter"
        :initial="mapInitial"
        :boundary="activeBoundary"
        :zoom="selectedDistrictId ? 14 : 12"
        @confirm="onMapConfirm"
        @cancel="isMapPickerOpen = false"
      />
    </IonModal>
  </IonContent>

  <!-- Delete is only possible for an existing address, and only for customers. -->
  <IonFooter v-if="canDelete">
    <IonToolbar>
      <IonButton
        expand="block"
        color="danger"
        fill="clear"
        :disabled="isLoading"
        @click="confirmDelete"
      >
        {{ $t("profileSettings.profile.deleteAddress") }}
      </IonButton>
    </IonToolbar>
  </IonFooter>
</template>

<script setup lang="ts">
import { useAuthStore, useLanguageStore, useLocationsStore } from "@/stores";
import { DisplayBoundaryDTO, DisplayCityDTO, DisplayDistrictDTO } from "@/integration/dtos";
import { useToast } from "@/composables";
import StreetMapPicker from "./StreetMapPicker.vue";
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonFooter,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonSearchbar,
  IonButtons,
  IonButton,
  IonSpinner,
  alertController,
  modalController,
} from "@ionic/vue";
import { computed, reactive, ref, onMounted } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps<{
  addressId?: string;
}>();

const authStore = useAuthStore();
const languageStore = useLanguageStore();
const locationsStore = useLocationsStore();
const { t } = useI18n();
const { showToast } = useToast();
const isLoading = ref(false);

const form = reactive({
  cityNameAr: "",
  cityNameEn: "",
  cityNameBn: "",
  cityNameHi: "",
  cityNameUr: "",
  districtNameAr: "",
  districtNameEn: "",
  districtNameBn: "",
  districtNameHi: "",
  districtNameUr: "",
  street: "",
  streetAr: "",
  streetEn: "",
  streetBn: "",
  streetHi: "",
  streetUr: "",
  latitude: null as number | null,
  longitude: null as number | null,
});

const selectedCityId = ref<number | null>(null);
const selectedDistrictId = ref<string | null>(null);
const isCityPickerOpen = ref(false);
const citySearch = ref("");
const isDistrictPickerOpen = ref(false);
const districtSearch = ref("");
const isMapPickerOpen = ref(false);
// Boundary the picked point must stay within (district if chosen, else city).
const activeBoundary = ref<DisplayBoundaryDTO | null>(null);
const loadingBoundary = ref(false);
const isGeocoding = ref(false);
// Falls back to central Riyadh if a city somehow has no coordinates.
const RIYADH = { lat: 24.7136, lng: 46.6753 };
const cityCoords = ref<{ lat: number; lng: number } | null>(null);

const hasLocation = computed(() => form.latitude != null && form.longitude != null);
const hasCity = computed(() => !!(form.cityNameEn || form.cityNameAr));
const hasDistrict = computed(() => !!selectedDistrictId.value);
// Only customers may add/edit/delete; couriers/tailors view their address read-only.
const isCustomer = computed(() => authStore.userRole === "customer");
const canEdit = computed(() => isCustomer.value);
const canDelete = computed(() => !!props.addressId && isCustomer.value);
const mapCenter = computed(() => cityCoords.value ?? RIYADH);
const mapInitial = computed(() =>
  form.latitude != null && form.longitude != null
    ? { lat: form.latitude, lng: form.longitude }
    : null
);

// Pick the name for the current locale, falling back to English then Arabic
// for locales whose value is missing.
const localeKey = computed(() => languageStore.currentLocale.key);
const localizedName = (item: DisplayCityDTO | DisplayDistrictDTO) => {
  const byLocale: Record<string, string | undefined> = {
    ar: item.arabicName,
    en: item.englishName,
    bn: item.bengaliName,
    hi: item.hindiName,
    ur: item.urduName,
  };
  return byLocale[localeKey.value] || item.englishName || item.arabicName;
};

// Labels shown for the chosen city/district in the viewer's current language.
const pickName = (names: Record<string, string>) =>
  names[localeKey.value] || names.en || names.ar || "";
const cityLabel = computed(() =>
  pickName({
    ar: form.cityNameAr,
    en: form.cityNameEn,
    bn: form.cityNameBn,
    hi: form.cityNameHi,
    ur: form.cityNameUr,
  })
);
const districtLabel = computed(() =>
  pickName({
    ar: form.districtNameAr,
    en: form.districtNameEn,
    bn: form.districtNameBn,
    hi: form.districtNameHi,
    ur: form.districtNameUr,
  })
);

const districts = computed<DisplayDistrictDTO[]>(() =>
  selectedCityId.value
    ? locationsStore.districtsByCity[selectedCityId.value] ?? []
    : []
);

const cityHasDistricts = computed(() => districts.value.length > 0);

/** Map pin only after city (+ district when the city has served districts). */
const canPickOnMap = computed(() => {
  if (!selectedCityId.value) return false;
  if (cityHasDistricts.value && !hasDistrict.value) return false;
  return !!cityCoords.value || form.latitude != null;
});

const canSave = computed(
  () =>
    isCustomer.value &&
    hasCity.value &&
    hasLocation.value &&
    (!cityHasDistricts.value || hasDistrict.value)
);

const filteredDistricts = computed<DisplayDistrictDTO[]>(() => {
  const term = districtSearch.value.trim().toLowerCase();
  if (!term) return districts.value;
  return districts.value.filter(
    (d) =>
      d.arabicName.toLowerCase().includes(term) ||
      d.englishName.toLowerCase().includes(term)
  );
});

onMounted(async () => {
  if (props.addressId) {
    const addr = authStore.userAddresses.find((a) => a.id === props.addressId);
    if (addr) {
      form.cityNameAr = addr.cityNameAr;
      form.cityNameEn = addr.cityNameEn;
      form.cityNameBn = addr.cityNameBn;
      form.cityNameHi = addr.cityNameHi;
      form.cityNameUr = addr.cityNameUr;
      form.districtNameAr = addr.districtNameAr || "";
      form.districtNameEn = addr.districtNameEn || "";
      form.districtNameBn = addr.districtNameBn || "";
      form.districtNameHi = addr.districtNameHi || "";
      form.districtNameUr = addr.districtNameUr || "";
      form.street = addr.street || "";
      form.streetAr = addr.streetAr || "";
      form.streetEn = addr.streetEn || "";
      form.streetBn = addr.streetBn || "";
      form.streetHi = addr.streetHi || "";
      form.streetUr = addr.streetUr || "";
      form.latitude = addr.latitude ?? null;
      form.longitude = addr.longitude ?? null;
      selectedCityId.value = addr.cityId ?? null;
      selectedDistrictId.value = addr.districtId ?? null;

      // Resolve the city centre (map fallback centre) and load its districts.
      if (addr.cityId != null) {
        await locationsStore.searchCities(addr.cityNameEn, { servedOnly: true });
        const match = locationsStore.cities.find((c) => c.id === addr.cityId);
        if (match && match.lat != null && match.lng != null) {
          cityCoords.value = { lat: match.lat, lng: match.lng };
        }
        await locationsStore.fetchDistricts(addr.cityId, { servedOnly: true });
      }
    }
  }
});

async function openCityPicker() {
  citySearch.value = "";
  isCityPickerOpen.value = true;
  // Address book is for ordering: only show cities Tadil currently serves.
  await locationsStore.searchCities("", { servedOnly: true });
}

function onCitySearch() {
  locationsStore.searchCities(citySearch.value, { servedOnly: true });
}

async function selectCity(city: DisplayCityDTO) {
  if (selectedCityId.value !== city.id) {
    // Different city: stored district and pinned location no longer apply.
    form.districtNameAr = "";
    form.districtNameEn = "";
    form.districtNameBn = "";
    form.districtNameHi = "";
    form.districtNameUr = "";
    form.street = "";
    form.streetAr = "";
    form.streetEn = "";
    form.streetBn = "";
    form.streetHi = "";
    form.streetUr = "";
    form.latitude = null;
    form.longitude = null;
    selectedDistrictId.value = null;
  }
  form.cityNameAr = city.arabicName;
  form.cityNameEn = city.englishName;
  form.cityNameBn = city.bengaliName;
  form.cityNameHi = city.hindiName;
  form.cityNameUr = city.urduName;
  selectedCityId.value = city.id;
  cityCoords.value =
    city.lat != null && city.lng != null
      ? { lat: city.lat, lng: city.lng }
      : null;
  isCityPickerOpen.value = false;
  await locationsStore.fetchDistricts(city.id, { servedOnly: true });
}

function openDistrictPicker() {
  districtSearch.value = "";
  isDistrictPickerOpen.value = true;
}

function selectDistrict(district: DisplayDistrictDTO) {
  if (selectedDistrictId.value !== district.id) {
    // Different district: a previously pinned point may now be out of bounds.
    form.street = "";
    form.streetAr = "";
    form.streetEn = "";
    form.streetBn = "";
    form.streetHi = "";
    form.streetUr = "";
    form.latitude = null;
    form.longitude = null;
  }
  form.districtNameAr = district.arabicName;
  form.districtNameEn = district.englishName;
  form.districtNameBn = district.bengaliName;
  form.districtNameHi = district.hindiName;
  form.districtNameUr = district.urduName;
  selectedDistrictId.value = district.id;
  isDistrictPickerOpen.value = false;
}

async function openMapPicker() {
  if (!canPickOnMap.value) return;
  // Prefer district fence; fall back to city when no served districts exist.
  loadingBoundary.value = true;
  try {
    activeBoundary.value = selectedDistrictId.value
      ? await locationsStore.fetchDistrictBoundary(selectedDistrictId.value)
      : selectedCityId.value
        ? await locationsStore.fetchCityBoundary(selectedCityId.value)
        : null;
  } finally {
    loadingBoundary.value = false;
  }
  isMapPickerOpen.value = true;
}

async function onMapConfirm(coords: { lat: number; lng: number }) {
  form.latitude = coords.lat;
  form.longitude = coords.lng;
  isMapPickerOpen.value = false;
  // Reverse-geocode the chosen point into a label per supported language.
  isGeocoding.value = true;
  try {
    const geo = await locationsStore.reverseGeocode(coords.lat, coords.lng);
    form.street = geo.street;
    form.streetAr = geo.streetAr;
    form.streetEn = geo.streetEn;
    form.streetBn = geo.streetBn;
    form.streetHi = geo.streetHi;
    form.streetUr = geo.streetUr;
  } finally {
    isGeocoding.value = false;
  }
}

const closeModal = () => modalController.dismiss();

async function confirmDelete() {
  if (!props.addressId) return;
  const alert = await alertController.create({
    header: t("profileSettings.profile.deleteConfirmTitle"),
    message: t("profileSettings.profile.deleteConfirmMessage"),
    buttons: [
      { text: t("common.buttons.cancel"), role: "cancel" },
      {
        text: t("profileSettings.profile.deleteAddress"),
        role: "destructive",
        handler: () => {
          void performDelete();
        },
      },
    ],
  });
  await alert.present();
}

async function performDelete() {
  if (!props.addressId) return;
  isLoading.value = true;
  try {
    await authStore.deleteAddress(props.addressId);
    closeModal();
  } catch (error) {
    console.error("Failed to delete address", error);
    const status = (error as { response?: { status?: number } })?.response?.status;
    await showToast({
      message:
        status === 409
          ? t("profileSettings.profile.deleteInUseError")
          : t("profileSettings.profile.deleteError"),
      color: "danger",
    });
  } finally {
    isLoading.value = false;
  }
}

async function handleSubmit() {
  // City and a pinned location are required; district is optional.
  if (!canSave.value) return;

  isLoading.value = true;
  try {
    const payload = {
      cityId: selectedCityId.value ?? undefined,
      cityNameAr: form.cityNameAr,
      cityNameEn: form.cityNameEn,
      cityNameBn: form.cityNameBn,
      cityNameHi: form.cityNameHi,
      cityNameUr: form.cityNameUr,
      districtId: selectedDistrictId.value ?? undefined,
      districtNameAr: form.districtNameAr || undefined,
      districtNameEn: form.districtNameEn || undefined,
      districtNameBn: form.districtNameBn || undefined,
      districtNameHi: form.districtNameHi || undefined,
      districtNameUr: form.districtNameUr || undefined,
      street: form.street || undefined,
      streetAr: form.streetAr || undefined,
      streetEn: form.streetEn || undefined,
      streetBn: form.streetBn || undefined,
      streetHi: form.streetHi || undefined,
      streetUr: form.streetUr || undefined,
      latitude: form.latitude ?? undefined,
      longitude: form.longitude ?? undefined,
    };
    if (props.addressId) {
      await authStore.updateAddress(props.addressId, payload);
    } else {
      await authStore.addAddress(payload);
    }
    closeModal();
  } catch (error) {
    console.error("Failed to save address", error);
    const status = (error as { response?: { status?: number } })?.response?.status;
    await showToast({
      message:
        status === 409
          ? t("profileSettings.profile.updateInUseError")
          : t("profileSettings.profile.updateAddressError"),
      color: "danger",
    });
  } finally {
    isLoading.value = false;
  }
}
</script>

<style scoped>
.picker-label {
  font-size: 0.75rem;
  color: var(--ion-color-medium);
  margin-bottom: 4px;
}
.placeholder {
  color: var(--ion-color-medium);
}
.picker-state {
  display: flex;
  justify-content: center;
  padding: 24px;
  color: var(--ion-color-medium);
}
</style>
