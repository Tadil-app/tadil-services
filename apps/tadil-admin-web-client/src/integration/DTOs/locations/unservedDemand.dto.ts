export interface UnservedDemandRequestDTO {
  id: string;
  kind: 'order' | 'waitlist';
  reference?: string;
  createdAt: string;
  status?: string;
  totalPrice?: number;
  customerName?: string | null;
  phone?: string | null;
  cityId?: number | null;
  districtId?: string | null;
  cityNameEn?: string;
  cityNameAr?: string;
  districtNameEn?: string | null;
  districtNameAr?: string | null;
}

export interface UnservedCityDemandDTO {
  id: number;
  arabicName: string;
  englishName: string;
  bengaliName: string;
  hindiName: string;
  urduName: string;
  requestCount: number;
  requests: UnservedDemandRequestDTO[];
}

export interface UnservedDistrictDemandDTO {
  id: string;
  cityId: number;
  arabicName: string;
  englishName: string;
  bengaliName: string;
  hindiName: string;
  urduName: string;
  cityArabicName: string;
  cityEnglishName: string;
  cityBengaliName: string;
  cityHindiName: string;
  cityUrduName: string;
  requestCount: number;
  requests: UnservedDemandRequestDTO[];
}

export interface UnservedDemandDTO {
  cities: UnservedCityDemandDTO[];
  districts: UnservedDistrictDemandDTO[];
}
