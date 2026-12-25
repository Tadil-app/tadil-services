import { apiClient } from "@/integration/api";
import type {
  DisplayAlterationDTO,
  DisplayModelDTO,
  DisplayModelImageDTO,
  ModelCategory,
} from "@/integration/dtos";
import { withTtlCache } from "@/utils/ttlCache.util";
import { defineStore } from "pinia";

const CATALOG_TTL_MS = 5 * 60 * 1000;
const FEE_TTL_MS = 2 * 60 * 1000;

export const useCatalogStore = defineStore("catalog", () => {
  async function getModels(category?: ModelCategory) {
    const key = `catalog.models.${category ?? "all"}`;
    return withTtlCache(key, CATALOG_TTL_MS, async () => {
      const { data } = await apiClient.customerControllerGetModels(
        category ? { category } : {}
      );
      return data;
    });
  }

  async function getModelImages(modelId: string) {
    return withTtlCache(`catalog.images.${modelId}`, CATALOG_TTL_MS, async () => {
      const { data } = await apiClient.customerControllerGetModelImages(modelId);
      return data;
    });
  }

  async function getAlterations(sectionId?: string) {
    const key = `catalog.alterations.${sectionId ?? "all"}`;
    return withTtlCache(key, CATALOG_TTL_MS, async () => {
      const { data } = await apiClient.customerControllerGetAlterations(
        sectionId ? { sectionId } : undefined
      );
      return data;
    });
  }

  async function getDeliveryFee(itemsTotal: number) {
    return withTtlCache(`catalog.fee.${itemsTotal}`, FEE_TTL_MS, async () => {
      const { data } = await apiClient.customerControllerGetDeliveryFee({
        itemsTotal,
      });
      return data;
    });
  }

  return {
    getModels,
    getModelImages,
    getAlterations,
    getDeliveryFee,
  };
});

export type CatalogModels = DisplayModelDTO[];
export type CatalogImages = DisplayModelImageDTO[];
export type CatalogAlterations = DisplayAlterationDTO[];
