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
              <IonLabel>
                <h2>{{ $t("profileSettings.support.contactUs") }}</h2>
                <p dir="ltr">{{ supportWhatsAppDisplay }}</p>
              </IonLabel>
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
  SUPPORT_WHATSAPP_DISPLAY,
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
const supportWhatsAppDisplay = SUPPORT_WHATSAPP_DISPLAY;

// Only customers manage addresses in the app. Couriers/tailors get their
// single address from an admin and can only view it here.
const canAddAddress = computed(() => authStore.userRole === 'customer');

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
  if (!authStore.userInfo) {
    await authStore.fetchProfile();
  }
  await authStore.fetchAddresses();
  isReady.value = true;
});
</script>
