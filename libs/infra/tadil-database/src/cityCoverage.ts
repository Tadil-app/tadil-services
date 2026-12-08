import type { DbClient } from './dbClient';

export const CITY_NOT_SERVICEABLE_MESSAGE =
  'Service is not available in this city yet';

/**
 * Both a tailor and a courier cover the whole city (no district on their address).
 */
export async function hasCityWideCoverage(
  db: DbClient,
  cityId: number
): Promise<boolean> {
  const [tailor, courier] = await Promise.all([
    db.address.findFirst({
      where: { cityId, districtId: null, user: { role: 'tailor' } },
      select: { id: true },
    }),
    db.address.findFirst({
      where: { cityId, districtId: null, user: { role: 'courier' } },
      select: { id: true },
    }),
  ]);
  return !!tailor && !!courier;
}

/**
 * Districts a customer can pick in a city: covered by ≥1 tailor AND ≥1 courier.
 * A worker with no district covers the whole city (same rule as order matching).
 */
export async function getServiceableDistrictIds(
  db: DbClient,
  cityId: number
): Promise<Set<string>> {
  const [tailorAddrs, courierAddrs, cityDistricts] = await Promise.all([
    db.address.findMany({
      where: { cityId, user: { role: 'tailor' } },
      select: { districtId: true },
    }),
    db.address.findMany({
      where: { cityId, user: { role: 'courier' } },
      select: { districtId: true },
    }),
    db.district.findMany({
      where: { cityId },
      select: { id: true },
    }),
  ]);

  const allIds = cityDistricts.map((d) => d.id);
  if (allIds.length === 0) return new Set();

  const coveredBy = (
    addrs: { districtId: string | null }[]
  ): Set<string> | null => {
    if (addrs.length === 0) return new Set();
    if (addrs.some((a) => a.districtId == null)) return null; // whole city
    return new Set(
      addrs
        .map((a) => a.districtId)
        .filter((id): id is string => id != null)
    );
  };

  const tailorCover = coveredBy(tailorAddrs);
  const courierCover = coveredBy(courierAddrs);

  const tailorIds = tailorCover ?? new Set(allIds);
  const courierIds = courierCover ?? new Set(allIds);

  const both = new Set<string>();
  for (const id of tailorIds) {
    if (courierIds.has(id)) both.add(id);
  }
  return both;
}

/**
 * City is serviceable when customers can actually place work there:
 * city-wide tailor+courier, or ≥1 jointly covered district, or both roles
 * present in a city that has no district rows at all.
 */
export async function isCityServiceable(
  db: DbClient,
  cityId: number | null | undefined
): Promise<boolean> {
  if (cityId == null) return false;

  if (await hasCityWideCoverage(db, cityId)) return true;

  const districts = await getServiceableDistrictIds(db, cityId);
  if (districts.size > 0) return true;

  const [hasTailor, hasCourier, districtCount] = await Promise.all([
    db.address.findFirst({
      where: { cityId, user: { role: 'tailor' } },
      select: { id: true },
    }),
    db.address.findFirst({
      where: { cityId, user: { role: 'courier' } },
      select: { id: true },
    }),
    db.district.count({ where: { cityId } }),
  ]);

  return !!hasTailor && !!hasCourier && districtCount === 0;
}

/**
 * A city is on the allowlist when it passes {@link isCityServiceable}.
 */
export async function getServiceableCityIds(
  db: DbClient
): Promise<Set<number>> {
  const [tailorRows, courierRows] = await Promise.all([
    db.address.findMany({
      where: { cityId: { not: null }, user: { role: 'tailor' } },
      select: { cityId: true },
      distinct: ['cityId'],
    }),
    db.address.findMany({
      where: { cityId: { not: null }, user: { role: 'courier' } },
      select: { cityId: true },
      distinct: ['cityId'],
    }),
  ]);

  const courierCities = new Set<number>();
  for (const row of courierRows) {
    if (row.cityId != null) courierCities.add(row.cityId);
  }

  const candidates = new Set<number>();
  for (const row of tailorRows) {
    if (row.cityId != null && courierCities.has(row.cityId)) {
      candidates.add(row.cityId);
    }
  }

  const both = new Set<number>();
  for (const cityId of candidates) {
    if (await isCityServiceable(db, cityId)) {
      both.add(cityId);
    }
  }
  return both;
}

/** City (+ optional district) is orderable. */
export async function isServiceArea(
  db: DbClient,
  cityId: number | null | undefined,
  districtId?: string | null
): Promise<boolean> {
  if (cityId == null) return false;
  if (!(await isCityServiceable(db, cityId))) return false;
  if (districtId == null) return true;
  return (await getServiceableDistrictIds(db, cityId)).has(districtId);
}

export async function isAddressInServiceableCity(
  db: DbClient,
  addressId: string
): Promise<boolean> {
  const address = await db.address.findUnique({
    where: { id: addressId },
    select: { cityId: true, districtId: true },
  });
  return isServiceArea(db, address?.cityId, address?.districtId);
}
