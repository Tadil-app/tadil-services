<template>
  <IonPage>
    <IonContent class="ion-padding">
      <div class="waitlist-page">
        <IonCard color="light" class="waitlist-card">
          <div class="waitlist-lang">
            <LanguageSwitcher />
          </div>

          <div class="waitlist-brand">
            <img src="/Tadil_logo.svg" alt="Tadil-تعديل" />
          </div>

          <div class="waitlist-copy">
            <p class="waitlist-eyebrow">{{ $t("coverage.waitlist.eyebrow") }}</p>
            <h1>{{ $t("coverage.waitlist.heading", { city: placeLabel }) }}</h1>
            <p class="waitlist-lead">{{ $t("coverage.waitlist.body") }}</p>
          </div>

          <div class="waitlist-form">
            <label class="phone-label" for="waitlist-phone">
              {{ $t("coverage.waitlist.phone") }}
            </label>
            <div class="phone-shell">
              <IonInput
                id="waitlist-phone"
                v-model="phone"
                type="tel"
                inputmode="tel"
                dir="ltr"
                class="phone-input"
                :placeholder="$t('coverage.waitlist.phonePlaceholder')"
              />
            </div>

            <p v-if="error" class="error">{{ error }}</p>
            <p v-if="joined" class="success">{{ $t("coverage.waitlist.success") }}</p>

            <IonButton
              expand="block"
              color="primary"
              class="notify-btn"
              :disabled="submitting || joined"
              @click="submit"
            >
              <IonSpinner v-if="submitting" name="crescent" />
              <span v-else>{{ $t("coverage.waitlist.notifyMe") }}</span>
            </IonButton>

            <IonButton
              expand="block"
              fill="clear"
              color="secondary"
              class="change-btn"
              @click="changeCity"
            >
              {{ $t("coverage.waitlist.changeCity") }}
            </IonButton>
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
  IonInput,
  IonPage,
  IonSpinner,
} from "@ionic/vue";
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import LanguageSwitcher from "@/components/ui/LanguageSwitcher.vue";
import { useAuthStore, useCoverageStore, useLanguageStore } from "@/stores";

const { t } = useI18n();
const router = useRouter();
const coverageStore = useCoverageStore();
const languageStore = useLanguageStore();
const authStore = useAuthStore();

const phone = ref("");
const submitting = ref(false);
const joined = ref(false);
const error = ref("");

function localizedPlace(
  item:
    | { arabicName: string; englishName: string; bengaliName: string; hindiName: string; urduName: string }
    | null
) {
  if (!item) return "";
  const locale = languageStore.currentLocale.key;
  if (locale === "ar") return item.arabicName;
  if (locale === "bn") return item.bengaliName;
  if (locale === "hi") return item.hindiName;
  if (locale === "ur") return item.urduName;
  return item.englishName;
}

const placeLabel = computed(() => {
  const city = localizedPlace(coverageStore.selectedCity);
  const district = localizedPlace(coverageStore.selectedDistrict);
  return district ? `${city} · ${district}` : city;
});

async function submit() {
  error.value = "";
  submitting.value = true;
  try {
    await coverageStore.joinWaitlist(phone.value || undefined);
    joined.value = true;
  } catch (err) {
    console.error("Waitlist join failed", err);
    const status = (err as { response?: { status?: number } })?.response?.status;
    error.value =
      status === 429 ? t("common.errors.rateLimited") : t("coverage.waitlist.error");
  } finally {
    submitting.value = false;
  }
}

async function changeCity() {
  await coverageStore.clearCity();
  await router.replace({ name: "city-gate" });
}

onMounted(async () => {
  await coverageStore.init();
  if (!coverageStore.selectedCity || coverageStore.isServiceable) {
    await router.replace({
      name: coverageStore.isServiceable
        ? "customer-new-order-category-selection"
        : "city-gate",
    });
    return;
  }
  if (authStore.userInfo?.phone && !phone.value) {
    phone.value = authStore.userInfo.phone;
  }
});
</script>

<style scoped>
ion-content {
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

.waitlist-page {
  display: grid;
  min-height: 100%;
  place-items: center;
  padding: 20px 4px 28px;
}

.waitlist-card {
  width: min(100%, 430px);
  margin: 0;
  padding: 16px 22px 28px;
  border: 1px solid rgba(80, 26, 46, 0.22);
  border-radius: 24px;
  box-shadow: 0 16px 38px rgba(80, 26, 46, 0.14);
}

.waitlist-lang {
  display: flex;
  justify-content: center;
  margin-bottom: 4px;
}

.waitlist-brand {
  display: grid;
  place-items: center;
}

.waitlist-brand img {
  width: 132px;
  height: 132px;
  object-fit: contain;
}

.waitlist-copy {
  text-align: center;
  margin: 8px 0 22px;
}

.waitlist-eyebrow {
  margin: 0 0 6px;
  color: var(--ion-color-tertiary);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.waitlist-copy h1 {
  margin: 0 0 10px;
  color: var(--ion-color-primary);
  font-size: 1.45rem;
  font-weight: 800;
  line-height: 1.3;
}

.waitlist-lead {
  margin: 0;
  color: var(--ion-step-400);
  font-size: 0.98rem;
  line-height: 1.45;
}

.waitlist-form {
  display: grid;
  gap: 12px;
}

.phone-label {
  color: var(--ion-text-color);
  font-size: 15px;
  font-weight: 600;
}

.phone-shell {
  overflow: hidden;
  min-height: 56px;
  border: 1px solid #c9939f;
  border-radius: 12px;
  background: rgba(255, 253, 251, 0.82);
}

.phone-shell:focus-within {
  border-color: var(--ion-color-primary);
}

.phone-input {
  --background: transparent;
  --padding-start: 16px;
  --padding-end: 16px;
  min-height: 56px;
  text-align: center;
}

.notify-btn {
  --border-radius: 12px;
  min-height: 56px;
  margin: 4px 0 0;
  font-size: 18px;
  font-weight: 700;
}

.change-btn {
  margin: 0;
  font-weight: 600;
}

.error {
  margin: 0;
  color: var(--ion-color-danger);
  font-size: 0.9rem;
  text-align: center;
}

.success {
  margin: 0;
  color: var(--ion-color-primary);
  font-size: 0.95rem;
  font-weight: 600;
  text-align: center;
}

@media (max-height: 720px) {
  .waitlist-brand img {
    width: 104px;
    height: 104px;
  }
}
</style>
