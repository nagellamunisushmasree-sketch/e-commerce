import {
  CouponApplicableTo,
  CouponDiscountType,
} from '../generated/prisma/enums.js';

export interface CouponRule {
  isActive: boolean;
  startDate: Date | null;
  endDate: Date | null;
  discountType: CouponDiscountType;
  discountValue: unknown;
  minimumOrderAmount: unknown;
  applicableTo: CouponApplicableTo;
  applicableCategory: string | null;
  usageLimitPerCustomer: number;
  totalUsageLimit: number | null;
  weekendsOnly: boolean;
}

export interface CouponCartItem {
  quantity: number;
  product: {
    price: unknown;
    category: string;
  };
}

export interface CouponEligibilityContext {
  items: CouponCartItem[];
  cartTotal: number;
  hasPreviousOrders: boolean;
  customerUsageCount: number;
  totalUsageCount: number;
  now: Date;
}

export interface CouponDiscount {
  eligibleSubtotal: number;
  discountAmount: number;
}

const toCents = (amount: number) => Math.round(amount * 100);

export function getCouponDiscount(
  coupon: CouponRule,
  context: CouponEligibilityContext,
): CouponDiscount | null {
  if (!coupon.isActive) return null;
  if (coupon.startDate && context.now < coupon.startDate) return null;
  if (coupon.endDate && context.now > coupon.endDate) return null;
  if (context.cartTotal < Number(coupon.minimumOrderAmount)) return null;
  if (
    coupon.usageLimitPerCustomer > 0 &&
    context.customerUsageCount >= coupon.usageLimitPerCustomer
  ) {
    return null;
  }
  if (
    coupon.totalUsageLimit !== null &&
    context.totalUsageCount >= coupon.totalUsageLimit
  ) {
    return null;
  }
  if (
    coupon.weekendsOnly &&
    context.now.getDay() !== 0 &&
    context.now.getDay() !== 6
  ) {
    return null;
  }

  let eligibleItems = context.items;
  if (coupon.applicableTo === CouponApplicableTo.FIRST_ORDER) {
    if (context.hasPreviousOrders) return null;
  } else if (coupon.applicableTo === CouponApplicableTo.CATEGORY) {
    const category = coupon.applicableCategory?.trim().toLowerCase();
    if (!category) return null;
    eligibleItems = context.items.filter(
      (item) => item.product.category.trim().toLowerCase() === category,
    );
    if (eligibleItems.length === 0) return null;
  } else if (coupon.applicableTo !== CouponApplicableTo.ALL) {
    return null;
  }

  const eligibleSubtotalCents = eligibleItems.reduce(
    (subtotal, item) =>
      subtotal + toCents(Number(item.product.price) * item.quantity),
    0,
  );
  const discountValue = Number(coupon.discountValue);

  let discountCents: number;
  if (coupon.discountType === CouponDiscountType.PRECENTAGE) {
    discountCents = Math.round(
      (eligibleSubtotalCents * discountValue) / 100,
    );
  } else if (coupon.discountType === CouponDiscountType.FIXED_AMOUNT) {
    discountCents = toCents(discountValue);
  } else {
    return null;
  }

  discountCents = Math.min(
    Math.max(discountCents, 0),
    eligibleSubtotalCents,
  );

  return {
    eligibleSubtotal: eligibleSubtotalCents / 100,
    discountAmount: discountCents / 100,
  };
}
