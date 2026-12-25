const PUBLIC_GET =
  /^\/api\/(?:customer\/(?:models(?:\/[^/]+\/images)?|alterations|delivery-fee)|locations(?:\/.*)?|files\/[^/]+)\/?$/;

/** Public GETs must not send Authorization: Railway CDN skips authenticated requests. */
export function isPublicCacheableRequest(method: string | undefined, url: string | undefined) {
  if ((method ?? "get").toLowerCase() !== "get") return false;
  if (!url) return false;
  const path = url.split("?")[0] ?? url;
  const normalized = path.startsWith("http")
    ? path.replace(/^https?:\/\/[^/]+/, "")
    : path;
  return PUBLIC_GET.test(normalized);
}

/** Railway CDN never caches requests that carry Authorization. */
export function stripAuthorizationForPublicCache(config: {
  method?: string;
  url?: string;
  headers?: { Authorization?: unknown; authorization?: unknown } | null;
}) {
  if (!isPublicCacheableRequest(config.method, config.url) || !config.headers) {
    return;
  }
  delete config.headers.Authorization;
  delete config.headers.authorization;
}
