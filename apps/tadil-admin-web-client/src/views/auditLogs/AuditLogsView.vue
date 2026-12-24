<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold tracking-tight">{{ $t("audit.title") }}</h1>
      <p class="text-muted-foreground">{{ $t("audit.subtitle") }}</p>
    </div>

    <div class="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4 shadow-sm">
      <div class="min-w-[14rem] flex-1 space-y-1.5">
        <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("audit.search") }}</label>
        <TextInput v-model="filters.search" class="w-full" :placeholder="$t('audit.searchPlaceholder')" />
      </div>
      <div class="min-w-[10rem] flex-1 space-y-1.5">
        <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("audit.action") }}</label>
        <SelectMenu v-model="filters.action" :options="actionOptions" class="w-full" />
      </div>
      <div class="min-w-[12rem] flex-1 space-y-1.5">
        <label for="audit-table" class="text-xs font-medium uppercase text-muted-foreground">{{ $t("audit.table") }}</label>
        <!-- Native select: the list is longer than SelectMenu can show. -->
        <select
          id="audit-table"
          v-model="filters.table"
          class="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option v-for="option in tableOptions" :key="option.key" :value="option.key">{{ option.label }}</option>
        </select>
      </div>
      <div class="shrink-0 space-y-1.5">
        <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("audit.dateFrom") }}</label>
        <TextInput v-model="filters.dateFrom" type="date" class="w-36" />
      </div>
      <div class="shrink-0 space-y-1.5">
        <label class="text-xs font-medium uppercase text-muted-foreground">{{ $t("audit.dateTo") }}</label>
        <TextInput v-model="filters.dateTo" type="date" class="w-36" />
      </div>
      <Button variant="outline" class="shrink-0" @click="reset">{{ $t("audit.reset") }}</Button>
    </div>

    <button
      v-if="filters.pinned"
      type="button"
      class="inline-flex items-center gap-2 rounded-full border bg-primary/10 px-3 py-1 text-sm text-primary"
      :title="$t('audit.removeFilter')"
      @click="filters.pinned = null"
    >
      {{ pinnedLabel }}
      <X class="h-3.5 w-3.5" />
    </button>

    <div
      v-if="errorMessage"
      role="alert"
      class="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      {{ errorMessage }}
    </div>

    <div v-if="isLoading && !logs.length" class="rounded-lg border bg-card px-6 py-12 text-center text-muted-foreground">
      <Loader2 class="mx-auto mb-2 h-6 w-6 animate-spin" />
      {{ $t("audit.loading") }}
    </div>
    <div
      v-else-if="!logs.length && !errorMessage"
      class="rounded-lg border bg-card px-6 py-12 text-center text-muted-foreground"
    >
      {{ $t("audit.empty") }}
    </div>

    <div
      v-else-if="logs.length"
      class="overflow-x-auto rounded-lg border bg-card shadow-sm transition-opacity"
      :class="{ 'opacity-60': isLoading }"
    >
      <table class="w-full text-sm">
        <thead class="border-b bg-muted/30 text-xs uppercase text-muted-foreground">
          <tr>
            <th class="w-10 px-2 py-3"><span class="sr-only">{{ $t("audit.details") }}</span></th>
            <th class="px-3 py-3 text-start font-medium">{{ $t("audit.date") }}</th>
            <th class="px-3 py-3 text-start font-medium">{{ $t("audit.action") }}</th>
            <th class="px-3 py-3 text-start font-medium">{{ $t("audit.table") }}</th>
            <th class="px-3 py-3 text-start font-medium">{{ $t("audit.record") }}</th>
            <th class="px-3 py-3 text-start font-medium">{{ $t("audit.author") }}</th>
          </tr>
        </thead>
        <tbody class="divide-y">
          <template v-for="log in logs" :key="log.id">
            <tr class="cursor-pointer hover:bg-muted/30" @click="toggle(log.id)">
              <td class="px-2 py-3 text-center">
                <button
                  type="button"
                  :aria-label="$t('audit.details')"
                  :aria-expanded="openId === log.id"
                  @click.stop="toggle(log.id)"
                >
                  <ChevronDown class="h-4 w-4 transition-transform" :class="{ 'rotate-180': openId === log.id }" />
                </button>
              </td>
              <td class="whitespace-nowrap px-3 py-3 text-muted-foreground">{{ formatDate(log.at) }}</td>
              <td class="px-3 py-3">
                <span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium" :class="ACTION_CLASSES[log.action]">
                  {{ $t("audit.actions." + log.action) }}
                </span>
              </td>
              <td class="px-3 py-3">{{ labelOf("tables", log.table) }}</td>
              <td class="max-w-[16rem] truncate px-3 py-3" :title="log.entityId ?? ''">
                <span class="font-medium">{{ recordLabel(log) }}</span>
              </td>
              <td class="px-3 py-3">
                <div>{{ log.actorName || $t("audit.system") }}</div>
                <div class="text-xs text-muted-foreground">
                  {{
                    [log.actorType && labelOf("actorTypes", log.actorType), log.source && labelOf("sources", log.source)]
                      .filter(Boolean)
                      .join(" · ")
                  }}
                </div>
              </td>
            </tr>
            <tr v-if="openId === log.id" class="bg-muted/20">
              <td colspan="6" class="space-y-4 px-5 py-4">
                <div class="flex flex-wrap gap-2">
                  <Button v-if="log.entityId" variant="outline" size="sm" @click="pin('entityId', log)">
                    {{ $t("audit.recordHistory") }}
                  </Button>
                  <Button v-if="log.actorId" variant="outline" size="sm" @click="pin('actorId', log)">
                    {{ $t("audit.authorHistory") }}
                  </Button>
                  <Button v-if="log.requestId" variant="outline" size="sm" @click="pin('requestId', log)">
                    {{ $t("audit.sameRequest") }}
                  </Button>
                </div>
                <table class="w-full table-fixed text-xs" dir="ltr">
                  <thead class="text-muted-foreground">
                    <tr>
                      <th class="w-1/5 py-2 pe-4 text-start font-medium">{{ $t("audit.field") }}</th>
                      <th v-if="log.before" class="py-2 pe-4 text-start font-medium">{{ $t("audit.before") }}</th>
                      <th v-if="log.after" class="py-2 text-start font-medium">{{ $t("audit.after") }}</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y">
                    <tr v-for="field in fieldsOf(log)" :key="field" class="align-top">
                      <td class="break-words py-2 pe-4 font-medium">{{ field }}</td>
                      <td v-if="log.before" class="py-2 pe-4">
                        <pre class="max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono" dir="auto">{{ formatValue(log.before[field]) }}</pre>
                      </td>
                      <td v-if="log.after" class="py-2">
                        <pre class="max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono" dir="auto">{{ formatValue(log.after[field]) }}</pre>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>

    <div v-if="nextCursor" class="text-center">
      <Button variant="outline" :disabled="isLoading" @click="load(true)">
        <Loader2 v-if="isLoading" class="animate-spin" />
        {{ $t("audit.loadMore") }}
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { isAxiosError } from "axios";
import { ChevronDown, Loader2, X } from "lucide-vue-next";
import { apiClient, type AuditLogDto } from "@/integration";
import { Button, SelectMenu, TextInput } from "@/components";
import { auditEn } from "@/i18n/audit-messages";

