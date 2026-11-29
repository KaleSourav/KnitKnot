/**
 * Shared Gamified Cart & Checkout Reward Tier Rules
 * Used cleanly across CartDrawer, CheckoutModal, OrderConfirmationPage, and backend checkout order creation.
 */

export interface RewardTierDefinition {
  id: 'free-shipping' | 'discount-10' | 'discount-20';
  threshold: number;
  label: string;
  shortLabel: string;
  discountPercent: number;
  discountCode: string | null;
  stationPercent: number;
}

export const REWARD_TIERS: ReadonlyArray<RewardTierDefinition> = [
  {
    id: 'free-shipping',
    threshold: 999,
    label: 'Free Shipping',
    shortLabel: 'Free shipping',
    discountPercent: 0,
    discountCode: null,
    stationPercent: 16.67,
  },
  {
    id: 'discount-10',
    threshold: 1499,
    label: '10% Off',
    shortLabel: '10% Off',
    discountPercent: 10,
    discountCode: 'KNOTS10',
    stationPercent: 50,
  },
  {
    id: 'discount-20',
    threshold: 2499,
    label: '20% Off',
    shortLabel: '20% Off',
    discountPercent: 20,
    discountCode: 'KNOTS20',
    stationPercent: 83.33,
  },
];

export interface CartRewardSummary {
  subtotal: number;
  freeShippingUnlocked: boolean;
  discountPercent: number;
  discountCode: string | null;
  discountAmount: number;
  finalTotal: number;
  nextTier: RewardTierDefinition | null;
  amountToNextTier: number;
  progressPercent: number;
  unlockedTierIds: Array<RewardTierDefinition['id']>;
}

/**
 * Computes piecewise-linear fill percentage across the 3 centered tier stations (16.67%, 50%, 83.33%, 100%).
 */
function computeMilestoneProgressPercent(subtotal: number): number {
  if (subtotal <= 0) return 0;

  const [tier1, tier2, tier3] = REWARD_TIERS;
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
  if (subtotal < tier3.threshold) {
    return (
      tier2.stationPercent +
      ((subtotal - tier2.threshold) / (tier3.threshold - tier2.threshold)) *
        (tier3.stationPercent - tier2.stationPercent)
    );
  }
  return 100;
}

/**
 * Calculates unlocked rewards, savings amount, and progress towards next cart tier.
 */
export function calculateCartRewards(rawSubtotal: number): CartRewardSummary {
  const subtotal = Math.max(0, Number.isFinite(rawSubtotal) ? Math.round(rawSubtotal * 100) / 100 : 0);

  const unlockedTiers = REWARD_TIERS.filter((tier) => subtotal >= tier.threshold);
  const highestDiscountTier = [...unlockedTiers]
    .reverse()
    .find((tier) => tier.discountPercent > 0);

  const discountPercent = highestDiscountTier?.discountPercent ?? 0;
  const discountCode = highestDiscountTier?.discountCode ?? null;
  const discountAmount = discountPercent > 0 ? Math.round((subtotal * discountPercent) / 100) : 0;
  const finalTotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);

  const nextTier = REWARD_TIERS.find((tier) => subtotal < tier.threshold) || null;
  const amountToNextTier = nextTier ? Math.max(0, Math.ceil(nextTier.threshold - subtotal)) : 0;

  return {
    subtotal,
    freeShippingUnlocked: subtotal >= REWARD_TIERS[0].threshold,
    discountPercent,
    discountCode,
    discountAmount,
    finalTotal,
    nextTier,
    amountToNextTier,
    progressPercent: Math.round(computeMilestoneProgressPercent(subtotal) * 10) / 10,
    unlockedTierIds: unlockedTiers.map((t) => t.id),
  };
}
