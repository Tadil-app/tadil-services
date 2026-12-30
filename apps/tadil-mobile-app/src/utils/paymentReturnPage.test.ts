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
}

function openReturnPage({
  capacitor,
  search = "?id=payment-123&status=paid&message=APPROVED",
  language = "en",
  navigationFails = false,
}: {
  capacitor?: NativeBridge;
  search?: string;
  language?: string;
  navigationFails?: boolean;
} = {}) {
  const page = new DOMParser().parseFromString(html, "text/html");
  const replace = vi.fn((_target: string) => {
    if (navigationFails) throw new Error("Navigation blocked");
  });
  const error = vi.fn();
  runInNewContext(script!, {
    document: page,
    navigator: { language },
    window: { Capacitor: capacitor, location: { search, replace } },
    URL,
    URLSearchParams,
    console: { error },
  });
  return { page, replace, error };
}

describe("hosted payment return", () => {
  it.each(["capacitor://localhost", "https://localhost", "http://localhost"])(
    "reloads the local verification page in the native WebView at %s",
    (origin) => {
      const search = "?id=payment-123&status=paid&message=Paid%20%26%20approved";
      const { page, replace, error } = openReturnPage({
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

  it("uses the application deep link outside the native WebView", () => {
    const { page, replace } = openReturnPage();
    const expected = "tadil://checkout/verify?id=payment-123&status=paid&message=APPROVED";
    expect(replace).toHaveBeenCalledWith(expected);
    expect(page.querySelector("a")?.href).toBe(expected);
    expect(page.body.textContent).toContain("Check your orders before attempting another payment.");
  });

  it("does not mistake the browser Capacitor shim for the native bridge", () => {
    const getServerUrl = vi.fn(() => "https://localhost");
    const { replace } = openReturnPage({
      capacitor: { isNativePlatform: () => false, getServerUrl },
    });
    expect(replace.mock.calls[0][0]).toMatch(/^tadil:\/\/checkout\/verify/);
    expect(getServerUrl).not.toHaveBeenCalled();
  });

  it.each(["failed", "initiated", "cancelled"])("preserves the provider status %s without claiming success", (status) => {
    const { page, replace } = openReturnPage({
      capacitor: { isNativePlatform: () => true, getServerUrl: () => "capacitor://localhost" },
      search: `?id=payment-123&status=${status}`,
    });
    expect(replace).toHaveBeenCalledWith(`capacitor://localhost/customer/checkout/verify?id=payment-123&status=${status}`);
    expect(page.getElementById("return-status")?.textContent).toBe("Open Tadil to verify your payment and order.");
  });

  it("keeps a visible recovery link when automatic navigation is blocked", () => {
    const { page, error } = openReturnPage({ navigationFails: true });
    expect(error).toHaveBeenCalledOnce();
    expect(page.getElementById("return-status")?.textContent).toContain("Automatic return is unavailable");
    expect(page.querySelector("a")?.href).toContain("id=payment-123");
    expect(page.querySelector("a")?.textContent).toBe("Open Tadil");
  });

  it("keeps the local verification link and payment query when native navigation throws", () => {
    const { page, replace, error } = openReturnPage({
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

  it("uses the local verification route instead of a path or query in the bridge URL", () => {
    const { replace } = openReturnPage({
      capacitor: { isNativePlatform: () => true, getServerUrl: () => "capacitor://localhost/old?stale=1#old" },
      search: "?id=payment-123&status=paid",
    });
    expect(replace).toHaveBeenCalledWith("capacitor://localhost/customer/checkout/verify?id=payment-123&status=paid");
  });

  it.each(["https://example.com", "javascript:alert(1)", "https://user:password@localhost", "not a URL"])(
    "rejects an invalid native origin %s and leaves recovery instructions",
    (origin) => {
      const { page, replace, error } = openReturnPage({
        capacitor: { isNativePlatform: () => true, getServerUrl: () => origin },
      });
      expect(replace).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledOnce();
      expect(page.getElementById("return-status")?.textContent).toContain("Reopen Tadil");
    },
  );

  it.each([
    ["ar-SA", "ar", "rtl"],
    ["en-GB", "en", "ltr"],
    ["hi-IN", "hi", "ltr"],
    ["bn-BD", "bn", "ltr"],
    ["ur-PK", "ur", "rtl"],
    ["fr-FR", "ar", "rtl"],
  ])("localizes the recovery page for %s", (language, locale, direction) => {
    const { page } = openReturnPage({ language });
    expect(page.documentElement.lang).toBe(locale);
    expect(page.documentElement.dir).toBe(direction);
    expect(page.querySelector("h1")?.textContent).toBeTruthy();
    expect(page.querySelector("a")?.textContent).toBeTruthy();
  });

  it("never renders callback messages as markup or uses query parameters as a redirect destination", () => {
    const { page, replace } = openReturnPage({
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
