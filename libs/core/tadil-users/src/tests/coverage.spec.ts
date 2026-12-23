import {
  coverageFromAddress,
  normalizeCoverages,
  requireCoverages,
} from '../application/coverage';
import { InvalidCommandException } from '@tadil-common';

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

  it('requires at least one coverage row', () => {
    expect(() => requireCoverages([])).toThrow(InvalidCommandException);
  });
});
