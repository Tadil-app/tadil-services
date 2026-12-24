import type { OrderNotificationsFilterState } from "./OrderNotificationsFilters.vue";

const DEFAULT_PERIOD_DAYS = 5;

// Local calendar day as YYYY-MM-DD, the format date inputs expect.
const toDateInput = (date: Date) => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

export const createDefaultFilters = (): OrderNotificationsFilterState => {
  const today = new Date();
  const from = new Date(today);
  // Both bounds are inclusive, so today counts as one of the days.
  from.setDate(from.getDate() - (DEFAULT_PERIOD_DAYS - 1));

  return {
    search: "",
    event: "all",
    reaction: "all",
    status: "all",
    tailorId: "",
    courierId: "",
    dateFrom: toDateInput(from),
    dateTo: toDateInput(today),
  };
};
