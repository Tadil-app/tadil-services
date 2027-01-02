const ALERT_PATH = "/api/ops/http-errors";

export function shouldReportAdminHttpError(
  status?: number,
  url?: string,
): boolean {
  if (status !== 413 && !(typeof status === "number" && status >= 500)) {
    return false;
  }
  const path = requestPath(url);
  return Boolean(path) && path !== ALERT_PATH;
}

export function adminHttpErrorReport(error: {
  config?: { method?: string; url?: string; baseURL?: string };
  response?: { status?: number };
}): { status: number; method: string; path: string } | null {
  const status = error.response?.status;
  const path = requestPath(error.config?.url, error.config?.baseURL);
  if (!status || !path || !shouldReportAdminHttpError(status, path)) return null;
  return {
    status,
    method: (error.config?.method || "GET").toUpperCase(),
    path,
  };
}

function requestPath(url?: string, baseURL?: string): string | undefined {
  if (!url) return undefined;
  try {
    const resolved = new URL(url, baseURL || "https://admin.local");
    return resolved.pathname;
  } catch {
    const path = url.split("?")[0];
    if (!path) return undefined;
    return path.startsWith("/") ? path : `/${path}`;
  }
}
