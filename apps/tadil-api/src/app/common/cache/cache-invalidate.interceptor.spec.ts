import { of } from 'rxjs';
import { CacheInvalidateInterceptor } from './cache-invalidate.interceptor';

function httpContext(method: string, url: string) {
  return {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => ({ method, originalUrl: url }),
    }),
  };
}

describe('CacheInvalidateInterceptor', () => {
  const cache = { bumpAll: jest.fn().mockResolvedValue(undefined) };
  const interceptor = new CacheInvalidateInterceptor(cache as never);
  const next = { handle: () => of({ ok: true }) };

  it('bumps cache versions after a successful admin write', async () => {
    await new Promise<void>((resolve, reject) => {
      interceptor
        .intercept(httpContext('POST', '/api/models/create') as never, next as never)
        .subscribe({ complete: resolve, error: reject });
    });
    expect(cache.bumpAll).toHaveBeenCalledTimes(1);
  });

  it('does not bump on reads', async () => {
    await new Promise<void>((resolve, reject) => {
      interceptor
        .intercept(httpContext('GET', '/api/models') as never, next as never)
        .subscribe({ complete: resolve, error: reject });
    });
    expect(cache.bumpAll).not.toHaveBeenCalled();
  });

  it('does not bump on auth or staff writes', async () => {
    await new Promise<void>((resolve, reject) => {
      interceptor
        .intercept(httpContext('POST', '/api/auth/login') as never, next as never)
        .subscribe({ complete: resolve, error: reject });
    });
    await new Promise<void>((resolve, reject) => {
      interceptor
        .intercept(httpContext('POST', '/api/staff/invite') as never, next as never)
        .subscribe({ complete: resolve, error: reject });
    });
    expect(cache.bumpAll).not.toHaveBeenCalled();
  });
});
