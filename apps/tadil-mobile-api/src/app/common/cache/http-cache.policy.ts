const PUBLIC_CATALOG =
  /^\/api\/customer\/(models(?:\/[^/]+\/images)?|alterations|delivery-fee)\/?$/;
const PUBLIC_LOCATIONS = /^\/api\/locations(?:\/.*)?$/;
const PUBLIC_FILES = /^\/api\/files\/[^/]+\/?$/;

export function httpCacheControl(method: string, path: string): string | undefined {
  if (method !== 'GET' && method !== 'HEAD') return 'no-store';

  const pathname = path.split('?')[0] ?? path;

  if (PUBLIC_FILES.test(pathname)) return undefined;

  if (PUBLIC_CATALOG.test(pathname)) {
    return 'public, max-age=60, stale-while-revalidate=300';
  }

  if (/^\/api\/locations\/(?:cities|districts)\/[^/]+\/boundary\/?$/.test(pathname)) {
    return 'public, max-age=86400, stale-while-revalidate=86400';
  }

  if (PUBLIC_LOCATIONS.test(pathname)) {
    return 'public, max-age=30, stale-while-revalidate=120';
  }

  return 'no-store';
}