type PinnedKey = "entityId" | "actorId" | "requestId";

const PAGE_SIZE = 50;
const PERIOD_DAYS = 30;
/** Rows of one request are written together; bounding the period keeps it fast. */
const REQUEST_WINDOW_MS = 5 * 60_000;
const ACTION_CLASSES: Record<AuditLogDto["action"], string> = {
  INSERT: "bg-emerald-500/15 text-emerald-700",
  UPDATE: "bg-amber-500/15 text-amber-700",
  DELETE: "bg-rose-500/15 text-rose-700",
};

const { t, te, locale } = useI18n();

/** yyyy-mm-dd in local time, as expected by date inputs. */
const dayOf = (date: Date) =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const defaults = () => ({
  search: "",
  action: "all",
  table: "all",
  dateFrom: dayOf(new Date(Date.now() - PERIOD_DAYS * 24 * 60 * 60_000)),
  dateTo: dayOf(new Date()),
  pinned: null as { key: PinnedKey; value: string; label: string; at: string } | null,
});

const filters = ref(defaults());
const logs = ref<AuditLogDto[]>([]);
const nextCursor = ref<string | null>(null);
const openId = ref<string | null>(null);
const isLoading = ref(false);
const errorMessage = ref("");

const labelOf = (group: "tables" | "actorTypes" | "sources", key: string) =>
  te(`audit.${group}.${key}`) ? t(`audit.${group}.${key}`) : key;

