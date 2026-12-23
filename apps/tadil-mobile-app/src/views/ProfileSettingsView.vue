<template>
  <IonPage>
    <SecondaryHeader
      :title="$t('profileSettings.title')"
      default-href="/customer/dashboard"
    />
    <IonContent class="ion-padding space-y-4">
      <template v-if="isReady">
        <IonCard class="ion-padding">
          <IonAvatar class="mx-auto">
            <IonImg alt="Avatar" src="/avatar.svg" />
          </IonAvatar>
          <p class="text-center mt-2 text-lg font-medium">
            {{ authStore.userInfo?.firstName }} {{ authStore.userInfo?.lastName }}
          </p>
          <p class="text-center text-sm font-light">
            {{ authStore.userInfo?.phone }}
          </p>
        </IonCard>

        <!-- Profile Section -->
        <IonCard class="ion-padding">
          <IonItem button lines="none" fill="clear" color="" :detail="false" @click="openUpdateProfileModal">
            <CircleUserRound aria-hidden="true" slot="start" class="me-2" />
            <IonLabel>{{ $t("profileSettings.profile.title") }}</IonLabel>
          </IonItem>
        </IonCard>

        <!-- Address Section -->
        <IonCard class="ion-padding">
          <div class="flex justify-between items-center mb-2 px-2">
            <IonLabel class="font-bold">
              {{ $t("profileSettings.profile.addresses") }}
            </IonLabel>
            <IonButton 
              v-if="canAddAddress" 
              fill="clear" 
              size="small" 
              @click="openAddressModal()"
            >
              <Plus class="w-4 h-4 me-1" />
              {{ $t("profileSettings.profile.addAddress") }}
            </IonButton>
          </div>
          <IonList lines="full">
            <div v-if="authStore.userAddresses.length === 0" class="text-center py-4 text-sm text-muted-foreground">
              {{ $t("profileSettings.profile.noAddresses") }}
            </div>
            <IonItem 
              v-for="address in authStore.userAddresses" 
              :key="address.id" 
              button 
              @click="openAddressModal(address.id)"
            >
              <MapPin slot="start" class="me-2 w-5 h-5 text-primary" />
              <IonLabel>
                <h2>{{ cityName(address) }}</h2>
                <p>{{ districtName(address) }} {{ streetName(address) }}</p>
              </IonLabel>
              <Settings2 slot="end" class="w-4 h-4 text-muted-foreground" />
            </IonItem>
          </IonList>
        </IonCard>

        <IonCard v-if="showCoverage" class="ion-padding">
          <div class="flex items-center justify-between gap-2 mb-2 px-1">
            <IonLabel class="font-bold">
              {{ $t("profileSettings.profile.coverage") }}
            </IonLabel>
            <span
              v-if="workerCoverages.length > 0"
              class="text-xs text-muted-foreground shrink-0"
            >
              {{ $t("profileSettings.profile.coverageCount", { count: workerCoverages.length }) }}
            </span>
          </div>
          <div
            v-if="workerCoverages.length === 0"
            class="text-center py-4 text-sm text-muted-foreground"
          >
            {{ $t("profileSettings.profile.noCoverage") }}
          </div>
          <template v-else>
            <input
              v-if="showCoverageSearch"
              v-model="coverageQuery"
              type="search"
              class="coverage-search"
              :placeholder="$t('profileSettings.profile.coverageSearch')"
            />
            <div
              v-if="groupedCoverages.length === 0"
              class="text-center py-4 text-sm text-muted-foreground"
            >
              {{ $t("profileSettings.profile.noCoverageMatch") }}
            </div>
            <div v-else class="coverage-list">
              <section
                v-for="group in groupedCoverages"
                :key="group.key"
                class="coverage-group"
              >
                <h3 class="coverage-city">{{ cityName(group.city) }}</h3>
                <ul class="coverage-districts">
                  <li
                    v-for="(coverage, index) in group.items"
                    :key="`${coverage.cityId}-${coverage.districtId}-${index}`"
                    class="coverage-district"
                  >
                    <MapPin class="w-4 h-4 text-primary shrink-0" />
                    <span>
                      {{
                        coverage.districtId
                          ? districtName(coverage)
                          : $t("profileSettings.profile.wholeCity")
                      }}
                    </span>
                  </li>
                </ul>
              </section>
            </div>
          </template>
        </IonCard>

        <IonCard class="ion-padding">
          <IonLabel class="font-bold">
            {{ $t("profileSettings.preferences.title") }}
          </IonLabel>
          <IonList lines="none">
            <IonItem button :detail="false">
              <Languages aria-hidden="true" slot="start" class="me-2" />
              <IonSelect
                :label="$t('profileSettings.preferences.language')"
                toggle-icon=""
                :selected-text="languageStore.currentLocale.longLabel"
                @ion-change="languageStore.changeLocale($event.detail.value)"
              >
                <IonSelectOption
                  v-for="locale in languageStore.availableLocales"
                  :key="locale.key"
                  :value="locale"
                >
                  {{ locale.longLabel }}
                </IonSelectOption>
              </IonSelect>
            </IonItem>
          </IonList>
        </IonCard>

        <IonCard class="ion-padding">
          <IonLabel class="font-bold">
            {{ $t("profileSettings.support.title") }}
          </IonLabel>
          <IonList lines="none">
            <IonItem button :detail="true" @click="openWhatsApp">
              <MessageCircle aria-hidden="true" slot="start" class="me-2" />
              <IonLabel>{{ $t("profileSettings.support.contactUs") }}</IonLabel>
            </IonItem>
            <IonItem button :detail="true" @click="openPrivacyPolicy">
              <Shield aria-hidden="true" slot="start" class="me-2" />
              <IonLabel>{{ $t("profileSettings.support.privacy") }}</IonLabel>
            </IonItem>
            <IonItem button :detail="true" @click="openTermsOfUse">
              <FileText aria-hidden="true" slot="start" class="me-2" />
              <IonLabel>{{ $t("profileSettings.support.terms") }}</IonLabel>
            </IonItem>
          </IonList>
        </IonCard>

        <IonCard class="ion-padding">
          <IonList lines="none">
            <IonItem button :detail="false" @click="authStore.logout">
              <LogOut aria-hidden="true" class="me-2" slot="start" />
              <IonLabel>{{ $t("profileSettings.identity.logout") }}</IonLabel>
            </IonItem>
            <IonItem button :detail="false" @click="confirmDeleteAccount">
              <Trash2 aria-hidden="true" class="me-2 text-danger" slot="start" />
              <IonLabel color="danger">{{ $t("profileSettings.identity.deleteAccount") }}</IonLabel>
            </IonItem>
          </IonList>
        </IonCard>
      </template>
    </IonContent>
  </IonPage>
