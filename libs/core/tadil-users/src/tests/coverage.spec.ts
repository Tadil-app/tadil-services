import {
  coverageFromAddress,
  effectiveCoverages,
  normalizeCoverages,
  primaryAddress,
} from '../application/coverage';

const riyadh = {
  cityId: 3,
  cityNameAr: 'الرياض',
  cityNameEn: 'Riyadh',
  cityNameBn: 'Riyadh',
  cityNameHi: 'Riyadh',
  cityNameUr: 'Riyadh',
};

describe('normalizeCoverages', () => {
  it('keeps several districts, including in other cities', () => {
    const result = normalizeCoverages([
      { ...riyadh, districtId: 'olaya', districtNameEn: 'Olaya' },
      { ...riyadh, districtId: 'malaz', districtNameEn: 'Malaz' },
      {
        cityId: 18,
        cityNameAr: 'جدة',
        cityNameEn: 'Jeddah',
        cityNameBn: 'Jeddah',
        cityNameHi: 'Jeddah',
        cityNameUr: 'Jeddah',
        districtId: 'hamra',
        districtNameEn: 'Al Hamra',
      },
    ]);
    expect(result).toHaveLength(3);
  });

  it('lets a whole-city row replace district rows of the same city', () => {
    const result = normalizeCoverages([
      { ...riyadh, districtId: 'olaya', districtNameEn: 'Olaya' },
      { ...riyadh, districtId: null },
    ]);
    expect(result).toEqual([
      expect.objectContaining({ cityId: 3, districtId: null }),
    ]);
  });

  it('builds a coverage row from the physical address', () => {
    expect(
      coverageFromAddress({
        ...riyadh,
        districtId: 'olaya',
        districtNameEn: 'Olaya',
      })
    ).toEqual(
      expect.objectContaining({ cityId: 3, districtId: 'olaya' })
    );
  });
});

describe('effectiveCoverages', () => {
  const olaya = { ...riyadh, districtId: 'olaya', districtNameEn: 'Olaya' };
  const malaz = { ...riyadh, districtId: 'malaz', districtNameEn: 'Malaz' };
  const districts = (rows: { districtId?: string | null }[]) =>
    rows.map((row) => row.districtId);

  it('is the address alone when there are no zones', () => {
    expect(districts(effectiveCoverages(olaya, []))).toEqual(['olaya']);
  });

  it('is the address plus the zones, without duplicates', () => {
    expect(districts(effectiveCoverages(olaya, [malaz, olaya]))).toEqual([
      'olaya',
      'malaz',
    ]);
  });

  it('lets a whole city absorb its districts', () => {
    expect(
      districts(effectiveCoverages(olaya, [{ ...riyadh, districtId: null }]))
    ).toEqual([null]);
  });
});

describe('primaryAddress', () => {
  it('picks the lowest id whatever the order', () => {
    expect(primaryAddress([{ id: 'b' }, { id: 'a' }])).toEqual({ id: 'a' });
    expect(primaryAddress([])).toBeUndefined();
  });
});
