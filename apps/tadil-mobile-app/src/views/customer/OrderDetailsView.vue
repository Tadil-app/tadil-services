<template>
  <IonPage>
    <SecondaryHeader
      :title="$t('customer.ordersHistory.title')"
      default-href="/customer/orders"
    />
    <IonContent class="ion-padding space-y-6">
      <div v-if="isLoading" class="flex justify-center py-10">
        <IonSpinner name="crescent" />
      </div>
      <template v-else-if="order">
        <IonCard class="ion-padding">
          <div class="flex justify-between">
            <div>
              <p class="font-light">{{ $t("tailor.orderDetails.referenceLabel") }}</p>
              <p class="font-semibold text-lg">#{{ order.reference }}</p>
              <p class="mt-4 font-light">{{ formatDate(order.date) }}</p>
              <p class="text-lg text-secondary font-semibold">
                {{ $t("common.currencies.sar") }} {{ order.totalPrice }}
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

        <OrderTimeline v-if="order.history && order.history.length > 0" :history="order.history" />

        <IonCard color="transparent" class="ion-padding">
          <p>{{ $t("tailor.orderDetails.alterations.title") }}</p>
          <IonCard v-for="item in order.items" :key="item.id" class="m-0 mb-4 overflow-hidden">
            <ModelSegmenter
              :image-url="item.imageFileUrl"
              :sections="item.sections.map((section) => section.coordinates)"
              fit="contain"
            />
            <div class="divide-y divide-border space-y-2 p-2">
              <div v-for="section in item.sections" :key="section.id" class="py-2">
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
              <div class="font-semibold text-secondary text-lg p-2">
                {{ $t("common.price") }}: {{ item.price }} {{ $t("common.currencies.sar") }}
              </div>
            </div>
          </IonCard>
          <IonCard v-for="item in order.customItems" :key="item.id" class="m-0 mb-4 overflow-hidden space-y-2">
            <ModelSegmenter
              :image-url="item.imageFileUrl"
              :sections="[]"
              :points="item.alterations.flatMap((alteration) => alteration.customCoordinates)"
              fit="contain"
            />
            <div v-for="(alteration, index) in item.alterations" :key="alteration.id" class="px-4 py-2">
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
            <div class="border-t border-border font-semibold text-secondary text-lg p-2">
              {{ $t("common.price") }}: {{ item.price }} {{ $t("common.currencies.sar") }}
            </div>
          </IonCard>
        </IonCard>

        <!-- Contact + chat: contact sits immediately above the chat title -->
        <div v-if="contactPerson || hasAnyChat" class="px-4 pb-10 space-y-4">
          <div
            v-if="contactPerson"
            data-testid="order-contact-card"
            class="p-4 rounded-3xl bg-item text-main border border-main/5 shadow-sm flex items-center justify-between gap-3"
          >
            <div class="min-w-0 flex items-center gap-3">
              <div
                class="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0"
              >
                <Scissors v-if="contactPerson.role === 'tailor'" class="w-5 h-5" />
                <Truck v-else class="w-5 h-5" />
              </div>
              <div class="min-w-0">
                <p class="text-xs text-medium">
                  {{
                    contactPerson.role === "tailor"
                      ? $t("customer.orderDetails.contact.tailor")
                      : $t("customer.orderDetails.contact.courier")
                  }}
                </p>
                <p class="font-bold truncate">{{ contactPerson.name }}</p>
                <a
                  :href="`tel:${contactPerson.phone}`"
                  class="text-sm text-primary font-semibold underline-offset-2 hover:underline"
                  dir="ltr"
                  @click.prevent="callContact(contactPerson.phone)"
                >
                  {{ contactPerson.phone }}
                </a>
              </div>
            </div>
            <IonButton
              shape="round"
              :aria-label="$t('customer.orderDetails.contact.call')"
              @click="callContact(contactPerson.phone)"
            >
              <IonIcon slot="icon-only" :icon="callOutline" />
            </IonButton>
          </div>

          <template v-if="hasAnyChat">
            <h3 class="text-lg font-bold px-2 text-main">{{ $t('chat.title') }}</h3>

            <IonSegment
              v-if="showChatSegment"
              v-model="selectedChatChannel"
              class="bg-item rounded-2xl p-1 border border-main/5"
            >
              <IonSegmentButton value="TAILOR" class="rounded-xl">
                <IonLabel>{{ $t('chat.channels.tailor') }}</IonLabel>
              </IonSegmentButton>
              <IonSegmentButton value="COURIER" class="rounded-xl">
                <IonLabel>{{ $t('chat.channels.courier') }}</IonLabel>
              </IonSegmentButton>
            </IonSegment>

            <div
              v-if="activeChatChannel"
              class="h-125 border border-main/5 rounded-3xl overflow-hidden shadow-sm bg-item"
            >
              <Chat :key="order.id + activeChatChannel" :order-id="order.id" :channel="activeChatChannel" />
            </div>
          </template>
        </div>

        <!-- Action Button: Confirm Receipt from Return Courier -->
        <div v-if="order.status === ORDER_STATUS.WAITING_FOR_DROPOFF_TO_CUSTOMER" class="pt-4">
          <IonButton expand="block" color="success" @click="confirmReceipt" :disabled="isActionLoading">
            <IonSpinner v-if="isActionLoading" name="crescent" />
            <span v-else>{{ $t("customer.orderDetails.confirmReceipt") }}</span>
          </IonButton>
        </div>
      </template>
    </IonContent>
  </IonPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { DisplayOrderDTO, ORDER_STATUS, OrderStatusType } from "@/integration/dtos";
