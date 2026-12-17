/**
 * Shared Gamified Cart & Checkout Reward Tier + Craft Coupon Engine
 * Used across CartDrawer, CheckoutPage, OrderConfirmationPage, and backend order creation.
 */

export interface RewardTierDefinition {
  id: 'discount-10' | 'discount-20';
  threshold: number;
  label: string;
  shortLabel: string;
  discountPercent: number;
  discountCode: string | null;
  stationPercent: number;
}

export const REWARD_TIERS: ReadonlyArray<RewardTierDefinition> = [
  {
    id: 'discount-10',
    threshold: 1499,
    label: '10% Off',
    shortLabel: '10% Off',
    discountPercent: 10,
    discountCode: 'KNOTS10',
    stationPercent: 25,
  },
  {
    id: 'discount-20',
    threshold: 2499,
    label: '20% Off',
    shortLabel: '20% Off',
    discountPercent: 20,
    discountCode: 'KNOTS20',
    stationPercent: 75,
  },
];

export interface CraftOfferDefinition {
  code: string;
  title: string;
  description: string;
  minSubtotal: number;
  type: 'percent' | 'flat' | 'shipping';
  value: number;
  badgeText: string;
}

export const CRAFT_OFFERS: ReadonlyArray<CraftOfferDefinition> = [
  {
    code: 'WELCOME10',
    title: '10% Off First-Order Welcome Gift',
    description: 'First-time customers only (once) • Verified via Shopify at checkout',
    minSubtotal: 0,
    type: 'percent',
    value: 10,
    badgeText: '10% OFF',
  },
  {
    code: 'DADILOVE',
    title: '₹75 Off Handmade Blessing',
    description: 'Flat ₹75 instant discount on carts ₹699+',
    minSubtotal: 699,
    type: 'flat',
    value: 75,
    badgeText: '₹75 OFF',
  },
  {
    code: 'KNOTS10',
    title: '10% Off Milestone Tier',
    description: 'Auto-unlocks on handmade bags ₹1,499+',
    minSubtotal: 1499,
    type: 'percent',
    value: 10,
    badgeText: '10% OFF',
  },
  {
    code: 'KNOTS20',
    title: '20% Off Collectors Reward',
    description: 'Auto-unlocks our highest tier at ₹2,499+',
    minSubtotal: 2499,
    type: 'percent',
    value: 20,
    badgeText: '20% OFF',
  },
];

export const SUBSCRIBER_OFFERS: ReadonlyArray<CraftOfferDefinition> = [
  {
    code: 'WELCOME5',
    title: '5% Off First-Order Welcome Gift',
    description: 'Legacy first-time order code • Save 5% on ₹299+',
    minSubtotal: 299,
    type: 'percent',
    value: 5,
    badgeText: '5% OFF',
  },
];

export function isFirstOrderPromoCode(rawPromoCode?: string | null): boolean {
  const code = (rawPromoCode || '').trim().toUpperCase();
  return code === 'WELCOME5' || code === 'WELCOME10';
}

export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_SHIPPING_FEE = 100;

/** Calculates pan-India standard delivery fee: ₹100 under ₹999, ₹0 (free) at ₹999+. */
export function calculateShippingCharge(subtotal: number): number {
  const safeSubtotal = Number.isFinite(subtotal) && subtotal > 0 ? subtotal : 0;
  if (safeSubtotal <= 0) return 0;
  return safeSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
}

export interface CartRewardSummary {
  subtotal: number;
  freeShippingUnlocked: boolean;
  freeShippingThreshold: number;
  shippingCharge: number;
  amountToFreeShipping: number;
  discountPercent: number;
  discountCode: string | null;
  discountSource: 'tier' | 'coupon' | null;
  discountAmount: number;
  finalTotal: number;
  nextTier: RewardTierDefinition | null;
  amountToNextTier: number;
  progressPercent: number;
  unlockedTierIds: Array<RewardTierDefinition['id']>;
  promoFeedback: {
    code: string;
    status: 'applied' | 'superseded_by_tier' | 'min_not_met' | 'first_time_only' | 'invalid';
    message: string;
  } | null;
}

/**
 * Computes piecewise-linear fill percentage across the 2 centered discount stations (25%, 75%, 100%).
 */
function computeMilestoneProgressPercent(subtotal: number): number {
  if (subtotal <= 0) return 0;

  const [tier1, tier2] = REWARD_TIERS;
  if (subtotal < tier1.threshold) {
    return (subtotal / tier1.threshold) * tier1.stationPercent;
  }
  if (subtotal < tier2.threshold) {
    return (
      tier1.stationPercent +
      ((subtotal - tier1.threshold) / (tier2.threshold - tier1.threshold)) *
        (tier2.stationPercent - tier1.stationPercent)
    );
  }
  return 100;
}

