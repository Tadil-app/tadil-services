import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  DataReader,
  getServiceableCityIds,
  getServiceableDistrictIds,
  isCityServiceable,
} from '@tadil-database';
import {
  CityCoverageDTO,
  DisplayBoundaryDTO,
  DisplayCityDTO,
  DisplayDistrictDTO,
  JoinWaitlistDto,
} from './dtos';
import { CacheService } from '../common/cache/cache.service';
import { CACHE_NS, CACHE_TTL } from '../common/cache/cache.keys';

type Geometry = { type: string; coordinates: number[][][] };

// Most cities in the dataset have no districts (only ~150 of 4500+ do), so they
// have no polygon to union. For those we fence a circle around the city centre.
const CITY_FALLBACK_RADIUS_KM = 20;

function circlePolygon(
  lat: number,
  lng: number,
  radiusKm: number,
  steps = 48
): number[][][] {
  const coords: number[][] = [];
  const latDeg = radiusKm / 110.574;
  const lngDeg = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * 2 * Math.PI;
    coords.push([lng + lngDeg * Math.cos(theta), lat + latDeg * Math.sin(theta)]);
  }
  return [coords];
}

function mapCity(
  city: {
    id: number;
    regionId: number;
    nameAr: string;
    nameEn: string;
    nameBn: string;
    nameHi: string;
    nameUr: string;
    lat: number | null;
    lng: number | null;
  },
  serviceable: boolean
): DisplayCityDTO {
  return {
    id: city.id,
    regionId: city.regionId,
    arabicName: city.nameAr,
    englishName: city.nameEn,
    bengaliName: city.nameBn,
    hindiName: city.nameHi,
    urduName: city.nameUr,
    lat: city.lat,
    lng: city.lng,
    isServiceable: serviceable,
  };
}

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Controller('locations')
@ApiTags('Locations')
export class LocationsController {
  constructor(
    private readonly _dataReader: DataReader,
    private readonly _cache: CacheService
  ) {}

  @Get('cities')
  @ApiOkResponse({ type: DisplayCityDTO, isArray: true })
  @ApiQuery({ name: 'search', type: 'string', required: false })
  @ApiQuery({ name: 'regionId', type: 'number', required: false })
  @ApiQuery({
    name: 'servedOnly',
    type: 'boolean',
    required: false,
    description:
      'When true, only return cities that have at least one tailor and one courier',
  })
  async getCities(
    @Query('search') search?: string,
    @Query('regionId') regionId?: string,
    @Query('servedOnly') servedOnly?: string
  ): Promise<DisplayCityDTO[]> {
    const term = search?.trim();
    const onlyServed = servedOnly === 'true' || servedOnly === '1';
    return this._cache.wrapVersioned(
      CACHE_NS.coverage,
      `cities:${term ?? ''}:${regionId ?? ''}:${onlyServed ? '1' : '0'}`,
      CACHE_TTL.locations,
      async () => {
        const serviceableIds = await getServiceableCityIds(this._dataReader.queries);

        const cities = await this._dataReader.queries.city.findMany({
          where: {
            regionId: regionId ? Number(regionId) : undefined,
            id: onlyServed ? { in: [...serviceableIds] } : undefined,
            OR: term
              ? [
                  { nameAr: { contains: term, mode: 'insensitive' } },
                  { nameEn: { contains: term, mode: 'insensitive' } },
                ]
              : undefined,
          },
          // Same ordering/limit as admin tailor & courier address forms.
          orderBy: { nameEn: 'asc' },
          take: onlyServed ? undefined : 50,
        });

        return cities.map((city) => mapCity(city, serviceableIds.has(city.id)));
      }
    );
  }

  @Get('markets')
  @ApiOkResponse({ type: DisplayCityDTO, isArray: true })
  @ApiQuery({ name: 'search', type: 'string', required: false })
  async getMarkets(@Query('search') search?: string): Promise<DisplayCityDTO[]> {
    return this.getCities(search, undefined, 'true');
  }

