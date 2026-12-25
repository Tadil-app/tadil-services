import { httpCacheControl } from './http-cache.policy';

describe('httpCacheControl', () => {
  it.each([
    ['GET', '/api/customer/models', 'public, max-age=60, stale-while-revalidate=300'],
    ['GET', '/api/customer/models?category=men', 'public, max-age=60, stale-while-revalidate=300'],
    ['HEAD', '/api/customer/models/abc/images', 'public, max-age=60, stale-while-revalidate=300'],
    ['GET', '/api/customer/alterations?sectionId=1', 'public, max-age=60, stale-while-revalidate=300'],
    ['GET', '/api/customer/delivery-fee?itemsTotal=80', 'public, max-age=60, stale-while-revalidate=300'],
    ['GET', '/api/locations/cities?search=Riyadh', 'public, max-age=30, stale-while-revalidate=120'],
    ['GET', '/api/locations/cities/3/coverage', 'public, max-age=30, stale-while-revalidate=120'],
    ['GET', '/api/locations/cities/3/districts', 'public, max-age=30, stale-while-revalidate=120'],
    ['GET', '/api/locations/nearest?lat=24.7&lng=46.6', 'public, max-age=30, stale-while-revalidate=120'],
    [
      'GET',
      '/api/locations/cities/3/boundary',
      'public, max-age=86400, stale-while-revalidate=86400',
    ],
    [
      'GET',
      '/api/locations/districts/abc/boundary',
      'public, max-age=86400, stale-while-revalidate=86400',
    ],
  ])('caches %s %s', (method, path, expected) => {
    expect(httpCacheControl(method, path)).toBe(expected);
  });

  it.each([
    ['GET', '/api/customer/orders'],
    ['GET', '/api/auth/me'],
    ['GET', '/api/wallet/user-1'],
    ['POST', '/api/locations/waitlist'],
    ['POST', '/api/customer/orders'],
    ['PUT', '/api/auth/me'],
  ])('does not store %s %s', (method, path) => {
    expect(httpCacheControl(method, path)).toBe('no-store');
  });

  it('leaves catalog and private file headers to the file controller', () => {
    expect(httpCacheControl('GET', '/api/files/functional-test-shirt.png')).toBeUndefined();
    expect(httpCacheControl('HEAD', '/api/files/order-photo.jpg')).toBeUndefined();
  });
});
