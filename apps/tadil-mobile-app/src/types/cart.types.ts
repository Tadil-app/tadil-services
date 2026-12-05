import type { DisplayModelDTO, Point, DisplayExtraDTO } from "@/integration/dtos";

export interface TranslatedNameObject {
  englishName: string;
  arabicName: string;
  hindiName: string;
  urduName: string;
  bengaliName: string;
}

export interface AlterationVoiceMessage {
  path: string;
  mimeType: string;
  duration: number;
}

export interface SelectedAlteration {
  alterationId: string;
  englishName: string;
  arabicName: string;
  hindiName: string;
  urduName: string;
  bengaliName: string;
  price: number;
  informations: {
    informationId: string;
    englishName: string;
    arabicName: string;
    hindiName: string;
    urduName: string;
    bengaliName: string;
    value?: string;
    unit?: string;
    type?: string;
    extraDetails?: DisplayExtraDTO;
  }[];
  /** Optional customer text note (mutually exclusive with voice in the UI). */
  customerNote?: string;
  /** Local voice file until checkout upload. */
  customerVoiceMessage?: AlterationVoiceMessage;
}

export interface SelectedSection {
  sectionId: string;
  englishName: string;
  arabicName: string;
  hindiName: string;
  urduName: string;
  bengaliName: string;
  coordinates: Point[];
  alterations: SelectedAlteration[];
}

export interface SelectedImage {
  modelImageId: string;
  imageUrl: string;
  sections: SelectedSection[];
}

export interface CartItemConfiguration {
  modelId: string;
  modelImages: SelectedImage[];
}

export type ModelItems = CartItemConfiguration;

export interface CartItem {
  id: string;
  model: DisplayModelDTO;
  configuration: CartItemConfiguration;
}