  @Get('nearest')
  @ApiOkResponse({ type: CityCoverageDTO })
  @ApiQuery({ name: 'lat', type: 'number', required: true })
  @ApiQuery({ name: 'lng', type: 'number', required: true })
  async getNearest(
    @Query('lat') latRaw?: string,
    @Query('lng') lngRaw?: string
  ): Promise<CityCoverageDTO> {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new BadRequestException('lat and lng are required numbers');
    }

    // Inside KSA, allow a wide radius so rural pins still match a city.
    // Outside KSA, keep a tight radius so distant GPS cannot snap into a
    // served market and skip the waitlist by accident.
    const inKsa = lat >= 16 && lat <= 32.5 && lng >= 34.5 && lng <= 55.7;
    const MAX_NEAREST_KM = inKsa ? 450 : 75;

    const [cities, serviceableIdList] = await Promise.all([
      this._cache.wrap(
        'locations:cities-with-coords',
        CACHE_TTL.boundary,
        () =>
          this._dataReader.queries.city.findMany({
            where: { lat: { not: null }, lng: { not: null } },
            select: {
              id: true,
              regionId: true,
              nameAr: true,
              nameEn: true,
              nameBn: true,
              nameHi: true,
              nameUr: true,
              lat: true,
              lng: true,
            },
          })
      ),
      this._cache.wrapVersioned(
        CACHE_NS.coverage,
        'serviceable-city-ids',
        CACHE_TTL.coverage,
        async () => [...(await getServiceableCityIds(this._dataReader.queries))]
      ),
    ]);
    const serviceableIds = new Set(serviceableIdList);

    let bestServed: (typeof cities)[number] | null = null;
    let bestServedDistance = Infinity;
    let bestAny: (typeof cities)[number] | null = null;
    let bestAnyDistance = Infinity;

    for (const city of cities) {
      if (city.lat == null || city.lng == null) continue;
      const d = haversineKm(lat, lng, city.lat, city.lng);
      if (d > MAX_NEAREST_KM) continue;
      if (d < bestAnyDistance) {
        bestAnyDistance = d;
        bestAny = city;
      }
      if (serviceableIds.has(city.id) && d < bestServedDistance) {
        bestServedDistance = d;
        bestServed = city;
      }
    }

    const best = bestServed ?? bestAny;
    if (!best) {
      throw new BadRequestException('No city found near this location');
    }

