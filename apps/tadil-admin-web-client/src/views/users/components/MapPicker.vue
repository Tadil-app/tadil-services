<template>
  <div class="fixed inset-0 z-[60] flex flex-col bg-background">
    <div class="flex items-center justify-between gap-3 border-b px-4 py-3">
      <div>
        <h2 class="text-lg font-semibold">
          {{ $t("users.address.pickOnMap") }}
        </h2>
        <p class="text-sm text-muted-foreground">
          {{
            loadError
              ? $t("users.address.mapLoadError")
              : $t("users.address.mapHint")
          }}
        </p>
      </div>
      <div class="flex gap-2">
        <Button variant="outline" @click="emit('cancel')">
          {{ $t("common.buttons.cancel") }}
        </Button>
        <Button :disabled="!ready" @click="confirm">
          {{ $t("common.buttons.save") }}
        </Button>
      </div>
    </div>

    <div class="relative flex-1">
      <div ref="mapEl" class="absolute inset-0"></div>
      <div class="center-pin">📍</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from "@/components/ui/Button.vue";
import {
  isInsideBoundary,
  snapInsideBoundary,
  type BoundaryGeometry,
} from "@/utils/geofence.util";
import { loadGoogleMaps } from "@/utils/googleMaps.util";
import { useI18n } from "vue-i18n";
import { onBeforeUnmount, onMounted, reactive, ref } from "vue";

const props = defineProps<{
  center: { lat: number; lng: number };
  initial?: { lat: number; lng: number } | null;
  boundary?: BoundaryGeometry | null;
  zoom?: number;
}>();

const emit = defineEmits<{
  (e: "confirm", value: { lat: number; lng: number }): void;
  (e: "cancel"): void;
}>();

const { locale } = useI18n();

const mapEl = ref<HTMLDivElement | null>(null);
const ready = ref(false);
const loadError = ref(false);
let map: google.maps.Map | null = null;
let boundaryBounds: google.maps.LatLngBounds | null = null;
let resizeObserver: ResizeObserver | null = null;
// Guards against the programmatic snap pan re-triggering another snap.
let snapping = false;

const start = props.initial ?? props.center;
const picked = reactive({ lat: start.lat, lng: start.lng });

function resetView() {
  if (!map) return;
  if (props.initial) {
    map.setCenter(props.initial);
    map.setZoom(props.zoom ?? 13);
  } else if (boundaryBounds) {
    map.fitBounds(boundaryBounds, 24);
  } else {
    map.setCenter(props.center);
    map.setZoom(props.zoom ?? 13);
  }
}

onMounted(async () => {
  if (!mapEl.value) return;

  try {
    await loadGoogleMaps(locale.value);
  } catch (error) {
    console.error(error);
    loadError.value = true;
    return;
  }
  // The overlay may have closed while the script was loading.
  if (!mapEl.value) return;

  const { Map } = (await google.maps.importLibrary(
    "maps",
  )) as google.maps.MapsLibrary;

  map = new Map(mapEl.value, {
    center: start,
    zoom: props.zoom ?? 13,
    gestureHandling: "greedy",
    clickableIcons: false,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
  });

  if (props.boundary) {
    map.data.addGeoJson({
      type: "Feature",
      geometry: props.boundary,
      properties: {},
    });
    map.data.setStyle({
      strokeColor: "#2563eb",
      strokeWeight: 2,
      fillColor: "#2563eb",
      fillOpacity: 0.08,
      clickable: false,
    });
    boundaryBounds = new google.maps.LatLngBounds();
    map.data.forEach((f) =>
      f.getGeometry()?.forEachLatLng((ll) => boundaryBounds?.extend(ll)),
    );
  }

  resetView();

  map.addListener("center_changed", () => {
    const c = map?.getCenter();
    if (!c) return;
    picked.lat = c.lat();
    picked.lng = c.lng();
  });

  map.addListener("idle", () => {
    if (!map) return;
    if (props.boundary && !snapping) {
      const c = { lat: picked.lat, lng: picked.lng };
      if (!isInsideBoundary(c, props.boundary)) {
        snapping = true;
        map.panTo(snapInsideBoundary(c, props.boundary));
        return;
      }
    }
    snapping = false;
  });

  map.addListener("click", (e: google.maps.MapMouseEvent) => {
    if (e.latLng) map?.panTo(e.latLng);
  });

  // The map starts hidden/0-sized for a tick while the overlay mounts, so
  // the first fit uses the wrong size. Re-fit once it has real dimensions.
  resizeObserver = new ResizeObserver(() => {
    if (!mapEl.value || mapEl.value.clientHeight === 0) return;
    resetView();
    resizeObserver?.disconnect();
    resizeObserver = null;
  });
  resizeObserver.observe(mapEl.value);

  requestAnimationFrame(() => {
    resetView();
  });

  ready.value = true;
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (map) google.maps.event.clearInstanceListeners(map);
  map = null;
});

function confirm() {
  let { lat, lng } = picked;
  if (props.boundary) {
    ({ lat, lng } = snapInsideBoundary({ lat, lng }, props.boundary));
  }
  emit("confirm", {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  });
}
</script>

<style scoped>
.center-pin {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 1000;
  font-size: 2rem;
  line-height: 1;
  pointer-events: none;
  transform: translate(-50%, -100%);
}
</style>
