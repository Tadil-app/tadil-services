<template>
  <IonPage>
    <IonHeader class="ion-no-border">
      <SecondaryHeader
        :title="$t('tailor.orders.title')"
        :subtitle="$t('tailor.orders.subtitle')"
        :show-back-button="false"
      />
      <div class="px-4 pb-2 bg-background">
        <div class="flex items-center">
          <QrCodeScanner :model-value="ordersSearchFilter" @update:model-value="handleScan" />
          <IonSearchbar
            show-clear-button="always"
            :placeholder="$t('tailor.orders.search')"
            v-model="ordersSearchFilter"
          />
        </div>
        <div
          class="flex overflow-x-auto pb-2 scrollbar-hide"
          dir="ltr"
        >
          <div
            v-for="status in orderStatus"
            :key="status"
            class="mx-1 px-4 py-2 text-sm rounded-xl border border-medium/20 text-medium whitespace-nowrap transition-colors active:scale-95"
            :class="{
              'bg-primary text-primary-contrast border-primary shadow-sm': status === selectedStatus,
            }"
            @click="selectedStatus = status"
          >
            {{ $t("orderStatus." + status) }}
          </div>
        </div>
      </div>
    </IonHeader>

    <IonContent>
      <IonRefresher slot="fixed" @ion-refresh="fetchOrders">
        <IonRefresherContent refreshing-spinner="bubbles" />
      </IonRefresher>
      <div class="px-2 space-y-2 mt-2">
        <OrderListItem
          v-if="!isLoading"
          v-for="order in filteredOrders"
          :key="order.reference"
          :reference="order.reference"
          :date="order.date"
          :total-price="order.myEarning ?? 0"
          :status="order.status"
          @click="
            router.push({
              name: 'tailor-orders-details',
              params: { orderId: order.reference },
            })
          "
        />
      </div>
    </IonContent>
  </IonPage>
</template>

<script setup lang="ts">
import QrCodeScanner from "@/components/ui/QrCodeScanner.vue";
import {
  IonContent,
  IonHeader,
  IonPage,
  IonSearchbar,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
} from "@ionic/vue";
import { computed, ref } from "vue";
import { useTailorOrdersStore } from "@/stores";
import { ORDER_STATUS } from "@/integration/dtos";
import { OrderListItem, SecondaryHeader } from "@/components";
import { useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { getTailorOrderPath } from "@/utils";

const router = useRouter();
const ordersStore = useTailorOrdersStore();
const { orders, isLoading } = storeToRefs(ordersStore);
const { fetchOrders } = ordersStore;

const ordersSearchFilter = ref("");

function handleScan(value: string | undefined) {
  if (!value) return;
  // QR code on older labels: a tadil:// link to the order.
  const path = getTailorOrderPath(value);
  if (path) return router.push(path);
  // Barcode on the waybill: the plain order number.
  const reference = value.trim();
  const match = orders.value.find((o) => o.reference.toLowerCase() === reference.toLowerCase());
  if (match) return router.push(`/tailor/orders/${encodeURIComponent(match.reference)}`);
  ordersSearchFilter.value = reference;
}

const orderStatus = [
  "all",
  ORDER_STATUS.WAITING_FOR_TAILOR_ASSIGNMENT,
  ORDER_STATUS.WAITING_FOR_DROPOFF_TO_TAILOR,
  ORDER_STATUS.IN_PROGRESS,
  ORDER_STATUS.DONE,
];
const selectedStatus = ref("all");

const filteredOrders = computed(() => {
  const q = ordersSearchFilter.value.toLocaleLowerCase();
  return orders.value.filter((order) => {
    const matchesSearch = order.reference.toLocaleLowerCase().includes(q);
    const matchesStatus =
      selectedStatus.value === "all" || order.status === selectedStatus.value;
    return matchesSearch && matchesStatus;
  });
});

onIonViewWillEnter(() => {
  fetchOrders();
});
</script>

<style scoped>
.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>
