<template>
  <div class="sections-slider-root relative flex items-center bg-background px-2 py-2">
    <button
      v-if="!isBeginning"
      type="button"
      class="scroll-arrow absolute start-0 z-20 flex items-center bg-linear-to-r from-white via-white to-transparent pe-3 -ms-1"
      aria-label="Scroll to start"
      @click.stop="scrollToward('start')"
    >
      <ChevronLeft class="rtl:rotate-180" />
    </button>
    <button
      v-if="!isEnd"
      type="button"
      class="scroll-arrow absolute end-0 z-20 flex items-center bg-linear-to-l from-white via-white to-transparent ps-3 -me-1"
      aria-label="Scroll to end"
      @click.stop="scrollToward('end')"
    >
      <ChevronRight class="rtl:rotate-180" />
    </button>
    <div
      ref="scrollEl"
      class="sections-badge-bar flex gap-2 overflow-x-auto scrollbar-hide px-2"
      @scroll.passive="updateScrollEdges"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @pointerleave="onPointerUp"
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

const dragging = ref(false);
let dragStartX = 0;
let dragStartScroll = 0;
let moved = false;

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

  if (isRtl) {
    isBeginning.value = firstRect.right <= containerRect.right + 2;
    isEnd.value = lastRect.left >= containerRect.left - 2;
  } else {
    isBeginning.value = firstRect.left >= containerRect.left - 2;
    isEnd.value = lastRect.right <= containerRect.right + 2;
  }
};

const scrollToward = (direction: "start" | "end") => {
  const el = scrollEl.value;
  if (!el) return;

  const amount = Math.max(140, Math.round(el.clientWidth * 0.7));
  const isRtl = getComputedStyle(el).direction === "rtl";
  const delta =
    direction === "start"
      ? isRtl
        ? amount
        : -amount
      : isRtl
        ? -amount
        : amount;

  el.scrollBy({ left: delta, behavior: "smooth" });
  // Smooth scroll updates edges asynchronously.
  window.setTimeout(updateScrollEdges, 320);
};

const refresh = async () => {
  await nextTick();
  updateScrollEdges();
};

const onPointerDown = (event: PointerEvent) => {
  const el = scrollEl.value;
  if (!el || event.button !== 0) return;
  dragging.value = true;
  moved = false;
  dragStartX = event.clientX;
  dragStartScroll = el.scrollLeft;
  el.setPointerCapture?.(event.pointerId);
};

const onPointerMove = (event: PointerEvent) => {
  const el = scrollEl.value;
  if (!dragging.value || !el) return;
  const delta = event.clientX - dragStartX;
  if (Math.abs(delta) > 4) moved = true;
  el.scrollLeft = dragStartScroll - delta;
  updateScrollEdges();
};

const onPointerUp = (event: PointerEvent) => {
  const el = scrollEl.value;
  if (!dragging.value) return;
  dragging.value = false;
  el?.releasePointerCapture?.(event.pointerId);
  if (moved) {
    const blockClick = (clickEvent: Event) => {
      clickEvent.stopPropagation();
      clickEvent.preventDefault();
      el?.removeEventListener("click", blockClick, true);
    };
    el?.addEventListener("click", blockClick, true);
  }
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
.sections-slider-root {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
  box-sizing: border-box;
}

.scroll-arrow {
  height: 100%;
  border: 0;
  padding-block: 0;
  background-color: transparent;
  color: inherit;
  cursor: pointer;
}

.sections-badge-bar {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  touch-action: pan-x;
  -webkit-overflow-scrolling: touch;
  cursor: grab;
}

.sections-badge-bar:active {
  cursor: grabbing;
}

.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>
