import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { Preferences } from "@capacitor/preferences";
import { v4 as uuidv4 } from "uuid";
import type { DisplayModelDTO } from "@/integration/dtos";
import { calculateConfigurationPrice } from "@/utils";
import type {
  AlterationVoiceMessage,
  CartItem,
  CartItemConfiguration,
  SelectedAlteration,
} from "@/types/cart.types";
import { apiClient } from "@/integration/api";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { fileIdFromUrl } from "@/utils/media.util";

const CART_VOICE_PREFS_KEY = "cartVoiceMessage";

async function uploadLocalVoice(
  voice: AlterationVoiceMessage
): Promise<{ remoteUrl: string; path: string }> {
  const { data: base64Data } = await Filesystem.readFile({
    path: voice.path,
    directory: Directory.Data,
  });
  const blob = await (
    await fetch(`data:${voice.mimeType};base64,${base64Data}`)
  ).blob();
  const file = new File([blob], voice.path, {
    type: voice.mimeType || blob.type,
  });
  const { data: remoteUrl } = await apiClient.customerControllerUploadFile({ file });
  return { remoteUrl, path: voice.path };
}

async function mapAlterationForOrder(alt: SelectedAlteration) {
  let customerVoiceMessageFileId: string | undefined;
  let localVoicePath: string | undefined;
  if (alt.customerVoiceMessage) {
    const uploaded = await uploadLocalVoice(alt.customerVoiceMessage);
    customerVoiceMessageFileId = uploaded.remoteUrl;
    localVoicePath = uploaded.path;
  }
  return {
    payload: {
      id: uuidv4(),
      price: alt.price,
      englishName: alt.englishName,
      arabicName: alt.arabicName,
      urduName: alt.urduName,
      hindiName: alt.hindiName,
      bengaliName: alt.bengaliName,
      customerNote: alt.customerNote?.trim() || undefined,
      customerVoiceMessageFileId,
      customCoordinates: [] as { x: number; y: number }[],
      informations: alt.informations.map((info) => ({
        id: uuidv4(),
        englishName: info.englishName,
        arabicName: info.arabicName,
        urduName: info.urduName,
        hindiName: info.hindiName,
        bengaliName: info.bengaliName,
        value: info.value || "",
        unit: info.unit || "",
        type: info.type || "text",
        extraDetails: info.extraDetails,
      })),
    },
    localVoicePath,
  };
}

