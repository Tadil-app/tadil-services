/**
 * @vitest-environment jsdom
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const html = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), "../../public/payment-return.html"),
  "utf8",
);
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
if (!script) throw new Error("Payment return script is missing");

interface NativeBridge {
  isNativePlatform(): boolean;
  getServerUrl(): string;
  Plugins?: {
    Preferences?: {
      get(options: { key: string }): Promise<{ value: string | null }>;
    };
  };
}

async function openReturnPage({
  capacitor,
  search = "?id=payment-123&status=paid&message=APPROVED",
  language = "en",
  savedLocale = "en",
  storageFails = false,
  navigationFails = false,
}: {
  capacitor?: NativeBridge;
  search?: string;
  language?: string;
  savedLocale?: string | null;
  storageFails?: boolean;
  navigationFails?: boolean;
} = {}) {
  const page = new DOMParser().parseFromString(html, "text/html");
  const replace = vi.fn((_target: string) => {
    if (navigationFails) throw new Error("Navigation blocked");
  });
  const error = vi.fn();
  const getPreference = vi.fn().mockResolvedValue({ value: savedLocale });
  const getItem = vi.fn((_key: string) => {
    if (storageFails) throw new Error("Storage blocked");
    return savedLocale;
  });
  const bridge = capacitor && {
    Plugins: { Preferences: { get: getPreference } },
    ...capacitor,
  };
  await runInNewContext(script!, {
    document: page,
    navigator: { language },
    window: {
      Capacitor: bridge,
      localStorage: { getItem },
      location: { search, replace },
    },
    URL,
    URLSearchParams,
    setTimeout,
    clearTimeout,
    console: { error },
  });
  return { page, replace, error, getPreference, getItem };
}

describe("hosted payment return", () => {
  it.each(["capacitor://localhost", "https://localhost", "http://localhost"])(
    "reloads the local verification page in the native WebView at %s",
    async (origin) => {
      const search = "?id=payment-123&status=paid&message=Paid%20%26%20approved";
      const { page, replace, error } = await openReturnPage({
        capacitor: { isNativePlatform: () => true, getServerUrl: () => origin },
        search,
      });
      const expected = `${origin}/customer/checkout/verify${search}`;
      expect(replace).toHaveBeenCalledOnce();
      expect(replace).toHaveBeenCalledWith(expected);
      expect(page.querySelector("a")?.href).toBe(expected);
      expect(error).not.toHaveBeenCalled();
    },
  );

  it("uses the application deep link outside the native WebView", async () => {
    const { page, replace } = await openReturnPage();
    const expected = "tadil://checkout/verify?id=payment-123&status=paid&message=APPROVED";
    expect(replace).toHaveBeenCalledWith(expected);
    expect(page.querySelector("a")?.href).toBe(expected);
    expect(page.body.textContent).toContain("Check your orders before attempting another payment.");
  });

  it("does not mistake the browser Capacitor shim for the native bridge", async () => {
    const getServerUrl = vi.fn(() => "https://localhost");
    const { replace } = await openReturnPage({
      capacitor: { isNativePlatform: () => false, getServerUrl },
    });
    expect(replace.mock.calls[0][0]).toMatch(/^tadil:\/\/checkout\/verify/);
    expect(getServerUrl).not.toHaveBeenCalled();
  });

  it.each(["failed", "initiated", "cancelled"])("preserves the provider status %s without claiming success", async (status) => {
    const { page, replace } = await openReturnPage({
      capacitor: { isNativePlatform: () => true, getServerUrl: () => "capacitor://localhost" },
      search: `?id=payment-123&status=${status}`,
    });
    expect(replace).toHaveBeenCalledWith(`capacitor://localhost/customer/checkout/verify?id=payment-123&status=${status}`);
    expect(page.getElementById("return-status")?.textContent).toBe("Open Tadil to verify your payment and order.");
  });

  it("keeps a visible recovery link when automatic navigation is blocked", async () => {
    const { page, error } = await openReturnPage({ navigationFails: true });
    expect(error).toHaveBeenCalledOnce();
    expect(page.getElementById("return-status")?.textContent).toContain("Automatic return is unavailable");
    expect(page.querySelector("a")?.href).toContain("id=payment-123");
    expect(page.querySelector("a")?.textContent).toBe("Open Tadil");
  });

  it("keeps the local verification link and payment query when native navigation throws", async () => {
    const { page, replace, error } = await openReturnPage({
      capacitor: { isNativePlatform: () => true, getServerUrl: () => "capacitor://localhost" },
      search: "?id=payment-123&status=failed&message=DECLINED",
      navigationFails: true,
    });
    const target = "capacitor://localhost/customer/checkout/verify?id=payment-123&status=failed&message=DECLINED";
    expect(replace).toHaveBeenCalledWith(target);
    expect(page.querySelector("a")?.href).toBe(target);
    expect(error).toHaveBeenCalledOnce();
    expect(page.getElementById("return-status")?.textContent).toContain("Reopen Tadil");
  });

  it("uses the local verification route instead of a path or query in the bridge URL", async () => {
    const { replace } = await openReturnPage({
      capacitor: { isNativePlatform: () => true, getServerUrl: () => "capacitor://localhost/old?stale=1#old" },
      search: "?id=payment-123&status=paid",
    });
    expect(replace).toHaveBeenCalledWith("capacitor://localhost/customer/checkout/verify?id=payment-123&status=paid");
  });

  it.each(["https://example.com", "javascript:alert(1)", "https://user:password@localhost", "not a URL"])(
    "rejects an invalid native origin %s and leaves recovery instructions",
    async (origin) => {
      const { page, replace, error } = await openReturnPage({
        capacitor: { isNativePlatform: () => true, getServerUrl: () => origin },
      });
      expect(replace).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledOnce();
      expect(page.getElementById("return-status")?.textContent).toContain("Reopen Tadil");
    },
  );

  it.each([
    ["ar", "rtl"],
    ["en", "ltr"],
    ["hi", "ltr"],
    ["bn", "ltr"],
    ["ur", "rtl"],
  ])("uses the native Settings language %s instead of the phone language", async (locale, direction) => {
    const { page, getPreference, getItem } = await openReturnPage({
      capacitor: { isNativePlatform: () => true, getServerUrl: () => "capacitor://localhost" },
      savedLocale: locale,
      language: locale === "en" ? "ar-SA" : "en-GB",
    });
    expect(getPreference).toHaveBeenCalledWith({ key: "locale" });
    expect(getItem).not.toHaveBeenCalled();
    expect(page.documentElement.lang).toBe(locale);
    expect(page.documentElement.dir).toBe(direction);
    expect(page.querySelector("h1")?.textContent).toBeTruthy();
    expect(page.querySelector("a")?.textContent).toBeTruthy();
  });

  it("uses the browser Settings cache instead of the browser language", async () => {
    const { page, getItem, getPreference } = await openReturnPage({
      savedLocale: "ur",
      language: "en-GB",
    });
    expect(getItem).toHaveBeenCalledWith("locale");
    expect(getPreference).not.toHaveBeenCalled();
    expect(page.documentElement.lang).toBe("ur");
    expect(page.documentElement.dir).toBe("rtl");
  });

  it.each([null, "fr", "__proto__"])("uses the app default for an absent or unsupported setting %s", async (savedLocale) => {
    const { page, replace } = await openReturnPage({ savedLocale, language: "en-GB" });
    expect(page.documentElement.lang).toBe("ar");
    expect(page.documentElement.dir).toBe("rtl");
    expect(replace).toHaveBeenCalledOnce();
  });

  it("still returns to the app when browser storage is blocked", async () => {
    const { page, replace, error } = await openReturnPage({ storageFails: true });
    expect(error).toHaveBeenCalledWith("Could not read the Tadil language setting", expect.any(Error));
    expect(page.documentElement.lang).toBe("ar");
    expect(replace).toHaveBeenCalledOnce();
  });

  it("still reloads the native app if the Preferences plugin is unavailable", async () => {
    const { page, replace, error } = await openReturnPage({
      capacitor: { isNativePlatform: () => true, getServerUrl: () => "capacitor://localhost", Plugins: {} },
    });
    expect(error).toHaveBeenCalledOnce();
    expect(page.documentElement.lang).toBe("ar");
    expect(replace.mock.calls[0][0]).toMatch(/^capacitor:\/\/localhost\/customer\/checkout\/verify\?/);
  });

  it("does not let a stalled native preference read block the payment return", async () => {
    vi.useFakeTimers();
    try {
      const pending = openReturnPage({
        capacitor: {
          isNativePlatform: () => true,
          getServerUrl: () => "capacitor://localhost",
          Plugins: { Preferences: { get: () => new Promise(() => {}) } },
        },
      });
      await vi.advanceTimersByTimeAsync(1000);
      const { page, replace, error } = await pending;
      expect(error).toHaveBeenCalledOnce();
      expect(page.documentElement.lang).toBe("ar");
      expect(replace.mock.calls[0][0]).toMatch(/^capacitor:\/\/localhost\/customer\/checkout\/verify\?/);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps navigation errors in the saved app language", async () => {
    const { page, error } = await openReturnPage({
      capacitor: { isNativePlatform: () => true, getServerUrl: () => "capacitor://localhost" },
      savedLocale: "en",
      language: "ar-SA",
      navigationFails: true,
    });
    expect(error).toHaveBeenCalledOnce();
    expect(page.documentElement.lang).toBe("en");
    expect(page.getElementById("return-status")?.textContent).toContain("Automatic return is unavailable");
    expect(page.querySelector("a")?.textContent).toBe("Open Tadil");
  });

  it("never renders callback messages as markup or uses query parameters as a redirect destination", async () => {
    const { page, replace } = await openReturnPage({
      search: "?id=payment-123&status=paid&message=%3Cimg%20src=x%20onerror=alert(1)%3E&return_url=https://example.com",
    });
    expect(page.querySelector("img")).toBeNull();
    expect(replace.mock.calls[0][0]).toMatch(/^tadil:\/\/checkout\/verify\?/);
  });

  it("has useful content and a recovery action even before JavaScript runs", () => {
    const page = new DOMParser().parseFromString(html, "text/html");
    expect(page.querySelector("main h1")?.textContent).toBe("Return to Tadil");
    expect(page.querySelector("main a")?.textContent).toBe("Open Tadil");
    expect(page.querySelector('meta[name="viewport"]')?.getAttribute("content")).toBe("width=device-width, initial-scale=1");
  });
});
