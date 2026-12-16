<template>
  <IonPage>
    <SecondaryHeader
      :title="$t('tailor.orderDetails.title')"
      default-href="/tailor/orders"
    />
    <IonContent class="ion-padding space-y-6">
      <div v-if="isLoading && !order" class="flex justify-center py-10">
        <IonSpinner name="crescent" />
      </div>
      <template v-else-if="order">
        <IonCard class="ion-padding">
          <div class="flex justify-between">
            <div>
              <p class="font-light">{{ $t("tailor.orderDetails.referenceLabel") }}</p>
              <p class="font-semibold text-lg">#{{ order.reference }}</p>
              <p class="mt-4 font-light">{{ $t("tailor.orderDetails.customerName") }}</p>
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p class="font-semibold">{{ order.customerName }}</p>
                <a
                  v-if="customerPhone"
                  :href="`tel:${customerPhone}`"
                  class="text-sm text-primary font-semibold underline"
                  dir="ltr"
                  @click.prevent="callCustomer(customerPhone)"
                >
                  {{ customerPhone }}
                </a>
              </div>
              <p class="mt-4 font-light">{{ formatDate(order.date) }}</p>
              <p class="mt-4 font-light">{{ $t("common.earning.label") }}</p>
              <p class="text-lg text-secondary font-semibold">
                {{ $t("common.currencies.sar") }} {{ order.myEarning ?? 0 }}
              </p>
              <p class="text-xs text-medium">
                {{ order.myEarningPaid ? $t("common.earning.paid") : $t("common.earning.pending") }}
              </p>
            </div>
            <div class="flex flex-col justify-between items-end">
              <QrcodeSvg
                :value="createTailorOrderDeepLink(order.reference)"
                :size="80"
                level="H"
                class="border border-black p-1 rounded-lg"
              />
              <StatusPill :status="order.status" />
            </div>
          </div>
        </IonCard>

        <!-- Waybill: printed and attached to the garment bag -->
        <IonButton
          v-if="isAssignedToMe"
          expand="block"
          fill="outline"
          class="mx-4"
          data-testid="open-waybill"
          @click="isWaybillOpen = true"
        >
          <ScrollText class="w-5 h-5 me-2" />
          {{ $t("waybill.open") }}
        </IonButton>
        <WaybillModal v-model:is-open="isWaybillOpen" :order-id="order.id" role="tailor" />

        <OrderTimeline v-if="order.history && order.history.length > 0" :history="order.history" />

        <IonCard color="transparent" class="ion-padding">
          <p>{{ $t("tailor.orderDetails.alterations.title") }}</p>
          <IonCard v-for="item in order.items" :key="item.id">
            <ModelSegmenter
              :image-url="item.imageFileUrl"
              :sections="item.sections.map((section) => section.coordinates)"
              fit="contain"
            />
            <div class="divide-y divide-border space-y-2">
              <div v-for="section in item.sections" :key="section.id" class="p-2">
                <TranslatedName :names="section" class="text-lg font-semibold" />
                <div v-for="alteration in section.alterations" :key="alteration.id" class="px-4">
                  <TranslatedName :names="alteration" class="font-semibold" />
                  <div class="grid grid-cols-2 gap-4">
                    <div v-for="information in alteration.informations" :key="information.id" class="col-span-1 px-4 py-2 bg-gray-100 rounded-lg">
                      <TranslatedName :names="information" />
                      <TranslatedName v-if="information.extraDetails" :names="information.extraDetails" />
                      <p v-else>{{ information.value }} {{ information.unit ? $t("common.units." + information.unit) : "" }}</p>
                    </div>
                  </div>
                  <AlterationCustomerNoteDisplay :alteration="alteration" />
                </div>
              </div>
            </div>
          </IonCard>
          <IonCard v-for="item in order.customItems" :key="item.id" class="space-y-2">
            <ModelSegmenter
              :image-url="item.imageFileUrl"
              :sections="[]"
              :points="item.alterations.flatMap((alteration) => alteration.customCoordinates)"
              fit="contain"
            />
            <div v-for="(alteration, index) in item.alterations" :key="alteration.id" class="px-4">
              <p class="font-semibold">{{ $t("customModel.point", { number: index + 1 }) }}</p>
              <TranslatedName :names="alteration" class="font-semibold" />
              <div class="grid grid-cols-2 gap-4">
                <div v-for="information in alteration.informations" :key="information.id" class="px-4 py-2 bg-gray-100 rounded-lg">
                  <TranslatedName :names="information" />
                  <p class="truncate">{{ information.value }} {{ information.unit ? $t("common.units." + information.unit) : "" }}</p>
                </div>
              </div>
              <AlterationCustomerNoteDisplay :alteration="alteration" />
            </div>
          </IonCard>
        </IonCard>

        <!-- Driver contact while the parcel is in transit to/from the tailor -->
        <div v-if="courierContact" class="px-4">
          <div
            class="p-4 rounded-3xl bg-item text-main border border-main/5 shadow-sm flex items-center justify-between gap-3"
          >
            <div class="min-w-0 flex items-center gap-3">
              <div
                class="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0"
              >
                <Truck class="w-5 h-5" />
              </div>
              <div class="min-w-0">
                <p class="text-xs text-medium">{{ $t("tailor.orderDetails.contact.courier") }}</p>
                <p class="font-bold truncate">{{ courierContact.name }}</p>
                <a
                  :href="`tel:${courierContact.phone}`"
                  class="text-sm text-primary font-semibold underline-offset-2 hover:underline"
                  dir="ltr"
                  @click.prevent="callContact(courierContact.phone)"
                >
                  {{ courierContact.phone }}
                </a>
              </div>
            </div>
            <IonButton
              shape="round"
              :aria-label="$t('tailor.orderDetails.contact.call')"
              @click="callContact(courierContact.phone)"
            >
              <IonIcon slot="icon-only" :icon="callOutline" />
            </IonButton>
          </div>
        </div>

        <!-- Chats: with the client, and with the driver once one is assigned -->
        <OrderChats v-if="order" :order-id="order.id" :channels="chatChannels" />

        <!-- Action Buttons based on New Flow -->
        <div class="space-y-3">
          <div class="grid grid-cols-2 gap-4" v-if="order.status === ORDER_STATUS.WAITING_FOR_TAILOR_ASSIGNMENT">
            <IonButton expand="block" color="danger" @click="declineOrder">{{ $t("tailor.orderDetails.declineOrder.buttonText") }}</IonButton>
            <IonButton expand="block" color="success" @click="acceptOrder">{{ $t("tailor.orderDetails.acceptOrder.buttonText") }}</IonButton>
          </div>

          <IonButton
            v-if="order.status === ORDER_STATUS.WAITING_FOR_DROPOFF_TO_TAILOR"
            expand="block"
            color="success"
            @click="confirmReceipt"
          >
            {{ $t("tailor.orderDetails.confirmReceiptFromCourier") }}
          </IonButton>

          <IonButton
            v-if="order.status === ORDER_STATUS.IN_PROGRESS"
            expand="block"
            color="secondary"
            @click="markReady"
          >
            {{ $t("tailor.orderDetails.markWorkAsReady") }}
          </IonButton>
        </div>
      </template>
    </IonContent>
  </IonPage>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { DisplayOrderDTO, ORDER_STATUS, OrderStatusType } from "@/integration/dtos";
