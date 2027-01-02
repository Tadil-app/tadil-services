<template>
  <div>
    <label v-if="can('models.update')"
      for="modelImage"
      class="border border-border rounded-md flex justify-center items-center h-40 w-40 bg-muted/70 hover:bg-muted cursor-pointer"
    >
      <Plus />
    </label>
    <input
      id="modelImage"
      type="file"
      accept=".jpg,.jpeg,.png,.svg"
      class="hidden"
      multiple
      :disabled="isUploading"
      @change="handleFileInputChange"
    />
  </div>
</template>

<script setup lang="ts">
import { useToast } from "@/components";
import { Plus } from "lucide-vue-next";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { can } from "@/auth";
import { uploadModelImages } from "@/utils";

const { t } = useI18n();
const { openToast } = useToast();

const props = defineProps<{
  modelId: string;
}>();

const emit = defineEmits<{
  (e: "updated:model-images"): void;
}>();

const isUploading = ref(false);

async function handleFileInputChange(event: Event) {
  if (!can("models.update") || isUploading.value) return;
  const target = event.target as HTMLInputElement;
  const files = Array.from(target.files ?? []);
  target.value = "";
  if (files.length < 1) {
    openToast(t("models.addNewModelModal.error.noFileSelected"));
    return;
  }
  isUploading.value = true;
  try {
    await uploadModelImages(props.modelId, files);
    openToast(t("models.images.upload.success"));
    emit("updated:model-images");
  } catch (error: any) {
    openToast(
      t("models.images.upload.error"),
      error.response?.data?.message || undefined,
      undefined,
      "destructive"
    );
    emit("updated:model-images");
  } finally {
    isUploading.value = false;
  }
}
</script>
