import { createApp } from "vue";
import { App as CapacitorApp } from "@capacitor/app";
import App from "./App.vue";
import router from "./router";
import { apiInstance } from "./integration/api";
import { getPaymentReturnPath, getTailorOrderPath } from "./utils";
import { initPushNotifications } from "./push/pushNotifications";

import { IonicVue, iosTransitionAnimation, toastController } from "@ionic/vue";

/* Core CSS required for Ionic components to work properly */
import "@ionic/vue/css/core.css";

/* Basic CSS for apps built with Ionic */
import "@ionic/vue/css/normalize.css";
import "@ionic/vue/css/structure.css";
import "@ionic/vue/css/typography.css";

/* Optional CSS utils that can be commented out */
import "@ionic/vue/css/padding.css";
import "@ionic/vue/css/float-elements.css";
import "@ionic/vue/css/text-alignment.css";
import "@ionic/vue/css/text-transformation.css";
import "@ionic/vue/css/flex-utils.css";
import "@ionic/vue/css/display.css";

/**
 * Ionic Dark Mode
 * -----------------------------------------------------
 * For more info, please see:
 * https://ionicframework.com/docs/theming/dark-mode
 */
/* import '@ionic/vue/css/palettes/dark.always.css'; */
/* import '@ionic/vue/css/palettes/dark.system.css'; */
import "@ionic/vue/css/palettes/dark.class.css";

/* Theme variables */
import "./theme/variables.css";
/* Tailwind CSS */
import "./theme/tailwind.css";
import i18n from "./i18n/i18n";

import { defineCustomElements } from "@ionic/pwa-elements/loader";
import { createPinia } from "pinia";
import { useAuthStore, useCartStore, useThemeStore } from "./stores";
import { useLanguageStore } from "./stores/useLanguage.store";
defineCustomElements(window);

const app = createApp(App);
const pinia = createPinia();

app.use(IonicVue, {
  mode: "ios",
  navAnimation: iosTransitionAnimation,
  rippleEffect: false,
});
app.use(i18n);
app.use(router);

app.use(pinia);

const authStore = useAuthStore();

// A 401 signs the user out only when the server refused the login this phone
// still has saved. A stale request must not clear a tailor who is already
// signed in and opening an order from a notification.
apiInstance.instance.interceptors.response.use(undefined, async (error) => {
  if (error?.response?.status === 401) {
    await authStore.noteUnauthorized(error?.config?.headers);
  }
  if (error?.response?.status === 429) {
    const toast = await toastController.create({
      message: String(i18n.global.t("common.errors.rateLimited")),
      duration: 3500,
      color: "warning",
    });
    await toast.present();
  }
  return Promise.reject(error);
});

const authReady = authStore.initAuth();

// Before mount, so the alert tap that launched the app is not missed.
void initPushNotifications(router, async () => {
  await authReady;
  return { role: authStore.userRole };
});

const languageStore = useLanguageStore();
languageStore.initLanguage();

const themeStore = useThemeStore();
themeStore.initTheme();

const cartStore = useCartStore();
cartStore.loadCart();

async function openDeepLink(url: string) {
  const path = getTailorOrderPath(url) ?? getPaymentReturnPath(url);
  if (!path) return;
  await router.isReady();
  await router.push(path);
}

CapacitorApp.addListener("appUrlOpen", ({ url }) => void openDeepLink(url));

router.isReady().then(async () => {
  await authReady;
  // Settle a checkout that never reached the payment callback: the server
  // confirms it if Moyasar holds a paid payment, otherwise drops it.
  if (authStore.token && router.currentRoute.value.name !== "customer-checkout-verify") {
    await cartStore.reconcilePendingOrder();
  }
  app.mount("#app");
  const launchUrl = await CapacitorApp.getLaunchUrl();
  if (launchUrl) await openDeepLink(launchUrl.url);
});