import { useTailorOrdersStore } from "@/stores";
import { createTailorOrderDeepLink, formatDate, openExternalUrl } from "@/utils";
import { useToast, ChatChannel } from "@/composables";
import { useI18n } from "vue-i18n";
import { apiClient } from "@/integration/api";
import { useAuthStore } from "@/stores";
import { ModelSegmenter, TranslatedName, StatusPill, SecondaryHeader, OrderTimeline, OrderChats, WaybillModal, AlterationCustomerNoteDisplay } from "@/components";
import { ScrollText, Truck } from "lucide-vue-next";
import { IonButton, IonCard, IonContent, IonIcon, IonPage, IonSpinner, onIonViewWillEnter } from "@ionic/vue";
import { callOutline } from "ionicons/icons";
import { QrcodeSvg } from "qrcode.vue";
import { storeToRefs } from "pinia";

const props = defineProps<{
  orderId: string;
}>();

const { t } = useI18n();
const { showToast, dismissToast } = useToast();
const authStore = useAuthStore();
const router = useRouter();

const order = ref<DisplayOrderDTO>();

const isWaybillOpen = ref(false);
const isAssignedToMe = computed(
  () => !!authStore.userId && order.value?.assignedTailorId === authStore.userId,
);

/** Prefer the flat DTO field; fall back if the API still nests `customer.phone`. */
const customerPhone = computed(() => {
  const current = order.value as DisplayOrderDTO & {
    customer?: { phone?: string | null };
  };
  return current?.customerPhone || current?.customer?.phone || "";
});

