<template>
  <Modal v-model="isOpen" class="w-[520px] max-w-[95vw]" @close-modal="closeModal">
    <div class="space-y-4">
      <h1 class="text-xl font-bold">{{ $t("orders.assignModal.title") }}</h1>
      <p class="text-sm text-muted-foreground">
        {{ $t("orders.assignModal.subtitle", { ref: selectedOrder?.reference }) }}
      </p>
      
      <div class="space-y-1.5">
        <InputLabel>{{ $t("orders.assignModal.selectLabel") }}</InputLabel>
        <SearchableSelect
          v-model="tailorToAssign"
          :options="tailorOptions"
          :selected-label="tailorLabel"
          :is-loading="isLoadingTailors"
          :clearable="false"
          placeholder="orders.assignModal.selectPlaceholder"
          @search="searchTailors"
          @selected="tailorLabel = $event.label"
        />
      </div>

      <div class="flex justify-end gap-3 pt-4">
        <Button variant="outline" @click="closeModal">{{ $t("common.buttons.cancel") }}</Button>
        <Button @click="handleAssign" :disabled="!tailorToAssign || isProcessing">
          <Loader2 v-if="isProcessing" class="h-4 w-4 animate-spin me-2" />
          {{ $t("orders.assignModal.submit") }}
        </Button>
      </div>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { Modal, Button, InputLabel, SearchableSelect } from "@/components";
import { Loader2 } from "lucide-vue-next";
import { apiClient, type DisplayOrderDTO } from "@/integration";
import { can } from "@/auth";
import { useLocalizedCityComposable } from "@/composables";

const isOpen = defineModel<boolean>();

const props = defineProps<{
  selectedOrder: DisplayOrderDTO | null;
}>();

const emit = defineEmits<{
  (e: "assigned"): void;
}>();

const { cityLabel } = useLocalizedCityComposable();

const tailorToAssign = ref("");
const tailorLabel = ref("");
const tailorOptions = ref<{ key: string; label: string }[]>([]);
const isLoadingTailors = ref(false);
const isProcessing = ref(false);

const closeModal = () => {
  isOpen.value = false;
  tailorToAssign.value = "";
  tailorLabel.value = "";
};

const searchTailors = async (search: string) => {
  if (!can("tailors.read")) return;
  isLoadingTailors.value = true;
  try {
    const res = await apiClient.tailorsControllerGetTailors({ search, pageSize: 20 });
    tailorOptions.value = res.data.data.map((user) => ({
      key: user.id,
      label: `${user.firstName} ${user.lastName} (${cityLabel(user) || "No City"})`,
    }));
  } catch (error) {
    console.error("Failed to search tailors", error);
  } finally {
    isLoadingTailors.value = false;
  }
};

const handleAssign = async () => {
  if (!can("orders.assign_tailor") || !can("tailors.read")) return;
  if (!props.selectedOrder || !tailorToAssign.value) return;
  isProcessing.value = true;
  try {
    await apiClient.ordersControllerAssignTailor(props.selectedOrder.id, tailorToAssign.value);
    emit("assigned");
    closeModal();
  } catch (error) {
    console.error("Failed to assign tailor", error);
  } finally {
    isProcessing.value = false;
  }
};
</script>
