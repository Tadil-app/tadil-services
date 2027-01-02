import { describe, expect, it } from "vitest";
import {
  adminHttpErrorReport,
  shouldReportAdminHttpError,
} from "./httpErrorAlert.util";

describe("admin HTTP error alerts", () => {
  it("reports upload rejections and server errors", () => {
    expect(shouldReportAdminHttpError(413, "/api/models/1/images/add")).toBe(
      true,
    );
    expect(shouldReportAdminHttpError(502, "/api/models")).toBe(true);
  });

  it("ignores ordinary client errors and the alert endpoint itself", () => {
    expect(shouldReportAdminHttpError(403, "/api/models/create")).toBe(false);
    expect(shouldReportAdminHttpError(413, "/api/ops/http-errors")).toBe(false);
  });

  it("builds a report from the failed dashboard request", () => {
    expect(
      adminHttpErrorReport({
        config: {
          method: "post",
          url: "/api/models/147994f1-b9ac-47bc-a8e9-7d2371e22203/images/add",
        },
        response: { status: 413 },
      }),
    ).toEqual({
      status: 413,
      method: "POST",
      path: "/api/models/147994f1-b9ac-47bc-a8e9-7d2371e22203/images/add",
    });
  });
});
