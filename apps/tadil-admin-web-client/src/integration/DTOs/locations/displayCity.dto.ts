export interface DisplayCityDTO {
  id: number;
  regionId: number;
  arabicName: string;
  englishName: string;
  bengaliName: string;
  hindiName: string;
  urduName: string;
  lat: number | null;
  lng: number | null;
  isServiceable: boolean;
}
