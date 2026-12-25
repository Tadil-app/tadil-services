/** Shared Redis namespaces. Admin writes bump the matching version key. */
export const CACHE_NS = {
  catalog: 'catalog',
  coverage: 'coverage',
  settings: 'settings',
} as const;

export type CacheNamespace = (typeof CACHE_NS)[keyof typeof CACHE_NS];

export function versionKey(ns: CacheNamespace): string {
  return `ver:${ns}`;
}
