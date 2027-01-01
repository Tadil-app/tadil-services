import {
  getServiceableCityIds,
  getServiceableDistrictIds,
  type DbClient,
} from '@tadil-database';
import type {
  UnservedDemandDTO,
  UnservedDemandRequestDTO,
} from './dtos/unservedDemand.dto';

function namesOf(row: {
  nameAr: string;
  nameEn: string;
  nameBn: string;
  nameHi: string;
  nameUr: string;
}) {
  return {
    arabicName: row.nameAr,
    englishName: row.nameEn,
    bengaliName: row.nameBn,
    hindiName: row.nameHi,
    urduName: row.nameUr,
  };
}

function sortByDemand<T extends { requestCount: number; englishName: string }>(
  rows: T[]
): T[] {
  return rows.sort((a, b) => {
    if (b.requestCount !== a.requestCount) return b.requestCount - a.requestCount;
    return a.englishName.localeCompare(b.englishName);
  });
}

/**
 * Demand sitting outside current coverage: orders and waitlist signups in
 * cities that are not serviceable, plus orders in districts that are not
 * jointly covered by a tailor and a courier.
 */
export async function buildUnservedDemand(
  db: DbClient
): Promise<UnservedDemandDTO> {
  const [serviceableCityIds, orders, waitlist] = await Promise.all([
    getServiceableCityIds(db),
    db.order.findMany({
      where: { address: { cityId: { not: null } } },
      select: {
        id: true,
        reference: true,
        date: true,
        status: true,
        totalPrice: true,
        customer: {
          select: { firstName: true, lastName: true, phone: true },
        },
        address: {
          select: {
            cityId: true,
            districtId: true,
            cityNameAr: true,
            cityNameEn: true,
            cityNameBn: true,
            cityNameHi: true,
            cityNameUr: true,
            districtNameAr: true,
            districtNameEn: true,
            districtNameBn: true,
            districtNameHi: true,
            districtNameUr: true,
          },
        },
      },
      orderBy: { date: 'desc' },
    }),
    db.serviceWaitlistEntry.findMany({
      include: {
        city: {
          select: {
            id: true,
            nameAr: true,
            nameEn: true,
            nameBn: true,
            nameHi: true,
            nameUr: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const cityIds = new Set<number>();
  for (const order of orders) {
    if (order.address?.cityId != null) cityIds.add(order.address.cityId);
  }
  for (const entry of waitlist) cityIds.add(entry.cityId);

  const cities = await db.city.findMany({
    where: { id: { in: [...cityIds] } },
    select: {
      id: true,
      nameAr: true,
      nameEn: true,
      nameBn: true,
      nameHi: true,
      nameUr: true,
    },
  });
  const cityById = new Map(cities.map((city) => [city.id, city]));

  const districtIds = [
    ...new Set(
      orders
        .map((order) => order.address?.districtId)
        .filter((id): id is string => !!id)
    ),
  ];
  const districts = districtIds.length
    ? await db.district.findMany({
        where: { id: { in: districtIds } },
        select: {
          id: true,
          cityId: true,
          nameAr: true,
          nameEn: true,
          nameBn: true,
          nameHi: true,
          nameUr: true,
        },
      })
    : [];
  const districtById = new Map(districts.map((district) => [district.id, district]));

  const coveredDistrictsByCity = new Map<number, Set<string>>();
  await Promise.all(
    [...cityIds].map(async (cityId) => {
      coveredDistrictsByCity.set(
        cityId,
        await getServiceableDistrictIds(db, cityId)
      );
    })
  );

  const cityBuckets = new Map<
    number,
    { requests: UnservedDemandRequestDTO[] }
  >();
  const districtBuckets = new Map<
    string,
    { requests: UnservedDemandRequestDTO[] }
  >();

  const pushCity = (cityId: number, request: UnservedDemandRequestDTO) => {
    const bucket = cityBuckets.get(cityId) ?? { requests: [] };
    bucket.requests.push(request);
    cityBuckets.set(cityId, bucket);
  };
  const pushDistrict = (
    districtId: string,
    request: UnservedDemandRequestDTO
  ) => {
    const bucket = districtBuckets.get(districtId) ?? { requests: [] };
    bucket.requests.push(request);
    districtBuckets.set(districtId, bucket);
  };

  for (const order of orders) {
    const address = order.address;
    if (!address?.cityId) continue;
    const request: UnservedDemandRequestDTO = {
      id: order.id,
      kind: 'order',
      reference: order.reference,
      createdAt: order.date.toISOString(),
      status: order.status,
      totalPrice: order.totalPrice,
      customerName: `${order.customer.firstName} ${order.customer.lastName}`.trim(),
      phone: order.customer.phone,
      cityId: address.cityId,
      districtId: address.districtId,
      cityNameEn: address.cityNameEn,
      cityNameAr: address.cityNameAr,
      districtNameEn: address.districtNameEn,
      districtNameAr: address.districtNameAr,
    };

    if (!serviceableCityIds.has(address.cityId)) {
      pushCity(address.cityId, request);
    }

    if (address.districtId) {
      const covered = coveredDistrictsByCity.get(address.cityId);
      if (!covered?.has(address.districtId)) {
        pushDistrict(address.districtId, request);
      }
    }
  }

  for (const entry of waitlist) {
    if (serviceableCityIds.has(entry.cityId)) continue;
    pushCity(entry.cityId, {
      id: entry.id,
      kind: 'waitlist',
      createdAt: entry.createdAt.toISOString(),
      phone: entry.phone,
      cityId: entry.cityId,
      cityNameEn: entry.city.nameEn,
      cityNameAr: entry.city.nameAr,
    });
  }

  const cityRows = sortByDemand(
    [...cityBuckets.entries()].flatMap(([cityId, bucket]) => {
      const city = cityById.get(cityId);
      if (!city) return [];
      return [
        {
          id: city.id,
          ...namesOf(city),
          requestCount: bucket.requests.length,
          requests: bucket.requests,
        },
      ];
    })
  );

  const districtRows = sortByDemand(
    [...districtBuckets.entries()].flatMap(([districtId, bucket]) => {
      const district = districtById.get(districtId);
      const city = district ? cityById.get(district.cityId) : undefined;
      const fallback = bucket.requests[0];
      if (!district && !fallback) return [];
      return [
        {
          id: districtId,
          cityId: district?.cityId ?? fallback?.cityId ?? 0,
          arabicName: district?.nameAr ?? fallback?.districtNameAr ?? districtId,
          englishName:
            district?.nameEn ?? fallback?.districtNameEn ?? districtId,
          bengaliName: district?.nameBn ?? district?.nameEn ?? districtId,
          hindiName: district?.nameHi ?? district?.nameEn ?? districtId,
          urduName: district?.nameUr ?? district?.nameEn ?? districtId,
          cityArabicName: city?.nameAr ?? fallback?.cityNameAr ?? '',
          cityEnglishName: city?.nameEn ?? fallback?.cityNameEn ?? '',
          cityBengaliName: city?.nameBn ?? city?.nameEn ?? '',
          cityHindiName: city?.nameHi ?? city?.nameEn ?? '',
          cityUrduName: city?.nameUr ?? city?.nameEn ?? '',
          requestCount: bucket.requests.length,
          requests: bucket.requests,
        },
      ];
    })
  );

  return { cities: cityRows, districts: districtRows };
}