</template>

<script setup lang="ts">
import { useAuthStore, useLanguageStore } from "@/stores";
import { useLocalizedAddress } from "@/composables";
import {
  IonContent,
  IonPage,
  IonAvatar,
  IonImg,
  IonList,
  IonItem,
  IonSelect,
  IonSelectOption,
  IonLabel,
  IonCard,
  IonButton,
  modalController,
  alertController,
} from "@ionic/vue";
import {
  CircleUserRound,
  FileText,
  Languages,
  LogOut,
  MessageCircle,
  Plus,
  MapPin,
  Settings2,
  Shield,
  Trash2,
} from "lucide-vue-next";
import { SecondaryHeader } from "@/components";
import { onMounted, ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  openExternalUrl,
  PRIVACY_POLICY_URL,
  supportWhatsAppUrl,
  TERMS_OF_USE_URL,
} from "@/utils";
import UpdateProfileModal from "./auth/components/UpdateProfileModal.vue";
import AddressModal from "./profile/components/AddressModal.vue";

const { t } = useI18n();
const languageStore = useLanguageStore();
const authStore = useAuthStore();

// Show the stored city/district in the viewer's current language.
const { cityName, districtName, streetName } = useLocalizedAddress();

const isReady = ref(false);

// Only customers manage addresses in the app. Couriers/tailors get their
// single address from an admin and can only view it here.
const canAddAddress = computed(() => authStore.userRole === 'customer');
const showCoverage = computed(
  () => authStore.userRole === "tailor" || authStore.userRole === "courier",
);
const workerCoverages = computed(() => authStore.userInfo?.coverages ?? []);
const coverageQuery = ref("");
const showCoverageSearch = computed(() => workerCoverages.value.length > 8);