const actionOptions = computed(() => [
  { key: "all", label: t("audit.allActions") },
  ...Object.keys(ACTION_CLASSES).map((key) => ({ key, label: t(`audit.actions.${key}`) })),
]);
const tableOptions = computed(() => [
  { key: "all", label: t("audit.allTables") },
  ...Object.keys(auditEn.tables).map((key) => ({ key, label: labelOf("tables", key) })),
]);
const pinnedLabel = computed(() => {
  const pinned = filters.value.pinned;
  if (!pinned) return "";
  if (pinned.key === "requestId") return t("audit.filterRequest");
  return t(pinned.key === "entityId" ? "audit.filterRecord" : "audit.filterAuthor", { value: pinned.label });
});

const recordLabel = (log: AuditLogDto) => log.entityLabel || log.entityId || "—";
const formatDate = (value: string) =>
  new Date(value).toLocaleString(locale.value, { dateStyle: "short", timeStyle: "medium" });
const formatValue = (value: unknown) =>
  value === null || value === undefined || value === ""
    ? "—"
    : typeof value === "object"
      ? JSON.stringify(value, null, 2)
      : String(value);
const fieldsOf = (log: AuditLogDto) => Object.keys(log.after ?? log.before ?? {});

const toggle = (id: string) => {
  openId.value = openId.value === id ? null : id;
};
const pin = (key: PinnedKey, log: AuditLogDto) => {
  const label = key === "actorId" ? log.actorName || log.actorId : recordLabel(log);
  filters.value = {
    ...filters.value,
    search: "",
    action: "all",
    table: "all",
    pinned: { key, value: log[key]!, label: label!, at: log.at },
  };
};
const reset = () => {
  filters.value = defaults();
};

function query() {
  const { search, action, table, dateFrom, dateTo, pinned } = filters.value;
  const window = pinned?.key === "requestId" ? new Date(pinned.at).getTime() : undefined;
  const iso = (value: number | string) => new Date(value).toISOString();
  return {
    search: search.trim() || undefined,
    action: action === "all" ? undefined : action,
    table: table === "all" ? undefined : table,
    ...(pinned && { [pinned.key]: pinned.value }),
    // Whole local days, whatever the server's time zone.
    dateFrom: window ? iso(window - REQUEST_WINDOW_MS) : dateFrom ? iso(`${dateFrom}T00:00:00`) : undefined,
    dateTo: window ? iso(window + REQUEST_WINDOW_MS) : dateTo ? iso(`${dateTo}T23:59:59.999`) : undefined,
    pageSize: PAGE_SIZE,
  };
}

let latest = 0;
async function load(more = false) {
  const request = ++latest;
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const { data } = await apiClient.auditLogsControllerSearch({
      ...query(),
      cursor: more ? (nextCursor.value ?? undefined) : undefined,
    });
    if (request !== latest) return;
    logs.value = more ? [...logs.value, ...data.data] : data.data;
    nextCursor.value = data.nextCursor;
    if (!more) openId.value = null;
  } catch (error) {
    if (request !== latest) return;
    if (!more) {
      logs.value = [];
      nextCursor.value = null;
    }
    errorMessage.value = t(isAxiosError(error) && error.response?.status === 408 ? "audit.tooBroad" : "audit.error");
  } finally {
    if (request === latest) isLoading.value = false;
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
watch(
  filters,
  () => {
    clearTimeout(timer);
    timer = setTimeout(() => load(), 300);
  },
  { deep: true }
);
onBeforeUnmount(() => clearTimeout(timer));
void load();
</script>
