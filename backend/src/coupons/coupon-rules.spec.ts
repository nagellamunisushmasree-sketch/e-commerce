import {
  CouponApplicableTo,
  CouponDiscountType,
} from '../generated/prisma/enums.js';
import { getCouponDiscount, type CouponRule } from './coupon-rules.js';

const makeCoupon = (overrides: Partial<CouponRule> = {}): CouponRule => ({
  isActive: true,
  startDate: null,
  endDate: null,
  discountType: CouponDiscountType.PRECENTAGE,
  discountValue: 20,
  minimumOrderAmount: 1000,
  applicableTo: CouponApplicableTo.ALL,
  applicableCategory: null,
  usageLimitPerCustomer: 1,
  totalUsageLimit: null,
  weekendsOnly: false,
  ...overrides,
});

const context = {
  items: [
    { quantity: 1, product: { price: 1299, category: 'Electronics' } },
  ],
  cartTotal: 1299,
  hasPreviousOrders: false,
  customerUsageCount: 0,
  totalUsageCount: 0,
  now: new Date('2026-12-14T12:00:00'),
};

describe('getCouponDiscount', () => {
  it('allows a coupon when the cart total equals its minimum', () => {
    const result = getCouponDiscount(
      makeCoupon({ minimumOrderAmount: 1299 }),
      { ...context, cartTotal: 1299 },
    );

    expect(result?.discountAmount).toBe(259.8);
  });

  it('rejects a coupon below its minimum amount', () => {
    const result = getCouponDiscount(
      makeCoupon({ minimumOrderAmount: 1300 }),
      context,
    );

    expect(result).toBeNull();
  });

  it('applies category discounts only to matching items and caps fixed discounts', () => {
    const items = [
      { quantity: 1, product: { price: 900, category: 'Electronics' } },
      { quantity: 1, product: { price: 400, category: 'Home' } },
    ];
    const result = getCouponDiscount(
      makeCoupon({
        discountType: CouponDiscountType.FIXED_AMOUNT,
        discountValue: 1000,
        minimumOrderAmount: 1000,
        applicableTo: CouponApplicableTo.CATEGORY,
        applicableCategory: 'electronics',
      }),
      {
        ...context,
        items,
        cartTotal: 1300,
      },
    );

    expect(result).toEqual({
      eligibleSubtotal: 900,
      discountAmount: 900,
    });
  });

  it('rejects app-only, clearance, and free-shipping coupons in browser checkout', () => {
    for (const applicableTo of [
      CouponApplicableTo.APP_ONLY,
      CouponApplicableTo.CLEARANCE,
    ]) {
      expect(
        getCouponDiscount(makeCoupon({ applicableTo }), context),
      ).toBeNull();
    }

    expect(
      getCouponDiscount(
        makeCoupon({
          discountType: CouponDiscountType.FREE_SHIPPING,
        }),
        context,
      ),
    ).toBeNull();
  });

  it('rejects coupons that exceed date, first-order, weekend, or usage restrictions', () => {
    expect(
      getCouponDiscount(
        makeCoupon({ startDate: new Date('2026-12-15T00:00:00') }),
        context,
      ),
    ).toBeNull();
    expect(
      getCouponDiscount(
        makeCoupon({ applicableTo: CouponApplicableTo.FIRST_ORDER }),
        { ...context, hasPreviousOrders: true },
      ),
    ).toBeNull();
    expect(
      getCouponDiscount(makeCoupon({ weekendsOnly: true }), context),
    ).toBeNull();
    expect(
      getCouponDiscount(makeCoupon(), {
        ...context,
        customerUsageCount: 1,
      }),
    ).toBeNull();
  });
});
