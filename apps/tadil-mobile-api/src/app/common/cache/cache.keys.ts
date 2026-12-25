/** Shared Redis namespaces. Admin writes bump the matching version key. */
export const CACHE_NS = {
  catalog: 'catalog',
  coverage: 'coverage',
  settings: 'settings',
} as const;

export type CacheNamespace = (typeof CACHE_NS)[keyof typeof CACHE_NS];

export const CACHE_TTL = {
  catalog: 60,
  coverage: 30,
  settings: 60,
  locations: 60,
  boundary: 3600,
} as const;

export function versionKey(ns: CacheNamespace): string {
  return `ver:${ns}`;
}
