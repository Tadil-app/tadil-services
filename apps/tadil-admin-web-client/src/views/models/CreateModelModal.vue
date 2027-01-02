<template>
  <Button v-if="can('models.create')" variant="outline" class="w-full" @click="isOpen = true">
    {{ $t("models.addNewModelModal.title") }}
  </Button>
  <Modal v-model="isOpen" @close-modal="closeModal">
    <div class="max-w-[80vw] min-w-[300px] space-y-4">
      <h1 class="text-xl font-bold">
        {{ $t("models.addNewModelModal.title") }}
      </h1>
      <div class="space-y-2">
        <MultiLanguageNameForm ref="namesForm" v-model="newModel" />
        <div>
          <InputLabel for="category">{{
            $t("common.inputs.category.label")
          }}</InputLabel>
          <SelectMenu
            v-model="newModel.category"
            :options="categoryOptions"
            :placeholder="$t('common.inputs.category.placeholder')"
            :validationErrorMessage="categortErrorMessage"
            @update:model-value="validateCategory"
          />
        </div>
        <div class="space-y-1.5 flex flex-col">
          <InputLabel for="imageFile">
            {{ $t("common.inputs.imageFile.label") }}
          </InputLabel>
          <FileInput
            id="imageFile"
            v-model="newModel.files"
            accept=".jpg,.jpeg,.png,.svg"
            multiple
            :placeholder="$t('common.inputs.imageFile.placeholder')"
          />
        </div>
      </div>
      <div class="mt-2 flex justify-end gap-3 border-t border-border pt-4">
        <Button variant="outline" @click="closeModal">
          {{ $t("common.buttons.cancel") }}
        </Button>
        <Button :disabled="isSaving" @click="createModel">
          {{ $t("common.buttons.save") }}
        </Button>
      </div>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import {
  Button,
  Modal,
  useToast,
  InputLabel,
  FileInput,
  MultiLanguageNameForm,
  SelectMenu,
} from "@/components";
import { apiClient, type CreateModelDTO } from "@/integration";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { can } from "@/auth";
import { uploadModelImages } from "@/utils";

const { t } = useI18n();
const { openToast } = useToast();

const emit = defineEmits<{
  (e: "created:model"): void;
}>();

const isOpen = ref<boolean>();
const isSaving = ref(false);

const categoryOptions = computed(() => {
  return [
    { key: "all", label: t("common.inputs.category.options.all") },
    { key: "men", label: t("common.inputs.category.options.men") },
    { key: "women", label: t("common.inputs.category.options.women") },
    { key: "kids", label: t("common.inputs.category.options.kids") },
  ];
});

const newModel = ref<CreateModelDTO>({
  englishName: "",
  arabicName: "",
  hindiName: "",
  urduName: "",
  bengaliName: "",
  category: "all",
  files: [],
});
const categortErrorMessage = ref<string>("");
function validateCategory() {
  if (!newModel.value.category) {
    categortErrorMessage.value = t(
      "common.inputs.category.validation.required"
    );
    return false;
  }
  categortErrorMessage.value = "";
  return true;
}
const namesForm = ref<InstanceType<typeof MultiLanguageNameForm>>();

function selectedFiles(): File[] {
  const files = newModel.value.files;
  if (!files) return [];
  return Array.isArray(files) ? files : [files];
}

async function createModel() {
  if (!can("models.create") || isSaving.value) return;
  if (!namesForm.value) return;
  try {
    if (namesForm.value.validateForm() && validateCategory()) {
      isSaving.value = true;
      const files = selectedFiles();
      const created = await apiClient.modelsControllerCreateModel({
        englishName: newModel.value.englishName,
        arabicName: newModel.value.arabicName,
        hindiName: newModel.value.hindiName,
        urduName: newModel.value.urduName,
        bengaliName: newModel.value.bengaliName,
        category: newModel.value.category,
        files: [],
      });
      try {
        await uploadModelImages(created.data.id, files);
      } catch (error: any) {
        emit("created:model");
        openToast(
          t("models.images.upload.error"),
          error.response?.data?.message || undefined,
          undefined,
          "destructive"
        );
        closeModal();
        return;
      }
      openToast(t("models.addNewModelModal.success"));
      emit("created:model");
      closeModal();
      return;
    }
  } catch (error: any) {
    openToast(
      t("models.addNewModelModal.error"),
      error.response?.data?.message || undefined,
      undefined,
      "destructive"
    );
  } finally {
    isSaving.value = false;
  }
}

function resetForm() {
  newModel.value = {
    englishName: "",
    arabicName: "",
    hindiName: "",
    urduName: "",
    bengaliName: "",
    category: "",
    files: [],
  };
}

function closeModal() {
  resetForm();
  isOpen.value = false;
}
</script>
