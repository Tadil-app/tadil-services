<template>
  <div class="flex flex-wrap gap-3 items-end bg-card p-4 rounded-lg border shadow-sm">
    <div class="space-y-1.5 flex-1 min-w-[12rem]">
      <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("orderNotifications.filters.search") }}</label>
      <TextInput
        v-model="filters.search"
        class="w-full"
        :placeholder="$t('orderNotifications.filters.searchPlaceholder')"
      />
    </div>

    <div class="space-y-1.5 min-w-[10rem] flex-1">
      <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("orderNotifications.filters.request") }}</label>
      <SelectMenu v-model="filters.event" :options="eventOptions" class="w-full" />
    </div>

    <div class="space-y-1.5 min-w-[10rem] flex-1">
      <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("orderNotifications.filters.reaction") }}</label>
      <SelectMenu v-model="filters.reaction" :options="reactionOptions" class="w-full" />
    </div>

    <div class="space-y-1.5 min-w-[10rem] flex-1">
      <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("orders.filters.status") }}</label>
      <SelectMenu v-model="filters.status" :options="statusOptions" class="w-full" />
    </div>

    <div v-if="showTailorFilter" class="space-y-1.5 min-w-[12rem] flex-1">
      <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("orders.filters.tailor") }}</label>
      <SearchableSelect
        v-model="filters.tailorId"
        class="w-full"
        :options="tailorOptions"
        :selected-label="tailorLabel"
        :is-loading="tailorLoading"
        placeholder="orders.filters.allTailors"
        clear-label="orders.filters.allTailors"
        @search="$emit('search:tailor', $event)"
        @selected="$emit('selected:tailor', $event)"
      />
    </div>

    <div v-if="showCourierFilter" class="space-y-1.5 min-w-[12rem] flex-1">
      <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("orders.filters.courier") }}</label>
      <SearchableSelect
        v-model="filters.courierId"
        class="w-full"
        :options="courierOptions"
        :selected-label="courierLabel"
        :is-loading="courierLoading"
        placeholder="orders.filters.allCouriers"
        clear-label="orders.filters.allCouriers"
        @search="$emit('search:courier', $event)"
        @selected="$emit('selected:courier', $event)"
      />
    </div>

    <div class="space-y-1.5 shrink-0">
      <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("orders.filters.dateFrom") }}</label>
      <TextInput v-model="filters.dateFrom" type="date" class="w-36" />
    </div>

    <div class="space-y-1.5 shrink-0">
      <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("orders.filters.dateTo") }}</label>
      <TextInput v-model="filters.dateTo" type="date" class="w-36" />
    </div>

    <Button variant="outline" class="shrink-0" @click="resetFilters">
      {{ $t("orders.buttons.reset") }}
    </Button>
  </div>
</template>

<script setup lang="ts">
import { SelectMenu, SearchableSelect, TextInput, Button } from "@/components";

export interface OrderNotificationsFilterState {
  search: string;
  event: string;
  reaction: string;
  status: string;
  tailorId: string;
  courierId: string;
  dateFrom: string;
  dateTo: string;
}

const filters = defineModel<OrderNotificationsFilterState>({ required: true });

defineProps<{
  eventOptions: { key: string; label: string }[];
  reactionOptions: { key: string; label: string }[];
  statusOptions: { key: string; label: string }[];
  tailorOptions: { key: string; label: string }[];
  courierOptions: { key: string; label: string }[];
  tailorLabel: string;
  courierLabel: string;
  tailorLoading: boolean;
  courierLoading: boolean;
  showTailorFilter?: boolean;
  showCourierFilter?: boolean;
}>();

const emit = defineEmits<{
  (e: "search:tailor", value: string): void;
  (e: "search:courier", value: string): void;
  (e: "selected:tailor", value: { key: string; label: string }): void;
  (e: "selected:courier", value: { key: string; label: string }): void;
  (e: "reset"): void;
}>();

const resetFilters = () => {
  filters.value = {
    search: "",
    event: "all",
    reaction: "all",
    status: "all",
    tailorId: "",
    courierId: "",
    dateFrom: "",
    dateTo: "",
  };
  emit("reset");
};
</script>
