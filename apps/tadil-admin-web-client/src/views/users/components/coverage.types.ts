import type { WorkerCoverageDTO } from "@/integration";
import type { AddressFormValue } from "./address.types";

export type CoverageFormValue = WorkerCoverageDTO;

export function coverageFromAddress(
  address: AddressFormValue,
): CoverageFormValue | null {
  if (!address.cityNameEn && !address.cityNameAr) return null;
  return {
    cityId: address.cityId,
    cityNameAr: address.cityNameAr,
    cityNameEn: address.cityNameEn,
    cityNameBn: address.cityNameBn,
    cityNameHi: address.cityNameHi,
    cityNameUr: address.cityNameUr,
    districtId: address.districtId ?? null,
    districtNameAr: address.districtNameAr,
    districtNameEn: address.districtNameEn,
    districtNameBn: address.districtNameBn,
    districtNameHi: address.districtNameHi,
    districtNameUr: address.districtNameUr,
  };
}

export function coveragesFromUser(user: {
  coverages?: WorkerCoverageDTO[];
} & AddressFormValue): CoverageFormValue[] {
  if (user.coverages && user.coverages.length > 0) return user.coverages;
  const fromAddress = coverageFromAddress(user);
  return fromAddress ? [fromAddress] : [];
}
