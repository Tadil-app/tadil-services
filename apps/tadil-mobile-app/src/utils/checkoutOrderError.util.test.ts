import { describe, expect, it } from "vitest";
import {
  CITY_NOT_SERVICEABLE_API_MESSAGE,
  apiErrorMessage,
  isUncoveredZoneError,
} from "./checkoutOrderError.util";

describe("checkout order errors", () => {
  it("reads the uncovered-zone API rejection", () => {
    const error = {
      response: {
        data: {
          statusCode: 400,
          message: CITY_NOT_SERVICEABLE_API_MESSAGE,
          error: "Bad Request",
        },
      },
    };

    expect(apiErrorMessage(error)).toBe(CITY_NOT_SERVICEABLE_API_MESSAGE);
    expect(isUncoveredZoneError(error)).toBe(true);
  });

  it("does not treat a generic create failure as an uncovered zone", () => {
    expect(
      isUncoveredZoneError({
        response: { data: { message: "Could not settle the previous checkout" } },
      })
    ).toBe(false);
    expect(isUncoveredZoneError(new Error("network"))).toBe(false);
  });
});
