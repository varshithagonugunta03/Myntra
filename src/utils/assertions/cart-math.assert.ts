import { expect } from '@playwright/test';
import { CartPriceBreakdown } from '@app-types/cart.types';

/**
 * Verifies cart math invariant:
 * Total MRP - Discount on MRP - Coupon Discount (when present) + Platform Fee === Total Amount
 */
export function assertCartPriceMath(breakdown: CartPriceBreakdown): void {
  const expectedTotal =
    breakdown.totalMrp -
    breakdown.discountOnMrp -
    breakdown.couponDiscount +
    breakdown.platformFee;

  const couponSegment =
    breakdown.couponDiscount > 0 ? ` - Coupon Discount (${breakdown.couponDiscount})` : '';
  expect(
    breakdown.totalAmount,
    `Expected Total MRP (${breakdown.totalMrp}) - Discount (${breakdown.discountOnMrp})${couponSegment} + Platform Fee (${breakdown.platformFee}) = ${expectedTotal}, got ${breakdown.totalAmount}`,
  ).toBe(expectedTotal);
}
