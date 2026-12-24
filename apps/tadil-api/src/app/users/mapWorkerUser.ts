import { primaryAddress } from '@tadil-users';
import type { DisplayUserDTO } from './dtos';

type AddressRow = {
  id: string;
  cityId: number | null;
  cityNameAr: string;
  cityNameEn: string;
  cityNameBn: string;
  cityNameHi: string;
  cityNameUr: string;
  districtId: string | null;
  districtNameAr: string | null;
  districtNameEn: string | null;
  districtNameBn: string | null;
  districtNameHi: string | null;
  districtNameUr: string | null;
  street: string | null;
  streetAr: string | null;
  streetEn: string | null;
  streetBn: string | null;
  streetHi: string | null;
  streetUr: string | null;
  latitude: number | null;
  longitude: number | null;
};

type CoverageRow = {
  cityId: number | null;
  cityNameAr: string;
  cityNameEn: string;
  cityNameBn: string;
  cityNameHi: string;
  cityNameUr: string;
  districtId: string | null;
  districtNameAr: string | null;
  districtNameEn: string | null;
  districtNameBn: string | null;
  districtNameHi: string | null;
  districtNameUr: string | null;
};

type WorkerRow = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: DisplayUserDTO['role'];
  email: string | null;
  commissionRate: number | null;
  sorting: number;
  loginToken?: string | null;
  loginRequestStatus?: unknown;
  walletBalance?: number;
  addresses: AddressRow[];
  coverages?: CoverageRow[];
};

export function mapWorkerUser(user: WorkerRow): DisplayUserDTO {
  const { loginToken, loginRequestStatus, walletBalance, addresses, coverages, ...safeUser } =
    user;
  const address = primaryAddress(addresses);
  return {
    ...safeUser,
    email: user.email ?? undefined,
    cityNameAr: address?.cityNameAr,
    cityNameEn: address?.cityNameEn,
    cityNameBn: address?.cityNameBn,
    cityNameHi: address?.cityNameHi,
    cityNameUr: address?.cityNameUr,
    cityId: address?.cityId ?? undefined,
    districtId: address?.districtId ?? undefined,
    districtNameAr: address?.districtNameAr ?? undefined,
    districtNameEn: address?.districtNameEn ?? undefined,
    districtNameBn: address?.districtNameBn ?? undefined,
    districtNameHi: address?.districtNameHi ?? undefined,
    districtNameUr: address?.districtNameUr ?? undefined,
    street: address?.street ?? undefined,
    streetAr: address?.streetAr ?? undefined,
    streetEn: address?.streetEn ?? undefined,
    streetBn: address?.streetBn ?? undefined,
    streetHi: address?.streetHi ?? undefined,
    streetUr: address?.streetUr ?? undefined,
    latitude: address?.latitude ?? undefined,
    longitude: address?.longitude ?? undefined,
    // Extra zones only; the address fields above are covered too.
    coverages: (coverages ?? []).map((c) => ({
      cityId: c.cityId ?? undefined,
      cityNameAr: c.cityNameAr,
      cityNameEn: c.cityNameEn,
      cityNameBn: c.cityNameBn,
      cityNameHi: c.cityNameHi,
      cityNameUr: c.cityNameUr,
      districtId: c.districtId,
      districtNameAr: c.districtNameAr ?? undefined,
      districtNameEn: c.districtNameEn ?? undefined,
      districtNameBn: c.districtNameBn ?? undefined,
      districtNameHi: c.districtNameHi ?? undefined,
      districtNameUr: c.districtNameUr ?? undefined,
    })),
  };
}
