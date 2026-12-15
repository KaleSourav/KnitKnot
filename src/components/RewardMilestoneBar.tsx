import React from 'react';
import { REWARD_TIERS, calculateCartRewards } from '../../shared/rewardTiers';
import { hasCompletedOrderBefore } from '../utils/customerPromo';
import { SparkleIcon, YarnSpoolIcon, CheckStrokeIcon } from './ArtisanIcons';

interface RewardMilestoneBarProps {
  subtotal: number;
  promoCode?: string | null;
  compact?: boolean;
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
}) => {
  const rewards = calculateCartRewards(subtotal, promoCode, {
    isReturningCustomer: hasCompletedOrderBefore(),
  });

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

      {/* Line 2: Slim progress bar + inline milestone pills */}
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <progress
            className="knots-reward-progress"
            value={Math.min(100, Math.max(0, Math.round(rewards.progressPercent)))}
            max={100}
            aria-label={`Cart reward trail progress (${rewards.progressPercent}%)`}
          />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {REWARD_TIERS.map((tier) => {
            const isUnlocked = subtotal >= tier.threshold;
            return (
              <span
                key={tier.id}
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold border leading-none transition-colors ${
                  isUnlocked
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-white text-[#641623]/80 border-[#641623]/15'
                }`}
              >
                {isUnlocked && <CheckStrokeIcon className="w-2.5 h-2.5 text-emerald-700" />}
                <span>
                  ₹{tier.threshold.toLocaleString('en-IN')} · {tier.id === 'discount-10' ? '10%' : '20%'}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};
