export type OrderRequestReaction = "accepted" | "refused" | "no_reaction";
export type OrderRequestEvent =
  | "tailor.orderAvailable"
  | "courier.pickupAvailable"
  | "courier.returnAvailable";

export interface OrderRequestRecipientDTO {
  userId: string;
  firstName: string;
  lastName: string;
  phone: string;
  deviceCount: number;
  pushSent: boolean;
  sentAt: string | null;
  reaction: OrderRequestReaction;
}

export interface OrderRequestWaveDTO {
  id: string;
  event: OrderRequestEvent | string;
  role: "tailor" | "courier" | string;
  sentAt: string;
  recipientsRecorded: boolean;
  acceptedCount: number;
  refusedCount: number;
  noReactionCount: number;
  recipients: OrderRequestRecipientDTO[];
}

export interface OrderRequestNotificationDTO {
  id: string;
  reference: string;
  date: string;
  status: string;
  customerName: string;
  cityNameAr?: string;
  cityNameEn?: string;
  cityNameBn?: string;
  cityNameHi?: string;
  cityNameUr?: string;
  districtNameAr?: string;
  districtNameEn?: string;
  districtNameBn?: string;
  districtNameHi?: string;
  districtNameUr?: string;
  acceptedCount: number;
  refusedCount: number;
  noReactionCount: number;
  waves: OrderRequestWaveDTO[];
}

export interface PaginatedOrderRequestNotificationsDto {
  data: OrderRequestNotificationDTO[];
  total: number;
  page: number;
  pageSize: number;
}