type CoverageItem = NonNullable<typeof workerCoverages.value>[number];

const groupedCoverages = computed(() => {
  const groups = new Map<
    string,
    { key: string; city: CoverageItem; items: CoverageItem[] }
  >();

  for (const item of workerCoverages.value) {
    const key =
      item.cityId != null
        ? `id:${item.cityId}`
        : `name:${item.cityNameEn || item.cityNameAr || ""}`;
    const group = groups.get(key) ?? { key, city: item, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }

  const query = coverageQuery.value.trim().toLowerCase();
  return [...groups.values()]
    .map((group) => ({
      ...group,
      items: query
        ? group.items.filter((item) => coverageMatches(item, query))
        : group.items,
    }))
    .filter((group) => group.items.length > 0);
});

function coverageMatches(item: CoverageItem, query: string) {
  const haystack = [
    cityName({
      cityNameAr: item.cityNameAr ?? "",
      cityNameEn: item.cityNameEn ?? "",
      cityNameBn: item.cityNameBn,
      cityNameHi: item.cityNameHi,
      cityNameUr: item.cityNameUr,
    }),
    item.districtId ? districtName(item) : t("profileSettings.profile.wholeCity"),
    item.cityNameAr,
    item.cityNameEn,
    item.districtNameAr,
    item.districtNameEn,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

function openWhatsApp() {
  void openExternalUrl(supportWhatsAppUrl());
}

function openPrivacyPolicy() {
  void openExternalUrl(PRIVACY_POLICY_URL);
}

function openTermsOfUse() {
  void openExternalUrl(TERMS_OF_USE_URL);
}

async function confirmDeleteAccount() {
  const alert = await alertController.create({
    header: t("profileSettings.identity.deleteAccountConfirmTitle"),
    message: t("profileSettings.identity.deleteAccountConfirmMessage"),
    buttons: [
      { text: t("common.buttons.cancel"), role: "cancel" },
      {
        text: t("profileSettings.identity.deleteAccount"),
        role: "destructive",
        handler: () => {
          void authStore.deleteAccount().catch(() => {
            void alertController
              .create({
                header: t("profileSettings.identity.deleteAccountError"),
                buttons: [t("common.buttons.cancel")],
              })
              .then((errorAlert) => errorAlert.present());
          });
        },
      },
    ],
  });
  await alert.present();
}

async function openUpdateProfileModal() {
  const modal = await modalController.create({
    component: UpdateProfileModal,
  });
  modal.present();
}

async function openAddressModal(addressId?: string) {
  const modal = await modalController.create({
    component: AddressModal,
    componentProps: {
      addressId
    }
  });
  modal.present();
}

onMounted(async () => {
  await authStore.fetchProfile();
  await authStore.fetchAddresses();
  isReady.value = true;
});
</script>

<style scoped>
.coverage-search {
  width: 100%;
  margin-bottom: 8px;
  border: 1px solid rgba(80, 26, 46, 0.16);
  border-radius: 12px;
  background: rgba(255, 253, 251, 0.9);
  padding: 8px 12px;
  font-size: 14px;
  outline: none;
}

.coverage-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: clamp(180px, 36vh, 320px);
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  touch-action: pan-y;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  scrollbar-color: rgba(80, 26, 46, 0.42) rgba(80, 26, 46, 0.08);
  padding-inline-end: 4px;
}

.coverage-list::-webkit-scrollbar {
  width: 6px;
}

.coverage-list::-webkit-scrollbar-track {
  background: rgba(80, 26, 46, 0.08);
  border-radius: 999px;
}

.coverage-list::-webkit-scrollbar-thumb {
  background: rgba(80, 26, 46, 0.42);
  border-radius: 999px;
}

.coverage-city {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
}

.coverage-districts {
  margin: 0;
  padding: 0;
  list-style: none;
}

.coverage-district {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid rgba(80, 26, 46, 0.08);
  font-size: 14px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.coverage-district:last-child {
  border-bottom: 0;
}
</style>
