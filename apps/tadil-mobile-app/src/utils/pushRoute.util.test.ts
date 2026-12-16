import { describe, expect, it } from "vitest";
import { getPushOrderPath, isChatPush, isPushRole } from "./pushRoute.util";

describe("order push routes", () => {
  it("opens the order for the role the alert was meant for", () => {
    expect(getPushOrderPath("tailor", { type: "tailor.orderAvailable", reference: "TAD-123456" })).toBe(
      "/tailor/orders/TAD-123456",
    );
    expect(getPushOrderPath("courier", { type: "courier.returnAvailable", reference: "TAD 1" })).toBe(
      "/courier/orders/TAD%201",
    );
    expect(getPushOrderPath("customer", { type: "customer.chatMessage", reference: "TAD-9" })).toBe(
      "/customer/orders/TAD-9",
    );
  });

  it("opens chat alerts on the same order screen", () => {
    expect(getPushOrderPath("courier", { type: "courier.chatMessage", reference: "TAD-1", channel: "COURIER" })).toBe(
      "/courier/orders/TAD-1",
    );
  });

  it("falls back to the order list without a reference", () => {
    expect(getPushOrderPath("courier", { type: "courier.pickupAvailable" })).toBe("/courier/orders");
    expect(getPushOrderPath("customer", { type: "customer.chatMessage" })).toBe("/customer/orders");
  });

  it("reads an iOS payload whose data is nested", () => {
    expect(
      getPushOrderPath("tailor", {
        data: { type: "tailor.orderAvailable", reference: "TAD-7" },
      }),
    ).toBe("/tailor/orders/TAD-7");
  });

  it("ignores alerts for another role or an unknown payload", () => {
    expect(getPushOrderPath("tailor", { type: "courier.pickupAvailable", reference: "TAD-1" })).toBeUndefined();
    expect(getPushOrderPath("customer", { type: "tailor.orderAssigned", reference: "TAD-1" })).toBeUndefined();
    expect(getPushOrderPath("tailor", null)).toBeUndefined();
  });

  it("knows which roles get pushes", () => {
    expect(isPushRole("tailor")).toBe(true);
    expect(isPushRole("courier")).toBe(true);
    expect(isPushRole("customer")).toBe(true);
  });

  it("detects chat payloads", () => {
    expect(isChatPush({ type: "courier.chatMessage" })).toBe(true);
    expect(isChatPush({ type: "courier.pickupAvailable" })).toBe(false);
  });
});
