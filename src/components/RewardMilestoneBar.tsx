import React from 'react';
import { REWARD_TIERS, calculateCartRewards } from '../../shared/rewardTiers';
import { hasCompletedOrderBefore } from '../utils/customerPromo';
import { SparkleIcon, YarnSpoolIcon, CheckStrokeIcon } from './ArtisanIcons';

interface RewardMilestoneBarProps {
  subtotal: number;
  promoCode?: string | null;
  compact?: boolean;
  isReturningOverride?: boolean;
}

/**
 * Slim Stitch & Bloom Reward Trail Progress Bar:
 * Compact single-band status + progress track so the cart workable area stays spacious.
 * Free shipping on all orders · ₹1,499 -> 10% OFF · ₹2,499 -> 20% OFF
 */
export const RewardMilestoneBar: React.FC<RewardMilestoneBarProps> = ({
  subtotal,
  promoCode,
  compact = false,
  isReturningOverride,
}) => {
  const rewards = calculateCartRewards(subtotal, promoCode, {
    isReturningCustomer:
      typeof isReturningOverride === 'boolean' ? isReturningOverride : hasCompletedOrderBefore(),
  });

  const fillPercent = Math.min(100, Math.max(0, rewards.progressPercent));

  let statusMessage: React.ReactNode;
  if (subtotal <= 0) {
    statusMessage = (
      <span>
        Free delivery on <strong className="text-[#811B2B]">₹999+</strong>! Shop{' '}
        <strong className="text-[#811B2B]">₹1,499+</strong> for{' '}
        <strong className="text-emerald-700">up to 20% OFF</strong>
      </span>
    );
  } else if (!rewards.freeShippingUnlocked) {
    const prefix =
      rewards.discountAmount > 0 && rewards.discountCode
        ? `${rewards.discountCode} active! `
        : '';
    statusMessage = (
      <span>
        {prefix}Add{' '}
        <strong className="text-[#811B2B]">
          ₹{rewards.amountToFreeShipping.toLocaleString('en-IN')}
        </strong>{' '}
        more for <strong className="text-emerald-700">FREE delivery</strong>
      </span>
    );
  } else if (rewards.nextTier) {
    const prefix =
      rewards.discountAmount > 0
        ? `${rewards.discountPercent}% OFF + Free delivery! `
        : 'Free delivery unlocked! ';
    statusMessage = (
      <span>
        {prefix}Add{' '}
        <strong className="text-[#811B2B]">₹{rewards.amountToNextTier.toLocaleString('en-IN')}</strong> for{' '}
        <strong className="text-[#641623]">{rewards.nextTier.shortLabel}</strong>
      </span>
    );
  } else {
    statusMessage = (
      <span className="text-emerald-800 font-bold">
        20% OFF + Free delivery unlocked!{' '}
        <span className="whitespace-nowrap">
          (Save <strong className="text-emerald-700">₹{rewards.discountAmount.toLocaleString('en-IN')}</strong>)
        </span>
      </span>
    );
  }

  return (
    <div
      data-testid="reward-milestone-bar"
      className={`bg-gradient-to-b from-[#FFFDF4] to-[#FFF9E6]/85 border-b border-[#641623]/12 ${
        compact ? 'px-3 py-2 rounded-xl border' : 'px-4 sm:px-5 py-2 sm:py-2.5'
      }`}
    >
      {/* Line 1: Crisp encouragement copy */}
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center justify-center gap-1.5 text-center font-medium text-[#2D2424] ${
          compact ? 'text-[11px] mb-1.5' : 'text-xs mb-1.5'
        }`}
      >
        {rewards.nextTier ? (
          <YarnSpoolIcon className="w-3.5 h-3.5 text-[#811B2B] shrink-0" />
        ) : (
          <SparkleIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        )}
        <span className="truncate">{statusMessage}</span>
      </div>

      {/* Line 2: Milestone trail — fill reaches each tier node exactly as it unlocks */}
      <div className="relative">
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(fillPercent)}
          aria-label={`Reward progress ${Math.round(fillPercent)}% towards your next reward`}
          className="relative h-2.5 rounded-full bg-[#EDE1D2] shadow-[inset_0_1px_2px_rgba(100,22,35,0.12)]"
        >
          {/* Progress fill */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#E8A33D] via-[#C2532F] to-[#811B2B] transition-[width] duration-500 ease-out"
            style={{ width: `${fillPercent}%` }}
          />

          {/* Milestone nodes sitting on the track */}
          {REWARD_TIERS.map((tier) => {
            const isUnlocked = subtotal >= tier.threshold;
            const isNext = rewards.nextTier?.id === tier.id;
            return (
              <span
                key={tier.id}
                style={{ left: `${tier.stationPercent}%` }}
                className={`absolute top-1/2 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 transition-colors duration-300 ${
                  isUnlocked
                    ? 'border-emerald-600 bg-emerald-500 text-white'
                    : isNext
                    ? 'border-[#811B2B] bg-white ring-2 ring-[#811B2B]/15'
                    : 'border-[#641623]/30 bg-white'
                }`}
                aria-hidden="true"
              >
                {isUnlocked && <CheckStrokeIcon className="h-2.5 w-2.5" />}
              </span>
            );
          })}
        </div>

        {/* Milestone labels aligned under their nodes */}
        <div className="relative mt-1.5 h-3.5">
          {REWARD_TIERS.map((tier) => {
            const isUnlocked = subtotal >= tier.threshold;
            const isNext = rewards.nextTier?.id === tier.id;
            return (
              <span
                key={tier.id}
                style={{ left: `${tier.stationPercent}%` }}
                className={`absolute -translate-x-1/2 whitespace-nowrap text-[10px] font-bold leading-none transition-colors ${
                  isUnlocked
                    ? 'text-emerald-700'
                    : isNext
                    ? 'text-[#811B2B]'
                    : 'text-[#641623]/55'
                }`}
              >
                ₹{tier.threshold.toLocaleString('en-IN')} · {tier.discountPercent}%
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};
