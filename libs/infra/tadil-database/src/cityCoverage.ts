import type { DbClient } from './dbClient';

export const CITY_NOT_SERVICEABLE_MESSAGE =
  'Service is not available in this city yet';

type RoleName = 'tailor' | 'courier';

/**
 * Coverage rows for a role in a city, plus addresses of workers who have
 * no coverage rows yet (legacy single-area workers).
 */
async function coverageDistrictsForRole(
  db: DbClient,
  cityId: number,
  role: RoleName
): Promise<{ districtId: string | null }[]> {
  const [coverages, coveredUserIds] = await Promise.all([
    db.workerCoverage.findMany({
      where: { cityId, user: { role } },
      select: { districtId: true },
    }),
    db.workerCoverage.findMany({
      where: { user: { role } },
      select: { userId: true },
      distinct: ['userId'],
    }),
  ]);

  const covered = coveredUserIds.map((row) => row.userId);
  const legacy = await db.address.findMany({
    where: {
      cityId,
      user: {
        role,
        ...(covered.length > 0 ? { id: { notIn: covered } } : {}),
      },
    },
    select: { districtId: true },
  });

  return [...coverages, ...legacy];
}

async function cityIdsForRole(db: DbClient, role: RoleName): Promise<Set<number>> {
  const [coverageRows, coveredUserIds] = await Promise.all([
    db.workerCoverage.findMany({
      where: { cityId: { not: null }, user: { role } },
      select: { cityId: true },
      distinct: ['cityId'],
    }),
    db.workerCoverage.findMany({
      where: { user: { role } },
      select: { userId: true },
      distinct: ['userId'],
    }),
  ]);

  const covered = coveredUserIds.map((row) => row.userId);
  const legacyRows = await db.address.findMany({
    where: {
      cityId: { not: null },
      user: {
        role,
        ...(covered.length > 0 ? { id: { notIn: covered } } : {}),
      },
    },
    select: { cityId: true },
    distinct: ['cityId'],
  });

  const ids = new Set<number>();
  for (const row of [...coverageRows, ...legacyRows]) {
    if (row.cityId != null) ids.add(row.cityId);
  }
  return ids;
}

/**
 * Both a tailor and a courier cover the whole city (no district on their coverage).
 */
export async function hasCityWideCoverage(
  db: DbClient,
  cityId: number
): Promise<boolean> {
  const [tailorAreas, courierAreas] = await Promise.all([
    coverageDistrictsForRole(db, cityId, 'tailor'),
    coverageDistrictsForRole(db, cityId, 'courier'),
  ]);
  return (
    tailorAreas.some((a) => a.districtId == null) &&
    courierAreas.some((a) => a.districtId == null)
  );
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
    coverageDistrictsForRole(db, cityId, 'tailor'),
    coverageDistrictsForRole(db, cityId, 'courier'),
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

  const [tailorAreas, courierAreas, districtCount] = await Promise.all([
    coverageDistrictsForRole(db, cityId, 'tailor'),
    coverageDistrictsForRole(db, cityId, 'courier'),
    db.district.count({ where: { cityId } }),
  ]);

  return tailorAreas.length > 0 && courierAreas.length > 0 && districtCount === 0;
}

/**
 * A city is on the allowlist when it passes {@link isCityServiceable}.
 */
export async function getServiceableCityIds(
  db: DbClient
): Promise<Set<number>> {
  const [tailorCities, courierCities] = await Promise.all([
    cityIdsForRole(db, 'tailor'),
    cityIdsForRole(db, 'courier'),
  ]);

  const both = new Set<number>();
  for (const cityId of tailorCities) {
    if (courierCities.has(cityId) && (await isCityServiceable(db, cityId))) {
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
