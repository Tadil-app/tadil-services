export const ROLE = {
  TAILOR: 'tailor',
  CUSTOMER: 'customer',
  COURIER: 'courier',
} as const;
export type RoleType = (typeof ROLE)[keyof typeof ROLE];

/** Phone stored after a user deletes their own account. Not a dialable number. */
export const DELETED_ACCOUNT_PHONE_PREFIX = 'deleted-';

export function deletedAccountPhone(userId: string): string {
  return `${DELETED_ACCOUNT_PHONE_PREFIX}${userId}`;
}

export function isDeletedAccountPhone(phone: string | null | undefined): boolean {
  return !!phone?.startsWith(DELETED_ACCOUNT_PHONE_PREFIX);
}

export const LOGIN_REQUEST_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type LoginRequestStatusType =
  (typeof LOGIN_REQUEST_STATUS)[keyof typeof LOGIN_REQUEST_STATUS];

export interface Address {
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

/** One city, optionally narrowed to a district. districtId null = whole city. */
export interface WorkerCoverage {
  id: string;
  userId: string;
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
}

export type WorkerCoverageInput = {
  cityId?: number | null;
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
};

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: RoleType;
  email?: string;
  // null clears the column; undefined leaves it unchanged in updateUser.
  loginRequestStatus?: LoginRequestStatusType | null;
  loginToken?: string | null;
  addresses?: Address[];
  coverages?: WorkerCoverage[];

  walletBalance?: number;
  /** Tailor's own rate in %; null uses the global rate. */
  commissionRate?: number | null;
  sorting?: number;
}
