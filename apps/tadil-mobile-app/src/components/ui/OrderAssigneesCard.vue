<template>
  <IonCard class="ion-padding space-y-4" data-testid="order-assignees-card">
    <div
      class="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/10 text-primary font-bold"
    >
      <Truck class="w-5 h-5 shrink-0" />
      <span>{{ $t("customer.orderDetails.contact.team") }}</span>
    </div>

    <div class="relative">
      <div
        v-if="people.length > 1"
        class="absolute top-6 bottom-6 start-[15px] border-s-2 border-dashed border-primary/30"
        aria-hidden="true"
      />
      <div
        v-for="person in people"
        :key="person.role"
        class="relative flex gap-3 py-2"
        :data-testid="`order-contact-${person.role}`"
      >
        <div
          class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10"
          :class="
            person.isActive
              ? 'bg-primary text-white'
              : 'bg-item border-2 border-primary/30 text-primary'
          "
        >
          <Scissors v-if="person.role === 'tailor'" class="w-4 h-4" />
          <Truck v-else class="w-4 h-4" />
        </div>

        <div
          class="flex-1 min-w-0 rounded-2xl p-3 border"
          :class="person.isActive ? 'border-primary bg-primary/5' : 'border-border'"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-semibold uppercase tracking-wide text-medium">
              {{ $t(`customer.orderDetails.contact.${person.role}`) }}
            </p>
            <span
              v-if="person.isActive"
              class="px-2 py-0.5 rounded-full bg-primary text-white text-[10px] font-bold uppercase"
            >
              {{ $t("customer.orderDetails.contact.current") }}
            </span>
          </div>

          <p class="mt-1 font-bold truncate">{{ person.name }}</p>

          <a
            :href="`tel:${person.phone}`"
            class="mt-1 inline-block text-sm text-primary font-semibold underline"
            dir="ltr"
            @click.prevent="emit('call', person.phone)"
          >
            {{ person.phone }}
          </a>

          <IonButton
            class="mt-3"
            expand="block"
            size="small"
            :fill="person.isActive ? 'solid' : 'outline'"
            @click="emit('call', person.phone)"
          >
            <Phone class="w-4 h-4 me-2" />
            {{ $t("customer.orderDetails.contact.call") }}
          </IonButton>
        </div>
      </div>
    </div>
  </IonCard>
</template>

<script setup lang="ts">
import { IonButton, IonCard } from "@ionic/vue";
import { Phone, Scissors, Truck } from "lucide-vue-next";

export type OrderAssigneeRole = "pickupCourier" | "tailor" | "returnCourier";

export type OrderAssignee = {
  role: OrderAssigneeRole;
  name: string;
  phone: string;
  isActive?: boolean;
};

defineProps<{
  people: OrderAssignee[];
}>();

const emit = defineEmits<{
  call: [phone: string];
}>();
</script>
