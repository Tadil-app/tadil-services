<template>
  <div class="space-y-3 rounded-xl border border-border p-3 bg-item">
    <div>
      <p class="text-lg m-0">{{ $t("alterationForm.customerNote.title") }}</p>
      <p class="text-sm text-medium m-0">{{ $t("alterationForm.customerNote.hint") }}</p>
    </div>

    <IonSegment :model-value="mode" @ionChange="onModeChange">
      <IonSegmentButton value="text">
        <IonLabel>{{ $t("alterationForm.customerNote.textTab") }}</IonLabel>
      </IonSegmentButton>
      <IonSegmentButton value="voice">
        <IonLabel>{{ $t("alterationForm.customerNote.voiceTab") }}</IonLabel>
      </IonSegmentButton>
    </IonSegment>

    <div v-if="mode === 'text'" class="space-y-2">
      <textarea
        :value="note"
        rows="3"
        class="w-full border border-border rounded-lg px-4 py-3 focus:outline outline-primary transition-colors resize-none bg-background text-main"
        :placeholder="$t('alterationForm.customerNote.placeholder')"
        @input="onNoteInput"
      />
      <IonButton
        v-if="note"
        expand="block"
        fill="outline"
        color="danger"
        class="m-0"
        @click="clearNote"
      >
        {{ $t("alterationForm.customerNote.clearText") }}
      </IonButton>
    </div>

    <div v-else class="space-y-3" dir="ltr">
      <div v-if="isRecording" class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
          <span class="text-sm font-semibold text-main">{{ $t("chat.recording") }}</span>
        </div>
        <div class="flex items-center gap-2">
          <IonButton
            fill="clear"
            color="danger"
            shape="round"
            class="m-0"
            style="width: 36px; height: 36px"
            @click="cancelRecording"
          >
            <Trash2 class="h-5 w-5" slot="icon-only" />
          </IonButton>
          <IonButton
            color="primary"
            shape="round"
            size="small"
            class="m-0 shadow-md"
            style="--padding-start: 0; --padding-end: 0; width: 36px; height: 36px"
            @click="saveRecording"
          >
            <Check class="h-5 w-5" />
          </IonButton>
        </div>
      </div>

      <template v-else-if="previewSrc">
        <ChatVoicePlayer :src="previewSrc" :provided-duration="voice?.duration" />
        <div class="grid grid-cols-2 gap-2">
          <IonButton expand="block" fill="outline" color="danger" class="m-0" @click="removeVoice">
            {{ $t("alterationForm.customerNote.removeVoice") }}
          </IonButton>
          <IonButton expand="block" fill="outline" color="primary" class="m-0" @click="startRecording">
            {{ $t("alterationForm.customerNote.rerecord") }}
          </IonButton>
        </div>
      </template>

      <IonButton
        v-else
        expand="block"
        fill="outline"
        color="primary"
        class="m-0"
        @click="startRecording"
      >
        <Mic class="h-5 w-5 me-2" />
        {{ $t("alterationForm.customerNote.record") }}
      </IonButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { Check, Mic, Trash2 } from "lucide-vue-next";
import {
  IonButton,
  IonLabel,
  IonSegment,
  IonSegmentButton,
} from "@ionic/vue";
import { ChatVoicePlayer } from "@/components";
import { useVoiceRecorder } from "@/composables";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { v4 as uuidv4 } from "uuid";
import type { AlterationVoiceMessage } from "@/types/cart.types";

const props = defineProps<{
  note?: string;
  voice?: AlterationVoiceMessage;
}>();

const emit = defineEmits<{
  (e: "update:note", value: string | undefined): void;
  (e: "update:voice", value: AlterationVoiceMessage | undefined): void;
}>();

const mode = ref<"text" | "voice">(props.voice ? "voice" : "text");
const previewSrc = ref<string>();
const {
  isRecording,
  recordingDuration,
  startRecording,
  cancelRecording,
  stopAndGetBlob,
} = useVoiceRecorder();

const note = computed(() => props.note ?? "");
const voice = computed(() => props.voice);

async function refreshPreview() {
  if (previewSrc.value?.startsWith("blob:")) {
    URL.revokeObjectURL(previewSrc.value);
  }
  previewSrc.value = undefined;
  if (!props.voice) return;
  const { data } = await Filesystem.readFile({
    path: props.voice.path,
    directory: Directory.Data,
  });
  const response = await fetch(`data:${props.voice.mimeType};base64,${data}`);
  const blob = await response.blob();
  previewSrc.value = URL.createObjectURL(blob);
}

function onModeChange(event: CustomEvent) {
  const next = event.detail.value as "text" | "voice";
  mode.value = next;
  if (next === "text" && props.voice) {
    void removeVoice();
  }
  if (next === "voice" && props.note) {
    emit("update:note", undefined);
  }
}

function onNoteInput(event: Event) {
  const value = (event.target as HTMLTextAreaElement).value;
  emit("update:note", value.trim() ? value : undefined);
  if (value.trim() && props.voice) {
    void removeVoice();
  }
}

function clearNote() {
  emit("update:note", undefined);
}

async function saveRecording() {
  const audioBlob = await stopAndGetBlob();
  if (!audioBlob) return;
  const extension = audioBlob.type.split(/[;/]/)[1] || "aac";
  const path = `alteration-voice-${uuidv4()}.${extension}`;
  const mimeType = audioBlob.type || `audio/${extension}`;
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(audioBlob);
  });
  await Filesystem.writeFile({
    path,
    data: base64Data,
    directory: Directory.Data,
  });
  const previousPath = props.voice?.path;
  emit("update:voice", {
    path,
    mimeType,
    duration: recordingDuration.value,
  });
  emit("update:note", undefined);
  if (previousPath && previousPath !== path) {
    try {
      await Filesystem.deleteFile({ path: previousPath, directory: Directory.Data });
    } catch (e) {
      console.warn("Failed to delete previous alteration voice", previousPath, e);
    }
  }
}

async function removeVoice() {
  const path = props.voice?.path;
  emit("update:voice", undefined);
  if (!path) return;
  try {
    await Filesystem.deleteFile({ path, directory: Directory.Data });
  } catch (e) {
    console.warn("Failed to delete alteration voice", path, e);
  }
}

watch(
  () => props.voice?.path,
  () => {
    void refreshPreview();
  }
);

watch(
  () => [props.note, props.voice] as const,
  ([nextNote, nextVoice]) => {
    if (nextVoice) mode.value = "voice";
    else if (nextNote) mode.value = "text";
  }
);

onMounted(() => {
  void refreshPreview();
});

onUnmounted(() => {
  if (previewSrc.value?.startsWith("blob:")) {
    URL.revokeObjectURL(previewSrc.value);
  }
});
</script>