const OUTBOUND_COURIER_STATUSES: OrderStatusType[] = [
  ORDER_STATUS.WAITING_FOR_DROPOFF_TO_TAILOR,
];
const RETURN_COURIER_STATUSES: OrderStatusType[] = [
  ORDER_STATUS.WAITING_FOR_PICKUP_FROM_TAILOR,
];

type CourierContact = { name: string; phone: string };

/** Driver to call while the parcel is arriving or being picked up. */
const courierContact = computed<CourierContact | null>(() => {
  const current = order.value;
  if (!current) return null;

  if (
    OUTBOUND_COURIER_STATUSES.includes(current.status) &&
    current.courierName &&
    current.courierPhone
  ) {
    return { name: current.courierName, phone: current.courierPhone };
  }
  if (
    RETURN_COURIER_STATUSES.includes(current.status) &&
    current.returnCourierName &&
    current.returnCourierPhone
  ) {
    return { name: current.returnCourierName, phone: current.returnCourierPhone };
  }
  return null;
});

const chatChannels = computed(() => {
  const channels: { channel: ChatChannel; label: string }[] = [
    { channel: "TAILOR", label: t("chat.channels.customer") },
  ];
  if (order.value?.assignedCourierId || order.value?.assignedReturnCourierId) {
    channels.push({ channel: "TAILOR_COURIER", label: t("chat.channels.courier") });
  }
  return channels;
});
const ordersStore = useTailorOrdersStore();
const { orders, isLoading } = storeToRefs(ordersStore);
const { fetchOrders } = ordersStore;

function callCustomer(phone: string) {
  void openExternalUrl(`tel:${phone}`);
}

function callContact(phone: string) {
  void openExternalUrl(`tel:${phone}`);
}

async function findOrderById() {
  // The notification can open this screen while the saved login is still loading.
  await authStore.initAuth();
  if (authStore.userRole !== "tailor") return;
  if (!props.orderId) {
    router.replace({ name: "tailor-orders" });
    return;
  }
  await fetchOrders();
  order.value = orders.value.find((o) => o.reference === props.orderId);
  // Signed in, but this order is not one this tailor is allowed to open.
  if (!order.value) {
    router.replace({ name: "tailor-orders" });
  }
}

async function acceptOrder() {
  try {
    if (!order.value) return;
    await apiClient.tailorControllerAcceptOrder(authStore.userId, order.value.id);
    await findOrderById();
    showToast({ message: t("tailor.orderDetails.acceptOrder.successMessage") });
  } catch (error) {
    showToast({ message: t("tailor.orderDetails.acceptOrder.errorMessage") });
  }
}

async function declineOrder() {
  try {
    if (!order.value) return;
    await apiClient.tailorControllerDeclineOrder(authStore.userId, order.value.id);
    showToast({ message: t("tailor.orderDetails.declineOrder.successMessage") });
    router.replace({ name: "tailor-orders" });
  } catch (error) {
    showToast({ message: t("tailor.orderDetails.declineOrder.errorMessage") });
  }
}

async function confirmReceipt() {
  try {
    if (!order.value) return;
    await apiClient.tailorControllerConfirmReceipt(authStore.userId, order.value.id);
    await findOrderById();
    showToast({ message: t("common.messages.confirmReceiptSuccess") });
  } catch (error) {
    showToast({ message: t("common.messages.confirmReceiptError"), color: "danger" });
  }
}

async function markReady() {
  try {
    if (!order.value) return;
    await apiClient.tailorControllerMarkReady(authStore.userId, order.value.id);
    await findOrderById();
    showToast({ message: t("common.messages.markReadySuccess") });
  } catch (error) {
    showToast({ message: t("common.messages.markReadyError"), color: "danger" });
  }
}

onIonViewWillEnter(async () => {
  await findOrderById();
});

// Ionic does not re-fire onIonViewWillEnter after Vite HMR; reload here too.
onMounted(async () => {
  if (!order.value) {
    await findOrderById();
  }
});

onBeforeUnmount(() => {
  dismissToast();
});
</script>