    return mapCity(best, serviceableIds.has(best.id));
  }

  @Get('cities/:cityId/coverage')
  @ApiParam({ name: 'cityId', type: 'number' })
  @ApiOkResponse({ type: CityCoverageDTO })
  async getCoverage(
    @Param('cityId') cityId: string
  ): Promise<CityCoverageDTO> {
    return this._cache.wrapVersioned(
      CACHE_NS.coverage,
      `coverage:${cityId}`,
      CACHE_TTL.coverage,
      async () => {
        const city = await this._dataReader.queries.city.findUnique({
          where: { id: Number(cityId) },
        });
        if (!city) {
          throw new BadRequestException('City not found');
        }
        const serviceable = await isCityServiceable(
          this._dataReader.queries,
          city.id
        );
        return mapCity(city, serviceable);
      }
    );
  }

  @Post('waitlist')
  @ApiOkResponse({ description: 'Waitlist entry recorded' })
  async joinWaitlist(@Body() dto: JoinWaitlistDto): Promise<{ ok: true }> {
    const cityId = Number(dto?.cityId);
    if (!Number.isFinite(cityId)) {
      throw new BadRequestException('cityId is required');
    }

    const city = await this._dataReader.queries.city.findUnique({
      where: { id: cityId },
      select: { id: true },
    });
    if (!city) {
      throw new BadRequestException('City not found');
    }
    if (await isCityServiceable(this._dataReader.queries, cityId)) {
      throw new BadRequestException('This city is already available');
    }

    const phone = dto.phone?.trim() || null;

    // Deduplicate by city+phone when a phone is provided; anonymous entries
    // are always inserted so demand volume stays visible.
    if (phone) {
      await this._dataReader.queries.serviceWaitlistEntry.upsert({
        where: { cityId_phone: { cityId, phone } },
        create: { cityId, phone },
        update: {},
      });
    } else {
      await this._dataReader.queries.serviceWaitlistEntry.create({
        data: { cityId, phone: null },
      });
    }

    return { ok: true };
  }

  @Get('cities/:cityId/districts')
  @ApiParam({ name: 'cityId', type: 'number' })
  @ApiQuery({
    name: 'servedOnly',
    type: 'boolean',
    required: false,
    description:
      'When true, only return districts covered by at least one tailor and one courier',
  })
  @ApiOkResponse({ type: DisplayDistrictDTO, isArray: true })
  async getDistricts(
    @Param('cityId') cityId: string,
    @Query('servedOnly') servedOnly?: string
  ): Promise<DisplayDistrictDTO[]> {
    const id = Number(cityId);
    const onlyServed = servedOnly === 'true' || servedOnly === '1';
    return this._cache.wrapVersioned(
      CACHE_NS.coverage,
      `districts:${id}:${onlyServed ? '1' : '0'}`,
      CACHE_TTL.locations,
      async () => {
        const serviceableIds = onlyServed
          ? await getServiceableDistrictIds(this._dataReader.queries, id)
          : null;

        const districts = await this._dataReader.queries.district.findMany({
          where: {
            cityId: id,
            id: serviceableIds ? { in: [...serviceableIds] } : undefined,
          },
          orderBy: { nameEn: 'asc' },
        });

        return districts.map((district) => ({
          id: district.id,
          cityId: district.cityId,
          arabicName: district.nameAr,
          englishName: district.nameEn,
          bengaliName: district.nameBn,
          hindiName: district.nameHi,
          urduName: district.nameUr,
        }));
      }
    );
  }

  @Get('districts/:districtId/boundary')
  @ApiParam({ name: 'districtId', type: 'string' })
  @ApiOkResponse({ type: DisplayBoundaryDTO })
  async getDistrictBoundary(
    @Param('districtId') districtId: string
  ): Promise<DisplayBoundaryDTO | null> {
    return this._cache.wrap(
      `locations:district-boundary:${districtId}`,
      CACHE_TTL.boundary,
      async () => {
        const district = await this._dataReader.queries.district.findUnique({
          where: { id: districtId },
          select: { boundaries: true },
        });
        const geometry = district?.boundaries as Geometry | null;
        return geometry ? (geometry as DisplayBoundaryDTO) : null;
      }
    );
  }

  @Get('cities/:cityId/boundary')
  @ApiParam({ name: 'cityId', type: 'number' })
  @ApiOkResponse({ type: DisplayBoundaryDTO })
  async getCityBoundary(
    @Param('cityId') cityId: string
  ): Promise<DisplayBoundaryDTO | null> {
    return this._cache.wrap(
      `locations:city-boundary:${cityId}`,
      CACHE_TTL.boundary,
      async () => {
        // A city has no shape of its own, so its boundary is the union of its
        // districts' polygons expressed as a single GeoJSON MultiPolygon.
        const districts = await this._dataReader.queries.district.findMany({
          where: { cityId: Number(cityId) },
          select: { boundaries: true },
        });

        const polygons = districts
          .map((d) => d.boundaries as Geometry | null)
          .filter((b): b is Geometry => !!b && b.type === 'Polygon')
          .map((b) => b.coordinates);

        if (polygons.length > 0) {
          return { type: 'MultiPolygon', coordinates: polygons };
        }

        // No districts (and therefore no polygons) for this city: fall back to a
        // circle around the city centre so the map still draws a fence.
        const city = await this._dataReader.queries.city.findUnique({
          where: { id: Number(cityId) },
          select: { lat: true, lng: true },
        });
        if (!city || city.lat == null || city.lng == null) return null;

        return {
          type: 'Polygon',
          coordinates: circlePolygon(city.lat, city.lng, CITY_FALLBACK_RADIUS_KM),
        };
      }
    );
  }
}
