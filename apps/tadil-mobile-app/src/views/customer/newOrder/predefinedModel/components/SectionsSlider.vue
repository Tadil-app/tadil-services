<template>
  <div class="relative flex items-center w-full bg-background px-2 py-2">
    <div
      v-if="!isBeginning"
      class="absolute start-0 rtl:rotate-180 z-20 pointer-events-none bg-linear-to-r from-white to-transparent -m-2"
    >
      <ChevronLeft />
    </div>
    <div
      v-if="!isEnd"
      class="absolute end-0 rtl:rotate-180 z-20 pointer-events-none bg-linear-to-l from-white to-transparent -m-2"
    >
      <ChevronRight />
    </div>
    <div
      ref="scrollEl"
      class="sections-badge-bar flex gap-2 w-full overflow-x-auto scrollbar-hide px-2"
      @scroll.passive="updateScrollEdges"
    >
      <SectionsSliderItem
        v-for="section in sections"
        :key="section.id"
        :section="section"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { ChevronLeft, ChevronRight } from "lucide-vue-next";
import { DisplaySectionDTO } from "@/integration/dtos";
import SectionsSliderItem from "./SectionsSliderItem.vue";

const props = defineProps<{
  sections: DisplaySectionDTO[];
}>();

const scrollEl = ref<HTMLElement>();
const isBeginning = ref(true);
const isEnd = ref(true);
let resizeObserver: ResizeObserver | undefined;

const updateScrollEdges = () => {
  const el = scrollEl.value;
  if (!el) return;

  const maxScroll = el.scrollWidth - el.clientWidth;
  if (maxScroll <= 1) {
    isBeginning.value = true;
    isEnd.value = true;
    return;
  }

  const children = el.children;
  if (!children.length) {
    isBeginning.value = true;
    isEnd.value = true;
    return;
  }

  const containerRect = el.getBoundingClientRect();
  const firstRect = (children[0] as HTMLElement).getBoundingClientRect();
  const lastRect = (
    children[children.length - 1] as HTMLElement
  ).getBoundingClientRect();
  const isRtl = getComputedStyle(el).direction === "rtl";

  // Compare first/last chip to the visible box — reliable in LTR and RTL.
  if (isRtl) {
    isBeginning.value = firstRect.right <= containerRect.right + 2;
    isEnd.value = lastRect.left >= containerRect.left - 2;
  } else {
    isBeginning.value = firstRect.left >= containerRect.left - 2;
    isEnd.value = lastRect.right <= containerRect.right + 2;
  }
};

const refresh = async () => {
  await nextTick();
  updateScrollEdges();
};

watch(() => props.sections, refresh, { deep: true });

onMounted(() => {
  refresh();
  if (scrollEl.value && typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => updateScrollEdges());
    resizeObserver.observe(scrollEl.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});
</script>

<style scoped>
.sections-badge-bar {
  overscroll-behavior-x: contain;
  touch-action: pan-x;
  -webkit-overflow-scrolling: touch;
}

.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>
