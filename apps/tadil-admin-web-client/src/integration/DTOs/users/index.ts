export * from "./displayUser.dto";
export * from "./workerCoverage.dto";
export * from "./createUser.dto";
export * from "./updateUser.dto";
export * from "./paginatedUsers.dto";
export * from "./updateSorting.dto";

export const ROLE = {
  TAILOR: "tailor",
  CUSTOMER: "customer",
  COURIER: "courier",
} as const;
export type RoleType = (typeof ROLE)[keyof typeof ROLE];
