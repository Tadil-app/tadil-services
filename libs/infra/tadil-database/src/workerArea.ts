import type { DbClient } from './dbClient';

/** City / district pair used to decide who serves an order. */
export interface WorkerArea {
  cityId: number | null;
  cityNameEn: string;
  districtId: string | null;
  districtNameEn: string | null;
}

type CoverageRow = {
  cityId: number | null;
  cityNameEn: string;
  districtId: string | null;
  districtNameEn: string | null;
};

/**
 * Areas a tailor or courier serves: their address plus their extra zones.
 * The address is read live, so moving it moves the coverage.
 */
export async function loadWorkerAreas(
  db: DbClient,
  userId: string
): Promise<WorkerArea[]> {
  const select = {
    cityId: true,
    cityNameEn: true,
    districtId: true,
    districtNameEn: true,
  } as const;
  const [address, zones] = await Promise.all([
    db.address.findFirst({ where: { userId }, orderBy: { id: 'asc' }, select }),
    db.workerCoverage.findMany({ where: { userId }, select }),
  ]);
  return (address ? [address, ...zones] : zones).map(toArea);
}

function toArea(row: CoverageRow): WorkerArea {
  return {
    cityId: row.cityId,
    cityNameEn: row.cityNameEn,
    districtId: row.districtId,
    districtNameEn: row.districtNameEn,
  };
}

/**
 * Prisma filter on `order.address` for a worker who may cover several areas.
 * Same rules as before, applied with OR across every area:
 * - city must match (id when the worker has one, else English name);
 * - a district narrows the city only when BOTH sides have one.
 */
export function orderAddressFilterForAreas(
  areas: WorkerArea[]
): { OR: object[] } | null {
  if (areas.length === 0) return null;
  return { OR: areas.map(areaFilter) };
}

function areaFilter(area: WorkerArea): object {
  const cityFilter =
    area.cityId != null
      ? { cityId: area.cityId }
      : { cityNameEn: area.cityNameEn };

  const hasDistrict = area.districtId != null || area.districtNameEn != null;
  if (!hasDistrict) return cityFilter;

  return {
    AND: [
      cityFilter,
      {
        OR: [
          { districtId: null, districtNameEn: null },
          area.districtId != null
            ? { districtId: area.districtId }
            : { districtNameEn: area.districtNameEn },
        ],
      },
    ],
  };
}
