import { describe, expect, it } from "vitest";
import { bearerFromHeaders, redirectForSignedInUser, unauthorizedSessionAction } from "./sessionAccess.util";

describe("unauthorized session", () => {
  it("keeps a login that was saved on the phone after the failed request", () => {
    expect(unauthorizedSessionAction("old-token", "old-token", "new-token")).toBe("restore");
  });

  it("signs out only when the phone still holds the refused token", () => {
    expect(unauthorizedSessionAction("dead-token", "dead-token", "dead-token")).toBe("sign-out");
    expect(unauthorizedSessionAction("dead-token", "dead-token", "")).toBe("sign-out");
  });

  it("ignores a stale request and a call that carried no token", () => {
    expect(unauthorizedSessionAction("live-token", "old-token", "live-token")).toBe("ignore");
    expect(unauthorizedSessionAction("live-token", "", "live-token")).toBe("ignore");
  });
});

describe("bearer extraction", () => {
  it("reads an Axios headers object", () => {
    expect(bearerFromHeaders({ Authorization: "Bearer abc" })).toBe("abc");
    expect(bearerFromHeaders({ get: (name: string) => (name === "authorization" ? "Bearer xyz" : undefined) })).toBe(
      "xyz",
    );
  });
});

describe("signed-in redirect", () => {
  it("sends a tailor back to their order and nowhere else", () => {
    expect(redirectForSignedInUser("tailor", "/tailor/orders/TAD-1")).toBe("/tailor/orders/TAD-1");
    expect(redirectForSignedInUser("tailor", "/customer/orders/TAD-1")).toBeUndefined();
    expect(redirectForSignedInUser("tailor", "//evil.example")).toBeUndefined();
    expect(redirectForSignedInUser("customer", "/customer/orders/TAD-1")).toBe("/customer/orders/TAD-1");
  });
});
