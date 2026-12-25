export enum InformationType {
  Text = "text",
  Number = "number",
  SelectMenu = "select_menu",
  Checkbox = "checkbox",
}

export enum ModelCategory {
  All = "all",
  Men = "men",
  Women = "women",
  Kids = "kids",
}
export const ORDER_STATUS = {
  PENDING: "pending",
  WAITING_FOR_TAILOR_ASSIGNMENT: "waitingForTailorAssignement",
  WAITING_FOR_COURIER_ASSIGNMENT: "waitingForCourierAssignement",
  WAITING_FOR_PICKUP_FROM_CUSTOMER: "waitingForPickupFromCustomer",
  WAITING_FOR_DROPOFF_TO_TAILOR: "waitingForDropoffToTailor",
  IN_PROGRESS: "inProgress",
  WAITING_FOR_RETURN_COURIER_ASSIGNMENT: "waitingForReturnCourierAssignement",
  WAITING_FOR_PICKUP_FROM_TAILOR: "waitingForPickupFromTailor",
  WAITING_FOR_DROPOFF_TO_CUSTOMER: "waitingForDropoffToCustomer",
  DONE: "done",
};
export type OrderStatusType = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export interface DisplayModelDTO {
  id: string;
  englishName: string;
  arabicName: string;
  hindiName: string;
  urduName: string;
  bengaliName: string;
  category: ModelCategory;
  thumbnailImageUrl?: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface DisplaySectionDTO {
  id: string;
  englishName: string;
  arabicName: string;
  hindiName: string;
  urduName: string;
  bengaliName: string;
  coordinates: Point[];
}

export interface DisplayModelImageDTO {
  id: string;
  imageUrl: string;
  sections: DisplaySectionDTO[];
}

export interface DisplayExtraDTO {
  id: string;
  englishName: string;
  arabicName: string;
  urduName: string;
  hindiName: string;
  bengaliName: string;
  price: number;
}

export interface DisplayInformationDTO {
  id: string;
  englishName: string;
  arabicName: string;
  hindiName: string;
  urduName: string;
  bengaliName: string;
  isRequired: boolean;
  type: InformationType;
  extras: DisplayExtraDTO[];
  unit?: string;
  value?: string;
  extraDetails?: DisplayExtraDTO;
}

export interface DisplayAlterationDTO {
  id: string;
  englishName: string;
  arabicName: string;
  urduName: string;
  hindiName: string;
  bengaliName: string;
  price: number;
  informations: DisplayInformationDTO[];
}

export interface DisplayOrderDtoPoint {
  x: number;
  y: number;
}

export interface DisplayItemInformationDTO {
  id: string;
  englishName: string;
  arabicName: string;
  urduName: string;
  hindiName: string;
  bengaliName: string;
  type: object;
  unit: string;
  value: string;
  extraDetails?: DisplayExtraDTO;
}

export interface DisplayItemAlterationDTO {
  id: string;
  englishName: string;
  arabicName: string;
  urduName: string;
  hindiName: string;
  bengaliName: string;
  price: number;
  customCoordinates: DisplayOrderDtoPoint[];
  informations: DisplayItemInformationDTO[];
  customerNote?: string | null;
  customerVoiceMessageUrl?: string | null;
}

export interface DisplayOrderItemSectionDTO {
  id: string;
  englishName: string;
  arabicName: string;
  urduName: string;
  hindiName: string;
  bengaliName: string;
  coordinates: DisplayOrderDtoPoint[];
  alterations: DisplayItemAlterationDTO[];
}

export interface DisplayOrderItemDTO {
  id: string;
  englishName: string;
  arabicName: string;
  urduName: string;
  hindiName: string;
  bengaliName: string;
  imageFileUrl: string;
  price: number;
  sections: DisplayOrderItemSectionDTO[];
}

export interface DisplayCustomOrderItemDTO {
  id: string;
  price: number;
  imageFileUrl: string;
  alterations: DisplayItemAlterationDTO[];
}

export interface OrderStatusHistoryDTO {
  status: OrderStatusType;
  timestamp: string;
}

export interface DisplayOrderDTO {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone?: string | null;
  reference: string;
  date: string;
  /** What the customer pays: the items plus deliveryFee. */
  totalPrice: number;
  /** Transportation fee, in SAR (0 when delivery is free). */
  deliveryFee?: number;
  /** Tailor/driver orders only: the logged-in user's share of this order, in SAR. */
  myEarning?: number;
  /** True once that share has been added to their wallet. */
  myEarningPaid?: boolean;
  status: OrderStatusType;
  assignedTailorId?: string;
  assignedCourierId?: string;
  assignedReturnCourierId?: string;
  items: DisplayOrderItemDTO[];
  customItems: DisplayCustomOrderItemDTO[];
  address?: DisplayAddressDto;
  /** Assigned tailor (customer + courier order views). */
  tailorName?: string | null;
  tailorPhone?: string | null;
  tailorAddress?: DisplayAddressDto | null;
  /** Outbound courier (customer → tailor). */
  courierName?: string | null;
  courierPhone?: string | null;
  /** Return courier (tailor → customer). */
  returnCourierName?: string | null;
  returnCourierPhone?: string | null;
  history: OrderStatusHistoryDTO[];
  /** Présent seulement pour les numéros de revue App Store. */
  cashOnDelivery?: boolean;
}

export interface CreateOrderDto {
  addressId: string;
  items: any[];
  customItems: any[];
  /** Client checkout attempt. A retry with the same key returns the same order. */
  checkoutKey?: string;
}

export interface RegisterDeviceDto {
  /** Firebase Cloud Messaging registration token */
  token: string;
  platform: "ios" | "android";
  locale?: "ar" | "en" | "ur" | "hi" | "bn";
}

export interface ConfirmPaymentDto {
  paymentId: string;
  /** Optional: the payment metadata carries the order id. */
  orderId?: string;
}

export interface ConfirmPaymentResultDto {
  orderId: string;
  reference: string;
}

export interface ReconcilePendingOrderResultDto {
  /** `pending`: a payment is still processing or needs review; the order was kept. */
  status: "confirmed" | "abandoned" | "pending" | "missing";
}

export interface RequestPayoutDto {
  amount: number;
}

export interface LoginDto {
  phone: string;
}

export interface CompleteProfileDto {
  phone: string;
  firstName: string;
  lastName: string;
}

export interface UpdateProfileDto {
  firstName?: string;
  lastName?: string;
  email?: string;
}

export interface CreateAddressDto {
  cityId?: number;
  cityNameAr: string;
  cityNameEn: string;
  cityNameBn: string;
  cityNameHi: string;
  cityNameUr: string;
  districtId?: string;
  districtNameAr?: string;
  districtNameEn?: string;
  districtNameBn?: string;
  districtNameHi?: string;
  districtNameUr?: string;
  street?: string;
  streetAr?: string;
  streetEn?: string;
  streetBn?: string;
  streetHi?: string;
  streetUr?: string;
  latitude?: number;
  longitude?: number;
}

export interface UpdateAddressDto {
  cityId?: number;
  cityNameAr?: string;
  cityNameEn?: string;
  cityNameBn?: string;
  cityNameHi?: string;
  cityNameUr?: string;
  districtId?: string;
  districtNameAr?: string;
  districtNameEn?: string;
  districtNameBn?: string;
  districtNameHi?: string;
  districtNameUr?: string;
  street?: string;
  streetAr?: string;
  streetEn?: string;
  streetBn?: string;
  streetHi?: string;
  streetUr?: string;
  latitude?: number;
  longitude?: number;
}

export interface DisplayAddressDto {
  id: string;
  cityId?: number | null;
  cityNameAr: string;
  cityNameEn: string;
  cityNameBn: string;
  cityNameHi: string;
  cityNameUr: string;
  districtId?: string | null;
  districtNameAr?: string;
  districtNameEn?: string;
  districtNameBn?: string;
  districtNameHi?: string;
  districtNameUr?: string;
  street?: string;
  streetAr?: string;
  streetEn?: string;
  streetBn?: string;
  streetHi?: string;
  streetUr?: string;
  latitude?: number | null;
  longitude?: number | null;
  userId: string;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: "tailor" | "customer" | "courier";
  email?: string;
  addresses?: DisplayAddressDto[];
  coverages?: Array<{
    cityId?: number;
    cityNameAr?: string;
    cityNameEn?: string;
    cityNameBn?: string;
    cityNameHi?: string;
    cityNameUr?: string;
    districtId?: string | null;
    districtNameAr?: string;
    districtNameEn?: string;
    districtNameBn?: string;
    districtNameHi?: string;
    districtNameUr?: string;
  }>;
}

export interface AuthResponseDto {
  status: "authenticated" | "signup_required" | "pending" | "rejected";
  token?: string;
  user?: User;
  message?: string;
}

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

export interface DisplayDistrictDTO {
  id: string;
  cityId: number;
  arabicName: string;
  englishName: string;
  bengaliName: string;
  hindiName: string;
  urduName: string;
}

export interface DisplayBoundaryDTO {
  type: "Polygon" | "MultiPolygon";
  coordinates: number[][][] | number[][][][];
}

export interface ShippingLabelItemDTO {
  name: string;
  details: string;
  price: number;
}

/** Links to the printable order waybill; valid for a short time. */
export interface WaybillLinkDTO {
  viewUrl: string;
  printUrl: string;
  expiresInMinutes: number;
}

export interface ShippingLabelDTO {
  orderId: string;
  orderReference: string;
  orderDate: string;
  totalPrice: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  tailorName?: string;
  tailorPhone?: string;
  tailorAddress?: string;
  items: ShippingLabelItemDTO[];
}
