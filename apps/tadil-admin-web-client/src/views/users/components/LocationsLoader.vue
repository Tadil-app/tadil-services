<template>
  <div
    role="status"
    class="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground"
  >
    <Loader2 class="h-4 w-4 animate-spin" />
    {{ $t("users.address.loading") }}
  </div>
</template>

<script setup lang="ts">
import { Loader2 } from "lucide-vue-next";
</script>
