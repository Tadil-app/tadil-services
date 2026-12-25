import { describe, expect, it } from "vitest";
import {
  isPublicCacheableRequest,
  stripAuthorizationForPublicCache,
} from "./publicApiCache.util";

describe("isPublicCacheableRequest", () => {
  it.each([
    "/api/customer/models",
    "/api/customer/models?category=men",
    "/api/customer/models/abc/images",
    "/api/customer/alterations?sectionId=1",
    "/api/customer/delivery-fee?itemsTotal=10",
    "/api/locations/cities?servedOnly=true",
    "/api/locations/cities/1/coverage",
    "https://api.example.com/api/files/model.jpg",
  ])("treats %s as a public cacheable GET", (url) => {
    expect(isPublicCacheableRequest("get", url)).toBe(true);
  });

  it.each([
    ["/api/customer/orders", "get"],
    ["/api/auth/me", "get"],
    ["/api/locations/waitlist", "post"],
    ["/api/customer/models", "post"],
  ])("keeps auth on %s %s", (url, method) => {
    expect(isPublicCacheableRequest(method, url)).toBe(false);
  });
});

describe("stripAuthorizationForPublicCache", () => {
  it("drops the bearer token on public catalog GETs", () => {
    const config = {
      method: "get",
      url: "/api/customer/models",
      headers: { Authorization: "Bearer secret" },
    };
    stripAuthorizationForPublicCache(config);
    expect(config.headers.Authorization).toBeUndefined();
  });

  it("keeps the bearer token on private order GETs", () => {
    const config = {
      method: "get",
      url: "/api/customer/orders",
      headers: { Authorization: "Bearer secret" },
    };
    stripAuthorizationForPublicCache(config);
    expect(config.headers.Authorization).toBe("Bearer secret");
  });
});
