import { of } from 'rxjs';
import { HttpCacheInterceptor } from './http-cache.interceptor';

function httpContext(options: {
  method?: string;
  url?: string;
  existing?: string;
}) {
  const headers: Record<string, string> = {};
  if (options.existing) headers['Cache-Control'] = options.existing;
  return {
    context: {
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => ({
          method: options.method ?? 'GET',
          originalUrl: options.url ?? '/api/customer/models',
        }),
        getResponse: () => ({
          getHeader: (name: string) => headers[name],
          setHeader: (name: string, value: string) => {
            headers[name] = value;
          },
        }),
      }),
    },
    headers,
  };
}

describe('HttpCacheInterceptor', () => {
  const interceptor = new HttpCacheInterceptor();
  const next = { handle: () => of({ ok: true }) };

  it('sets the public catalog policy on GET /customer/models', () => {
    const { context, headers } = httpContext({ url: '/api/customer/models' });
    interceptor.intercept(context as never, next as never);
    expect(headers['Cache-Control']).toBe(
      'public, max-age=60, stale-while-revalidate=300'
    );
  });

  it('does not override a Cache-Control header already set by the handler', () => {
    const { context, headers } = httpContext({
      url: '/api/files/shirt.png',
      existing: 'public, max-age=31536000, immutable',
    });
    interceptor.intercept(context as never, next as never);
    expect(headers['Cache-Control']).toBe('public, max-age=31536000, immutable');
  });

  it('marks authenticated order reads as no-store', () => {
    const { context, headers } = httpContext({ url: '/api/customer/orders' });
    interceptor.intercept(context as never, next as never);
    expect(headers['Cache-Control']).toBe('no-store');
  });
});
