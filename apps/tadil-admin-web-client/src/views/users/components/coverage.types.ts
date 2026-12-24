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

/**
 * Everything a worker covers: the address area first, then the extra zones.
 * Mirrors `effectiveCoverages` in tadil-users.
 */
export function effectiveCoverages(user: {
  coverages?: WorkerCoverageDTO[];
} & AddressFormValue): CoverageFormValue[] {
  const fromAddress = coverageFromAddress(user);
  const zones = user.coverages ?? [];
  const byArea = new Map<string, CoverageFormValue>();
  for (const row of fromAddress ? [fromAddress, ...zones] : zones) {
    const key = `${cityKey(row)}|${districtKey(row)}`;
    if (!byArea.has(key)) byArea.set(key, row);
  }

  const rows = [...byArea.values()];
  const wholeCities = new Set(
    rows.filter((row) => !districtKey(row)).map(cityKey),
  );
  return rows.filter(
    (row) => !districtKey(row) || !wholeCities.has(cityKey(row)),
  );
}

function cityKey(row: CoverageFormValue): string {
  return row.cityId != null
    ? `id:${row.cityId}`
    : `name:${row.cityNameEn || row.cityNameAr}`;
}

function districtKey(row: CoverageFormValue): string {
  return row.districtId ?? row.districtNameEn ?? "";
}
