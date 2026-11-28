/** Admin-set money rules, stored as a single row. */
export interface PlatformSettings {
  /**
   * Legacy field. Free delivery is now emergent: the customer fee is 0 when
   * delivery funding covers both courier trips (see transportationFee).
   * Kept for DB compatibility; ignored by fee math.
   */
  freeDeliveryThreshold: number;
  /** Paid to the driver for each trip (SAR). Pickup and return are two trips. */
  courierBasePayout: number;
  /** Tailor's share of the items total (%). Excel: 60. */
  tailorCommissionRate: number;
  /** Tadil's base share of the items total before rounding residual (%). Excel: 27. */
  tadilCommissionRate: number;
  /**
   * Share of the items total reserved to fund delivery (%). Excel: 13.
   * This is the total allocation for both trips, not a per-trip rate.
   */
  courierCommissionRate: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Both trips together (pickup + return). */
export function courierTripsPayout(s: PlatformSettings): number {
  return round2(s.courierBasePayout * 2);
}

/** Portion of the items total reserved to fund delivery (SAR). */
export function deliveryFunding(itemsTotal: number, s: PlatformSettings): number {
  return round2((itemsTotal * s.courierCommissionRate) / 100);
}

/**
 * Transportation fee charged to the customer.
 * fee = max(courier trips payout − delivery funding, 0).
 * Free delivery when funding covers both trips (no separate threshold).
 */
export function transportationFee(itemsTotal: number, s: PlatformSettings): number {
  return round2(Math.max(courierTripsPayout(s) - deliveryFunding(itemsTotal, s), 0));
}

/** Surplus when delivery funding exceeds courier pay; belongs to Tadil's support balance. */
export function deliverySurplus(itemsTotal: number, s: PlatformSettings): number {
  return round2(Math.max(deliveryFunding(itemsTotal, s) - courierTripsPayout(s), 0));
}

/** Tailor's net payout: their rate (own, else global) of the items total. */
export function tailorPayout(
  itemsTotal: number,
  ownRate: number | null | undefined,
  s: PlatformSettings
): number {
  return round2((itemsTotal * (ownRate ?? s.tailorCommissionRate)) / 100);
}

/** Tadil's base share before the rounding residual is applied. */
export function tadilBaseShare(itemsTotal: number, s: PlatformSettings): number {
  return round2((itemsTotal * s.tadilCommissionRate) / 100);
}

/**
 * Full money split for an order's items total, matching Tadil_Financial_Formulas.
 * Rounding residual (items − tailor − tadil base − delivery funding) is added to Tadil.
 * Pass `tailorOwnRate` when the assigned tailor has a personal commission.
 */
export function orderMoneyBreakdown(
  itemsTotal: number,
  s: PlatformSettings,
  tailorOwnRate?: number | null
) {
  const tailor = tailorPayout(itemsTotal, tailorOwnRate, s);
  const tadilBase = tadilBaseShare(itemsTotal, s);
  const funding = deliveryFunding(itemsTotal, s);
  const roundingResidual = round2(itemsTotal - (tailor + tadilBase + funding));
  const tadil = round2(tadilBase + roundingResidual);
  const courierPickup = round2(s.courierBasePayout);
  const courierReturn = round2(s.courierBasePayout);
  const courierPay = round2(courierPickup + courierReturn);
  const fee = transportationFee(itemsTotal, s);
  const surplus = deliverySurplus(itemsTotal, s);
  return {
    itemsTotal: round2(itemsTotal),
    tailor,
    tadil,
    deliveryFunding: funding,
    courierPickup,
    courierReturn,
    courierPay,
    customerDeliveryFee: fee,
    deliverySurplus: surplus,
    customerTotal: round2(itemsTotal + fee),
  };
}

/** Rates that must sum to 100% before settings can be saved. */
export function ratesSumTo100(s: Pick<
  PlatformSettings,
  'tailorCommissionRate' | 'tadilCommissionRate' | 'courierCommissionRate'
>): boolean {
  return Math.abs(s.tailorCommissionRate + s.tadilCommissionRate + s.courierCommissionRate - 100) < 1e-6;
}