export const useCartStore = defineStore("cart", () => {
  const items = ref<CartItem[]>([]);

  const itemsCount = computed(() => items.value.length);

  const totalPrice = computed(() => {
    return items.value.reduce((total, item) => {
      return total + calculateConfigurationPrice(item.configuration);
    }, 0);
  });

  async function loadCart() {
    const { value } = await Preferences.get({ key: "cart" });
    if (value) {
      items.value = JSON.parse(value);
    }
    // Drop leftover order-level cart voice prefs from the previous feature.
    await Preferences.remove({ key: CART_VOICE_PREFS_KEY });
  }

  async function saveCart() {
    await Preferences.set({
      key: "cart",
      value: JSON.stringify(items.value),
    });
  }

  async function deleteLocalVoiceFile(path?: string) {
    if (!path) return;
    try {
      await Filesystem.deleteFile({ path, directory: Directory.Data });
    } catch (e) {
      console.warn("Failed to delete alteration voice file", path, e);
    }
  }

  function collectVoicePaths(configuration: CartItemConfiguration): string[] {
    return configuration.modelImages.flatMap((img) =>
      img.sections.flatMap((sec) =>
        sec.alterations
          .map((alt) => alt.customerVoiceMessage?.path)
          .filter((path): path is string => Boolean(path))
      )
    );
  }

  async function addItem(model: DisplayModelDTO, configuration: CartItemConfiguration) {
    items.value.push({
      id: uuidv4(),
      model,
      configuration,
    });
    await saveCart();
  }

  async function updateItem(id: string, configuration: CartItemConfiguration) {
    const index = items.value.findIndex((item) => item.id === id);
    if (index !== -1) {
      items.value[index].configuration = configuration;
      await saveCart();
    }
  }

  async function removeItem(id: string) {
    const item = items.value.find((entry) => entry.id === id);
    if (item) {
      await Promise.all(collectVoicePaths(item.configuration).map(deleteLocalVoiceFile));
    }
    items.value = items.value.filter((entry) => entry.id !== id);
    await saveCart();
  }

  async function clearCart() {
    const paths = items.value.flatMap((item) => collectVoicePaths(item.configuration));
    items.value = [];
    await saveCart();
    await Promise.all(paths.map(deleteLocalVoiceFile));
  }

  async function createOrder(addressId: string) {
    // 1. Process custom items and upload local images. Keep the remote URLs
    // on the cart so a retry does not need the local files again.
    const processedItems = await Promise.all(
      items.value.map(async (item) => {
        if (!item.model.id.startsWith("custom-")) {
          return { model: item.model, configuration: item.configuration };
        }

        const configuration = JSON.parse(
          JSON.stringify(item.configuration)
        ) as CartItemConfiguration;
        const model = JSON.parse(JSON.stringify(item.model)) as DisplayModelDTO;

        if (model.thumbnailImageUrl?.startsWith("file://")) {
          const path = model.thumbnailImageUrl.split("/").pop()!;
          const { data: base64Data } = await Filesystem.readFile({
            path,
            directory: Directory.Data,
          });
          const blob = await (await fetch(`data:image/jpeg;base64,${base64Data}`)).blob();
          const file = new File([blob], path, { type: blob.type });
          const { data: remoteUrl } = await apiClient.customerControllerUploadFile({ file });
          model.thumbnailImageUrl = remoteUrl;
          item.model.thumbnailImageUrl = remoteUrl;
        }

        await Promise.all(
          configuration.modelImages.map(async (img, index) => {
            if (img.imageUrl.startsWith("file://")) {
              const path = img.imageUrl.split("/").pop()!;
              const { data: base64Data } = await Filesystem.readFile({
                path,
                directory: Directory.Data,
              });
              const blob = await (await fetch(`data:image/jpeg;base64,${base64Data}`)).blob();
              const file = new File([blob], path, { type: blob.type });
              const { data: remoteUrl } = await apiClient.customerControllerUploadFile({ file });
              img.imageUrl = remoteUrl;
              item.configuration.modelImages[index].imageUrl = remoteUrl;
            }
          })
        );

        return { model, configuration };
      })
    );
    await saveCart();

    const predefinedItems = processedItems.filter(
      ({ model }) => !model.id.startsWith("custom-")
    );
    const customItems = processedItems.filter(({ model }) =>
      model.id.startsWith("custom-")
    );

    const predefinedPayload = await Promise.all(
      predefinedItems.map(async ({ model, configuration }) => {
        const sections = await Promise.all(
          configuration.modelImages.flatMap((img) =>
            img.sections.map(async (sec) => {
              const alterations = await Promise.all(
                sec.alterations.map(async (alt) => {
                  const mapped = await mapAlterationForOrder(alt);
                  return mapped.payload;
                })
              );
              return {
                id: uuidv4(),
                englishName: sec.englishName,
                arabicName: sec.arabicName,
                urduName: sec.urduName,
                hindiName: sec.hindiName,
                bengaliName: sec.bengaliName,
                imageFileId: fileIdFromUrl(img.imageUrl),
                coordinates: sec.coordinates,
                alterations,
              };
            })
          )
        );

        return {
          id: uuidv4(),
          price: calculateConfigurationPrice(configuration),
          englishName: model.englishName,
          arabicName: model.arabicName,
          urduName: model.urduName,
          hindiName: model.hindiName,
          bengaliName: model.bengaliName,
          imageFileId: fileIdFromUrl(model.thumbnailImageUrl),
          sections,
        };
      })
    );

    const customPayload = await Promise.all(
      customItems.map(async ({ model, configuration }) => {
        const alterations = await Promise.all(
          configuration.modelImages.flatMap((img) =>
            img.sections.flatMap((sec) =>
              sec.alterations.map(async (alt) => {
                const mapped = await mapAlterationForOrder(alt);
                return {
                  ...mapped.payload,
                  customCoordinates: sec.coordinates,
                };
              })
            )
          )
        );

        return {
          id: uuidv4(),
          price: calculateConfigurationPrice(configuration),
          imageFileId: fileIdFromUrl(model.thumbnailImageUrl),
          alterations,
        };
      })
    );

    const payload = {
      addressId,
      items: predefinedPayload,
      customItems: customPayload,
      checkoutKey: await getOrCreateCheckoutKey(),
    };

    const { data } = await apiClient.customerControllerCreateOrder(payload);
    return data;
  }

  function cartFingerprint(): string {
    return JSON.stringify(
      items.value.map((item) => [item.id, item.configuration])
    );
  }

  async function getOrCreateCheckoutKey(): Promise<string> {
    const fingerprint = cartFingerprint();
    const [{ value: key }, { value: storedFingerprint }] = await Promise.all([
      Preferences.get({ key: "checkoutKey" }),
      Preferences.get({ key: "checkoutFingerprint" }),
    ]);
    if (key && storedFingerprint === fingerprint) return key;

    const next = uuidv4();
    await Preferences.set({ key: "checkoutKey", value: next });
    await Preferences.set({ key: "checkoutFingerprint", value: fingerprint });
    return next;
  }

  async function clearCheckoutKey() {
    await Preferences.remove({ key: "checkoutKey" });
    await Preferences.remove({ key: "checkoutFingerprint" });
  }

  async function rememberPendingOrder(order: {
    id: string;
    reference: string;
    totalPrice: number;
  }) {
    await Preferences.set({ key: "pendingOrderId", value: order.id });
    await Preferences.set({ key: "pendingOrderReference", value: order.reference });
    await Preferences.set({
      key: "pendingOrderTotal",
      value: String(order.totalPrice),
    });
  }

  async function readPendingOrder(): Promise<{
    id: string;
    reference: string;
    totalPrice: number;
  } | null> {
    const [{ value: id }, { value: reference }, { value: totalPrice }] =
      await Promise.all([
        Preferences.get({ key: "pendingOrderId" }),
        Preferences.get({ key: "pendingOrderReference" }),
        Preferences.get({ key: "pendingOrderTotal" }),
      ]);
    if (!id) return null;
    return {
      id,
      reference: reference || "",
      totalPrice: Number(totalPrice || 0),
    };
  }

  async function clearPendingOrder() {
    await Preferences.remove({ key: "pendingOrderId" });
    await Preferences.remove({ key: "pendingOrderReference" });
    await Preferences.remove({ key: "pendingOrderTotal" });
    await clearCheckoutKey();
  }

  async function confirmPayment(paymentId: string, orderId?: string) {
    const { data } = await apiClient.customerControllerConfirmPayment({
      paymentId,
      orderId,
    });
    await clearPendingOrder();
    await clearCart();
    return data;
  }

  async function reconcilePendingOrder(): Promise<
    "confirmed" | "abandoned" | "pending" | "missing" | "none" | "error"
  > {
    const { value: orderId } = await Preferences.get({ key: "pendingOrderId" });
    if (!orderId) return "none";

    let status: "confirmed" | "abandoned" | "pending" | "missing";
    try {
      ({ data: { status } } = await apiClient.customerControllerReconcilePendingOrder(
        orderId
      ));
    } catch (error) {
      console.error("Failed to reconcile pending order", error);
      return "error";
    }

    if (status !== "pending") {
      await clearPendingOrder();
    }
    if (status === "confirmed") {
      await clearCart();
    }
    return status;
  }

  async function finishCashCheckout() {
    await clearPendingOrder();
    await clearCart();
  }

  return {
    items,
    itemsCount,
    totalPrice,
    loadCart,
    saveCart,
    addItem,
    updateItem,
    removeItem,
    clearCart,
    createOrder,
    confirmPayment,
    reconcilePendingOrder,
    rememberPendingOrder,
    readPendingOrder,
    finishCashCheckout,
    deleteLocalVoiceFile,
  };
});
