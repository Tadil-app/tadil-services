/** Server rejection when the saved address is outside tailor + courier coverage. */
export const CITY_NOT_SERVICEABLE_API_MESSAGE =
  "Service is not available in this city yet";

export function apiErrorMessage(error: unknown): string {
  const message = (
    error as { response?: { data?: { message?: unknown } } }
  )?.response?.data?.message;

  if (typeof message === "string") return message;
  if (Array.isArray(message)) {
    return message.filter((entry) => typeof entry === "string").join(" ");
  }
  if (error instanceof Error) return error.message;
  return "";
}

export function isUncoveredZoneError(error: unknown): boolean {
  return apiErrorMessage(error).includes(CITY_NOT_SERVICEABLE_API_MESSAGE);
}