import { useCustomerOrdersStore } from "@/stores";
import { createTailorOrderDeepLink, formatDate, openExternalUrl } from "@/utils";
import { useToast } from "@/composables";
import { useI18n } from "vue-i18n";
import { apiClient } from "@/integration/api";
import { ModelSegmenter, TranslatedName, StatusPill, SecondaryHeader, OrderTimeline, Chat, AlterationCustomerNoteDisplay } from "@/components";
import {
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonButton,
  IonCard,
  IonContent,
  IonPage,
  IonSpinner,
  IonIcon,
  onIonViewWillEnter,
} from "@ionic/vue";
import { callOutline } from "ionicons/icons";
import { Scissors, Truck } from "lucide-vue-next";
import { QrcodeSvg } from "qrcode.vue";
import { storeToRefs } from "pinia";

const props = defineProps<{
  orderId: string;
}>();

const selectedChatChannel = ref<'TAILOR' | 'COURIER'>('TAILOR');

const { t } = useI18n();
const { showToast } = useToast();
const router = useRouter();

const order = ref<DisplayOrderDTO>();
const isActionLoading = ref(false);
const ordersStore = useCustomerOrdersStore();
const { orders, isLoading } = storeToRefs(ordersStore);
const { fetchOrders } = ordersStore;

const OUTBOUND_COURIER_STATUSES: OrderStatusType[] = [
  ORDER_STATUS.WAITING_FOR_PICKUP_FROM_CUSTOMER,
  ORDER_STATUS.WAITING_FOR_DROPOFF_TO_TAILOR,
];
const RETURN_COURIER_STATUSES: OrderStatusType[] = [
  ORDER_STATUS.WAITING_FOR_PICKUP_FROM_TAILOR,
  ORDER_STATUS.WAITING_FOR_DROPOFF_TO_CUSTOMER,
];
const TAILOR_CONTACT_STATUSES: OrderStatusType[] = [
  ORDER_STATUS.WAITING_FOR_COURIER_ASSIGNMENT,
  ORDER_STATUS.IN_PROGRESS,
  ORDER_STATUS.WAITING_FOR_RETURN_COURIER_ASSIGNMENT,
];

type ContactPerson = {
  role: "tailor" | "courier";
  name: string;
  phone: string;
};

/** Who the customer can call right now: driver during transit, tailor while in the workshop. */
const contactPerson = computed<ContactPerson | null>(() => {
  const current = order.value;
  if (!current) return null;

  if (OUTBOUND_COURIER_STATUSES.includes(current.status) && current.courierName && current.courierPhone) {
    return { role: "courier", name: current.courierName, phone: current.courierPhone };
  }
  if (
    RETURN_COURIER_STATUSES.includes(current.status) &&
    current.returnCourierName &&
    current.returnCourierPhone
  ) {
    return { role: "courier", name: current.returnCourierName, phone: current.returnCourierPhone };
  }
  if (TAILOR_CONTACT_STATUSES.includes(current.status) && current.tailorName && current.tailorPhone) {
    return { role: "tailor", name: current.tailorName, phone: current.tailorPhone };
  }
  return null;
});

function callContact(phone: string) {
  void openExternalUrl(`tel:${phone}`);
}

const hasTailorChat = computed(() => !!order.value?.assignedTailorId);
const hasCourierChat = computed(
  () => !!(order.value?.assignedCourierId || order.value?.assignedReturnCourierId),
);
const hasAnyChat = computed(() => hasTailorChat.value || hasCourierChat.value);
const showChatSegment = computed(() => hasTailorChat.value && hasCourierChat.value);
const activeChatChannel = computed<'TAILOR' | 'COURIER' | null>(() => {
  if (hasTailorChat.value && hasCourierChat.value) return selectedChatChannel.value;
  if (hasTailorChat.value) return 'TAILOR';
  if (hasCourierChat.value) return 'COURIER';
  return null;
});

watch(order, () => {
  if (hasTailorChat.value && !hasCourierChat.value) {
    selectedChatChannel.value = 'TAILOR';
  } else if (hasCourierChat.value && !hasTailorChat.value) {
    selectedChatChannel.value = 'COURIER';
  }
});

async function findOrderById() {
  if (!props.orderId) {
    router.replace({ name: "customer-orders-history" });
    return;
  }
  await fetchOrders();
  order.value = orders.value.find((o) => o.reference === props.orderId);
  if (!order.value) {
    router.replace({ name: "customer-orders-history" });
    return;
  }
}

async function confirmReceipt() {
  if (!order.value) return;
  isActionLoading.value = true;
  try {
    await apiClient.customerControllerConfirmReceipt(order.value.id);
    await findOrderById();
    showToast({ message: t("common.messages.confirmReceiptSuccess") });
  } catch (error) {
    console.error("Failed to confirm receipt", error);
    showToast({ message: t("common.messages.confirmReceiptError"), color: "danger" });
  } finally {
    isActionLoading.value = false;
  }
}

onIonViewWillEnter(async () => {
  await findOrderById();
});
</script>
