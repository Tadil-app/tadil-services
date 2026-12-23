<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold tracking-tight">{{ $t("orderNotifications.title") }}</h1>
      <p class="text-muted-foreground">{{ $t("orderNotifications.subtitle") }}</p>
    </div>

    <OrderNotificationsFilters
      v-model="filters"
      :event-options="eventOptions"
      :reaction-options="reactionOptions"
      :status-options="statusOptions"
      :tailor-options="tailorOptions"
      :courier-options="courierOptions"
      :tailor-label="selectedLabels.tailor"
      :courier-label="selectedLabels.courier"
      :tailor-loading="lookupLoading.tailor"
      :courier-loading="lookupLoading.courier"
      :show-tailor-filter="can('tailors.read')"
      :show-courier-filter="can('couriers.read')"
      @search:tailor="searchTailors"
      @search:courier="searchCouriers"
      @selected:tailor="selectedLabels.tailor = $event.label"
      @selected:courier="selectedLabels.courier = $event.label"
      @reset="onResetFilters"
    />

    <div v-if="isLoading" class="rounded-lg border bg-card px-6 py-12 text-center text-muted-foreground">
      <Loader2 class="mx-auto mb-2 h-6 w-6 animate-spin" />
      {{ $t("common.loading") }}
    </div>

    <div v-else-if="orders.length === 0" class="rounded-lg border bg-card px-6 py-12 text-center text-muted-foreground">
      {{ $t("orderNotifications.empty") }}
    </div>

    <div v-else class="space-y-4">
      <article
        v-for="order in orders"
        :key="order.id"
        class="overflow-hidden rounded-xl border bg-card shadow-sm"
      >
        <header class="flex flex-wrap items-start justify-between gap-4 border-b bg-muted/30 px-5 py-4">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-lg font-semibold">#{{ order.reference }}</h2>
              <span
                class="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                :class="statusClasses(order.status)"
              >
                {{ $t("orderStatus." + order.status) }}
              </span>
            </div>
            <p class="text-sm text-muted-foreground">
              {{ order.customerName }}
              <span v-if="locationLabel(order)"> · {{ locationLabel(order) }}</span>
              · {{ formatDate(order.date) }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-700">
              {{ $t("orderNotifications.counts.accepted", { count: order.acceptedCount }) }}
            </span>
            <span class="rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-700">
              {{ $t("orderNotifications.counts.refused", { count: order.refusedCount }) }}
            </span>
            <span class="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-700">
              {{ $t("orderNotifications.counts.noReaction", { count: order.noReactionCount }) }}
            </span>
            <Button
              v-if="can('orders.read')"
              variant="ghost"
              size="sm"
              class="h-8 w-8 p-0"
              @click="openDetails(order.id)"
            >
              <Eye class="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        </header>

        <div class="divide-y">
          <section v-for="wave in order.waves" :key="wave.id" class="px-5 py-4">
            <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="font-medium">{{ $t("orderNotifications.events." + String(wave.event).replace(/\./g, "_")) }}</h3>
                <p class="text-xs text-muted-foreground">
                  {{ $t("orderNotifications.sentAt", { date: formatDate(wave.sentAt) }) }}
                  · {{ $t("orderNotifications.roles." + wave.role) }}
                </p>
              </div>
              <p v-if="!wave.recipientsRecorded" class="text-xs text-muted-foreground">
                {{ $t("orderNotifications.recipientsNotRecorded") }}
              </p>
            </div>

            <div v-if="wave.recipients.length === 0" class="text-sm text-muted-foreground">
              {{ $t("orderNotifications.noRecipients") }}
            </div>
            <div v-else class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead class="text-xs uppercase text-muted-foreground">
                  <tr>
                    <th class="py-2 pe-4 text-start font-medium">{{ $t("orderNotifications.table.worker") }}</th>
                    <th class="py-2 pe-4 text-start font-medium">{{ $t("orderNotifications.table.phone") }}</th>
                    <th class="py-2 pe-4 text-start font-medium">{{ $t("orderNotifications.table.push") }}</th>
                    <th class="py-2 text-start font-medium">{{ $t("orderNotifications.table.reaction") }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y">
                  <tr v-for="recipient in wave.recipients" :key="recipient.userId">
                    <td class="py-2 pe-4 font-medium">{{ recipient.firstName }} {{ recipient.lastName }}</td>
                    <td class="py-2 pe-4 text-muted-foreground">{{ recipient.phone || "—" }}</td>
                    <td class="py-2 pe-4">
                      {{
                        !wave.recipientsRecorded
                          ? "—"
                          : recipient.pushSent
                            ? $t("orderNotifications.push.sent")
                            : $t("orderNotifications.push.notSent")
                      }}
                    </td>
                    <td class="py-2">
                      <span
                        class="rounded-full px-2 py-0.5 text-xs font-medium"
                        :class="reactionClasses(recipient.reaction)"
                      >
                        {{ $t("orderNotifications.reactions." + recipient.reaction) }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </article>
    </div>

    <Pagination
      :page="page"
      :page-size="pageSize"
      :total="total"
      @update:page="onPageChange"
    />

    <OrderDetailsModal v-model="isDetailsOpen" :order-id="selectedOrderId" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Eye, Loader2 } from "lucide-vue-next";
import { apiClient, type DisplayUserDTO, type OrderRequestNotificationDTO } from "@/integration";
import { Button, Pagination } from "@/components";
import { can } from "@/auth";
import { useLocalizedCityComposable } from "@/composables";
import OrderDetailsModal from "@/views/orders/components/OrderDetailsModal.vue";
import OrderNotificationsFilters, {
  type OrderNotificationsFilterState,
} from "./components/OrderNotificationsFilters.vue";

const { t } = useI18n();
const { cityLabel, districtLabel } = useLocalizedCityComposable();

const orders = ref<OrderRequestNotificationDTO[]>([]);
const isLoading = ref(true);
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const isDetailsOpen = ref(false);
const selectedOrderId = ref<string | null>(null);

const filters = ref<OrderNotificationsFilterState>({
  search: "",
  event: "all",
  reaction: "all",
  status: "all",
  tailorId: "",
  courierId: "",
  dateFrom: "",
  dateTo: "",
});

const selectedLabels = reactive({ tailor: "", courier: "" });
const tailors = ref<DisplayUserDTO[]>([]);
const couriers = ref<DisplayUserDTO[]>([]);
const lookupLoading = reactive({ tailor: false, courier: false });
const LOOKUP_LIMIT = 20;

const eventOptions = computed(() => [
  { key: "all", label: t("orderNotifications.filters.allRequests") },
  { key: "tailor.orderAvailable", label: t("orderNotifications.events.tailor_orderAvailable") },
  { key: "courier.pickupAvailable", label: t("orderNotifications.events.courier_pickupAvailable") },
  { key: "courier.returnAvailable", label: t("orderNotifications.events.courier_returnAvailable") },
]);

const reactionOptions = computed(() => [
  { key: "all", label: t("orderNotifications.filters.allReactions") },
  { key: "accepted", label: t("orderNotifications.reactions.accepted") },
  { key: "refused", label: t("orderNotifications.reactions.refused") },
  { key: "no_reaction", label: t("orderNotifications.reactions.no_reaction") },
]);

const statusOptions = computed(() => [
  { key: "all", label: t("orders.filters.allStatuses") },
  { key: "waitingForTailorAssignement", label: t("orderStatus.waitingForTailorAssignement") },
  { key: "waitingForCourierAssignement", label: t("orderStatus.waitingForCourierAssignement") },
  { key: "waitingForPickupFromCustomer", label: t("orderStatus.waitingForPickupFromCustomer") },
  { key: "waitingForDropoffToTailor", label: t("orderStatus.waitingForDropoffToTailor") },
  { key: "inProgress", label: t("orderStatus.inProgress") },
  { key: "waitingForReturnCourierAssignement", label: t("orderStatus.waitingForReturnCourierAssignement") },
  { key: "waitingForPickupFromTailor", label: t("orderStatus.waitingForPickupFromTailor") },
  { key: "waitingForDropoffToCustomer", label: t("orderStatus.waitingForDropoffToCustomer") },
  { key: "done", label: t("orderStatus.done") },
]);

const userLabel = (user: DisplayUserDTO) => `${user.firstName} ${user.lastName}`;
const tailorOptions = computed(() => tailors.value.map((user) => ({ key: user.id, label: userLabel(user) })));
const courierOptions = computed(() => couriers.value.map((user) => ({ key: user.id, label: userLabel(user) })));

const searchTailors = async (search: string) => {
  if (!can("tailors.read")) return;
  lookupLoading.tailor = true;
  try {
    const res = await apiClient.tailorsControllerGetTailors({ search, pageSize: LOOKUP_LIMIT });
    tailors.value = res.data.data;
  } catch (error) {
    console.error("Failed to search tailors", error);
  } finally {
    lookupLoading.tailor = false;
  }
};

const searchCouriers = async (search: string) => {
  if (!can("couriers.read")) return;
  lookupLoading.courier = true;
  try {
    const res = await apiClient.couriersControllerGetCouriers({ search, pageSize: LOOKUP_LIMIT });
    couriers.value = res.data.data;
  } catch (error) {
    console.error("Failed to search couriers", error);
  } finally {
    lookupLoading.courier = false;
  }
};

const fetchOrders = async () => {
  isLoading.value = true;
  try {
    const query: Record<string, string | number> = { page: page.value, pageSize: pageSize.value };
    if (filters.value.search.trim()) query.search = filters.value.search.trim();
    if (filters.value.event !== "all") query.event = filters.value.event;
    if (filters.value.reaction !== "all") query.reaction = filters.value.reaction;
    if (filters.value.status !== "all") query.status = filters.value.status;
    if (filters.value.tailorId) query.tailorId = filters.value.tailorId;
    if (filters.value.courierId) query.courierId = filters.value.courierId;
    if (filters.value.dateFrom) query.dateFrom = filters.value.dateFrom;
    if (filters.value.dateTo) query.dateTo = filters.value.dateTo;

    const response = await apiClient.ordersControllerGetOrderRequestNotifications(query);
    orders.value = response.data.data;
    total.value = response.data.total;
  } catch (error) {
    console.error("Failed to fetch order notifications", error);
    orders.value = [];
    total.value = 0;
  } finally {
    isLoading.value = false;
  }
};

const onPageChange = (target: number) => {
  page.value = target;
  fetchOrders();
};

const onResetFilters = () => {
  selectedLabels.tailor = "";
  selectedLabels.courier = "";
};

const openDetails = (id: string) => {
  selectedOrderId.value = id;
  isDetailsOpen.value = true;
};

const locationLabel = (order: OrderRequestNotificationDTO) => {
  const city = cityLabel(order);
  const district = districtLabel(order);
  return [city, district].filter(Boolean).join(" · ");
};

const statusClasses = (status: string) => {
  switch (status) {
    case "done":
      return "text-green-700 bg-green-500/20 border-green-500/30";
    case "pending":
      return "text-amber-700 bg-amber-500/20 border-amber-500/30";
    case "inProgress":
      return "text-blue-700 bg-blue-500/20 border-blue-500/30";
    default:
      return "text-purple-700 bg-purple-500/20 border-purple-500/30";
  }
};

const reactionClasses = (reaction: string) => {
  if (reaction === "accepted") return "bg-emerald-500/15 text-emerald-700";
  if (reaction === "refused") return "bg-rose-500/15 text-rose-700";
  return "bg-amber-500/15 text-amber-700";
};

const formatDate = (dateStr: string) => new Date(dateStr).toLocaleString();

watch(
  filters,
  () => {
    page.value = 1;
    fetchOrders();
  },
  { deep: true }
);

onMounted(() => {
  fetchOrders();
});
</script>