export interface CalculateRewardsOptions {
  isReturningCustomer?: boolean;
}

/**
 * Calculates unlocked rewards, best valid coupon vs tier savings, and progress towards next cart tier.
 */
export function calculateCartRewards(
  rawSubtotal: number,
  rawPromoCode?: string | null,
  options?: CalculateRewardsOptions
): CartRewardSummary {
  const subtotal = Math.max(0, Number.isFinite(rawSubtotal) ? Math.round(rawSubtotal * 100) / 100 : 0);

  const unlockedTiers = REWARD_TIERS.filter((tier) => subtotal >= tier.threshold);
  const highestDiscountTier = [...unlockedTiers]
    .reverse()
    .find((tier) => tier.discountPercent > 0);

  const tierPercent = highestDiscountTier?.discountPercent ?? 0;
  const tierCode = highestDiscountTier?.discountCode ?? null;
  const tierAmount = tierPercent > 0 ? Math.round((subtotal * tierPercent) / 100) : 0;

  let discountPercent = tierPercent;
  let discountCode = tierCode;
  let discountSource: CartRewardSummary['discountSource'] = tierAmount > 0 ? 'tier' : null;
  let discountAmount = tierAmount;
  let promoFeedback: CartRewardSummary['promoFeedback'] = null;

  const normalizedPromo = rawPromoCode?.trim().toUpperCase();
  if (normalizedPromo) {
    const offer =
      CRAFT_OFFERS.find((o) => o.code === normalizedPromo) ??
      SUBSCRIBER_OFFERS.find((o) => o.code === normalizedPromo);
    if (!offer) {
      promoFeedback = {
        code: normalizedPromo,
        status: 'invalid',
        message: `"${normalizedPromo}" isn't a valid craft offer code.`,
      };
    } else if (isFirstOrderPromoCode(offer.code) && options?.isReturningCustomer) {
      promoFeedback = {
        code: offer.code,
        status: 'first_time_only',
        message: `${offer.code} is valid for first-time customers only. Try DADILOVE or shop ₹1,499+ for 10% Off!`,
      };
    } else if (subtotal < offer.minSubtotal) {
      const gap = Math.ceil(offer.minSubtotal - subtotal);
      promoFeedback = {
        code: offer.code,
        status: 'min_not_met',
        message: `Add ₹${gap.toLocaleString('en-IN')} more to activate ${offer.code}.`,
      };
    } else {
      const couponSavings =
        offer.type === 'percent'
          ? Math.round((subtotal * offer.value) / 100)
          : offer.type === 'flat'
          ? Math.min(offer.value, Math.max(0, subtotal - 1))
          : 0;

      if (couponSavings > tierAmount) {
        discountAmount = couponSavings;
        discountCode = offer.code;
        discountPercent =
          offer.type === 'percent'
            ? offer.value
            : subtotal > 0
            ? Math.round((couponSavings / subtotal) * 100)
            : 0;
        discountSource = 'coupon';
        promoFeedback = {
          code: offer.code,
          status: 'applied',
          message: `${offer.code} applied — saving ₹${couponSavings.toLocaleString('en-IN')}!`,
        };
      } else {
        promoFeedback = {
          code: offer.code,
          status: 'superseded_by_tier',
          message: `${tierCode} already gives you a bigger reward (₹${tierAmount.toLocaleString('en-IN')} off)!`,
        };
      }
    }
  }

  const finalTotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const nextTier = REWARD_TIERS.find((tier) => subtotal < tier.threshold) || null;
  const amountToNextTier = nextTier ? Math.max(0, Math.ceil(nextTier.threshold - subtotal)) : 0;
  const shippingCharge = calculateShippingCharge(subtotal);
  const freeShippingUnlocked = subtotal >= FREE_SHIPPING_THRESHOLD;
  const amountToFreeShipping = freeShippingUnlocked
    ? 0
    : Math.max(0, Math.ceil(FREE_SHIPPING_THRESHOLD - subtotal));

  return {
    subtotal,
    freeShippingUnlocked,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    shippingCharge,
    amountToFreeShipping,
    discountPercent,
    discountCode,
    discountSource,
    discountAmount,
    finalTotal,
    nextTier,
    amountToNextTier,
    progressPercent: Math.round(computeMilestoneProgressPercent(subtotal) * 10) / 10,
    unlockedTierIds: unlockedTiers.map((t) => t.id),
    promoFeedback,
  };
}
