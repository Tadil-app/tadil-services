import { describe, expect, it } from "vitest";
import {
  NATIVE_PAYMENT_RETURN_URL,
  moyasarCallbackUrl,
  moyasarLiveKeyRequiresHttps,
} from "./moyasarCallback.util";

describe("moyasarCallbackUrl", () => {
  it("keeps the hosted website on its own verification route", () => {
    expect(
      moyasarCallbackUrl({
        origin: "https://tadil-mobile-app-production-1db5.up.railway.app",
        nativeApp: false,
      })
    ).toBe(
      "https://tadil-mobile-app-production-1db5.up.railway.app/customer/checkout/verify"
    );
  });

  it.each([
    "capacitor://localhost",
    "http://localhost",
    "https://localhost",
  ])("sends the native app from %s to the HTTPS return page", (origin) => {
    expect(
      moyasarCallbackUrl({
        origin,
        nativeApp: true,
      })
    ).toBe(NATIVE_PAYMENT_RETURN_URL);
  });
});

describe("moyasarLiveKeyRequiresHttps", () => {
  it("blocks a live key on http", () => {
    expect(
      moyasarLiveKeyRequiresHttps({
        publishableKey: "pk_live_example",
        protocol: "http:",
      })
    ).toBe(true);
  });

  it("allows a live key on https and a test key on http", () => {
    expect(
      moyasarLiveKeyRequiresHttps({
        publishableKey: "pk_live_example",
        protocol: "https:",
      })
    ).toBe(false);
    expect(
      moyasarLiveKeyRequiresHttps({
        publishableKey: "pk_test_example",
        protocol: "http:",
      })
    ).toBe(false);
  });
});
