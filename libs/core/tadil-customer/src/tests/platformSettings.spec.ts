import {
  deliverySurplus,
  orderMoneyBreakdown,
  ratesSumTo100,
  tailorPayout,
  transportationFee,
} from '@tadil-common';

/** Defaults from Tadil_Financial_Formulas.xlsx (الإعدادات). */
const s = {
  freeDeliveryThreshold: 0,
  courierBasePayout: 7.5,
  tailorCommissionRate: 60,
  tadilCommissionRate: 27,
  courierCommissionRate: 13,
};

describe('transportationFee', () => {
  it('matches Excel example 50: max(15 − 6.5, 0) = 8.5', () => {
    expect(transportationFee(50, s)).toBe(8.5);
  });
  it('matches Excel example 100: max(15 − 13, 0) = 2', () => {
    expect(transportationFee(100, s)).toBe(2);
  });
  it('matches Excel example 200: funding covers both trips → 0', () => {
    expect(transportationFee(200, s)).toBe(0);
  });
  it('never goes negative', () => {
    expect(transportationFee(140, { ...s, courierCommissionRate: 50 })).toBe(0);
  });
});

describe('deliverySurplus', () => {
  it('is the excess funding when it exceeds courier pay', () => {
    expect(deliverySurplus(200, s)).toBe(11);
    expect(deliverySurplus(100, s)).toBe(0);
  });
});

describe('orderMoneyBreakdown', () => {
  it('matches Excel column C (items 100): fee 2, total 102', () => {
    expect(orderMoneyBreakdown(100, s)).toEqual({
      itemsTotal: 100,
      tailor: 60,
      tadil: 27,
      deliveryFunding: 13,
      courierPickup: 7.5,
      courierReturn: 7.5,
      courierPay: 15,
      customerDeliveryFee: 2,
      deliverySurplus: 0,
      customerTotal: 102,
    });
  });
});

describe('ratesSumTo100', () => {
  it('accepts the Excel split', () => {
    expect(ratesSumTo100(s)).toBe(true);
  });
  it('rejects an incomplete split', () => {
    expect(ratesSumTo100({ ...s, tadilCommissionRate: 20 })).toBe(false);
  });
});

describe('tailorPayout', () => {
  it('uses the tailor own rate, else the global one', () => {
    expect(tailorPayout(100, 20, s)).toBe(20);
    expect(tailorPayout(100, null, s)).toBe(60);
    expect(tailorPayout(100, 0, s)).toBe(0);
  });
});
