<template>
  <div
    v-if="alteration.customerNote || alteration.customerVoiceMessageUrl"
    class="mt-3 space-y-2 rounded-xl border border-main/10 bg-item p-3"
  >
    <p class="m-0 text-sm font-semibold text-main">
      {{ $t("alterationForm.customerNote.listen") }}
    </p>
    <p v-if="alteration.customerNote" class="m-0 text-sm text-main whitespace-pre-wrap">
      {{ alteration.customerNote }}
    </p>
    <ChatVoicePlayer
      v-if="alteration.customerVoiceMessageUrl"
      :src="alteration.customerVoiceMessageUrl"
    />
  </div>
</template>

<script setup lang="ts">
import { ChatVoicePlayer } from "@/components/chat";
import type { DisplayItemAlterationDTO } from "@/integration/dtos";

defineProps<{
  alteration: DisplayItemAlterationDTO;
}>();
</script>
