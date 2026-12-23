import { InvalidCommandException } from '@tadil-common';
import type { WorkerCoverageInput } from './user.model';

type AddressLike = {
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

/** Build a single coverage row from the worker's physical address. */
export function coverageFromAddress(
  address: AddressLike
): WorkerCoverageInput | null {
  const cityNameAr = address.cityNameAr ?? '';
  const cityNameEn = address.cityNameEn ?? '';
  if (!cityNameAr && !cityNameEn) return null;
  return {
    cityId: address.cityId,
    cityNameAr: cityNameAr || cityNameEn,
    cityNameEn: cityNameEn || cityNameAr,
    cityNameBn: address.cityNameBn ?? cityNameEn ?? cityNameAr,
    cityNameHi: address.cityNameHi ?? cityNameEn ?? cityNameAr,
    cityNameUr: address.cityNameUr ?? cityNameAr ?? cityNameEn,
    districtId: address.districtId ?? null,
    districtNameAr: address.districtNameAr,
    districtNameEn: address.districtNameEn,
    districtNameBn: address.districtNameBn,
    districtNameHi: address.districtNameHi,
    districtNameUr: address.districtNameUr,
  };
}

/**
 * Deduplicate coverage rows. A whole-city row for a city replaces any
 * district rows of that same city.
 */
export function normalizeCoverages(
  coverages: WorkerCoverageInput[]
): WorkerCoverageInput[] {
  const byCity = new Map<string, WorkerCoverageInput[]>();

  for (const raw of coverages) {
    const cityNameEn = raw.cityNameEn || raw.cityNameAr;
    const cityNameAr = raw.cityNameAr || raw.cityNameEn;
    if (!cityNameEn && !cityNameAr) continue;

    const cityKey =
      raw.cityId != null ? `id:${raw.cityId}` : `name:${cityNameEn}`;
    const row: WorkerCoverageInput = {
      cityId: raw.cityId,
      cityNameAr: cityNameAr || cityNameEn,
      cityNameEn: cityNameEn || cityNameAr,
      cityNameBn: raw.cityNameBn || cityNameEn || cityNameAr,
      cityNameHi: raw.cityNameHi || cityNameEn || cityNameAr,
      cityNameUr: raw.cityNameUr || cityNameAr || cityNameEn,
      districtId: raw.districtId ?? null,
      districtNameAr: raw.districtId ? raw.districtNameAr : undefined,
      districtNameEn: raw.districtId ? raw.districtNameEn : undefined,
      districtNameBn: raw.districtId ? raw.districtNameBn : undefined,
      districtNameHi: raw.districtId ? raw.districtNameHi : undefined,
      districtNameUr: raw.districtId ? raw.districtNameUr : undefined,
    };

    const list = byCity.get(cityKey) ?? [];
    list.push(row);
    byCity.set(cityKey, list);
  }

  const result: WorkerCoverageInput[] = [];
  for (const rows of byCity.values()) {
    const wholeCity = rows.find((r) => r.districtId == null);
    if (wholeCity) {
      result.push(wholeCity);
      continue;
    }
    const seen = new Set<string>();
    for (const row of rows) {
      const key = row.districtId ?? '';
      if (!key || seen.has(key)) continue;
      seen.add(key);
      result.push(row);
    }
  }
  return result;
}

export function requireCoverages(
  coverages: WorkerCoverageInput[]
): WorkerCoverageInput[] {
  const normalized = normalizeCoverages(coverages);
  if (normalized.length === 0) {
    throw new InvalidCommandException(
      'At least one coverage district or city is required'
    );
  }
  return normalized;
}
