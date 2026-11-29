import React from 'react';
import { REWARD_TIERS, calculateCartRewards } from '../../shared/rewardTiers';
import { DeliveryTruckIcon, DaisyIcon, SparkleIcon, YarnSpoolIcon, CheckStrokeIcon } from './ArtisanIcons';

interface RewardMilestoneBarProps {
  subtotal: number;
  promoCode?: string | null;
  compact?: boolean;
}

/**
 * Knotsnco "Stitch & Bloom Reward Trail" Progress Bar:
 * ₹999 Free Shipping -> ₹1,499 10% OFF -> ₹2,499 20% OFF
 * Thresholds sit above woven yarn stations with bloom medallions on the track and reward labels below.
 */
export const RewardMilestoneBar: React.FC<RewardMilestoneBarProps> = ({
  subtotal,
  promoCode,
  compact = false,
}) => {
  const rewards = calculateCartRewards(subtotal, promoCode);

  let statusMessage: React.ReactNode;
  if (subtotal <= 0) {
    statusMessage = (
      <span>
        Shop <strong className="text-[#811B2B]">₹999+</strong> for Free Shipping, up to{' '}
        <strong className="text-emerald-700">20% OFF</strong>!
      </span>
    );
  } else if (rewards.nextTier) {
    const prefix =
      rewards.discountPercent > 0
        ? `${rewards.discountPercent}% Off active! `
        : rewards.freeShippingUnlocked
        ? 'Free Shipping unlocked! '
        : '';
    statusMessage = (
      <span>
        {prefix}
        Add <strong className="text-[#811B2B]">₹{rewards.amountToNextTier.toLocaleString('en-IN')}</strong> to{' '}
        <strong className="text-[#641623]">{rewards.nextTier.label}</strong>
      </span>
    );
  } else {
    statusMessage = (
      <span className="text-emerald-800 font-bold">
        All 3 rewards stitched &amp; unlocked!{' '}
        <span className="whitespace-nowrap">
          Saving <strong className="text-emerald-700">₹{rewards.discountAmount.toLocaleString('en-IN')}</strong>
        </span>
      </span>
    );
  }

  return (
    <div
      className={`bg-gradient-to-b from-[#FFFDF4] to-[#FFF9E6]/80 border-b border-[#641623]/12 ${
        compact ? 'px-3 py-2.5 rounded-2xl border' : 'px-4 sm:px-5 py-3'
      }`}
    >
      {/* Top Encouraging Prompt */}
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center justify-center gap-1.5 text-center font-medium text-[#2D2424] ${
          compact ? 'text-[11px] mb-2' : 'text-xs sm:text-[13px] mb-2.5'
        }`}
      >
        {rewards.nextTier ? (
          <YarnSpoolIcon className="w-4 h-4 text-[#811B2B] shrink-0" />
        ) : (
          <SparkleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
        )}
        {statusMessage}
      </div>

      {/* Stitch Trail with Thresholds Above, Yarn Track Through Medallions, Labels Below */}
      <div className="relative">
        {/* Track anchored along the vertical center of the medallions */}
        <div
          className={`relative z-0 px-2 ${
            compact ? 'translate-y-[38px]' : 'translate-y-[42px]'
          }`}
        >
          <progress
            className="knots-reward-progress"
            value={Math.min(100, Math.max(0, Math.round(rewards.progressPercent)))}
            max={100}
            aria-label={`Cart reward trail progress (${rewards.progressPercent}%)`}
          />
        </div>

        {/* 3 Stitched Milestone Stations */}
        <div className="relative z-10 grid grid-cols-3 gap-1">
          {REWARD_TIERS.map((tier) => {
            const isUnlocked = subtotal >= tier.threshold;
            return (
              <div key={tier.id} className="flex flex-col items-center text-center">
                {/* Threshold Pill Above Track */}
                <span
                  className={`mb-1 px-1.5 py-0.5 rounded-full font-extrabold tracking-tight leading-none transition-colors ${
                    compact ? 'text-[9px]' : 'text-[10px]'
                  } ${
                    isUnlocked
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-white text-[#811B2B] border border-[#641623]/15'
                  }`}
                >
                  ₹{tier.threshold.toLocaleString('en-IN')}
                </span>

                {/* Circular / Bloom Medallion on Track */}
                <div
                  className={`relative flex items-center justify-center rounded-full border-2 transition-all duration-300 shadow-xs ${
                    compact ? 'w-9 h-9' : 'w-10 h-10'
                  } ${
                    isUnlocked
                      ? 'bg-[#FCE2EB] border-emerald-600 text-emerald-700 scale-105 shadow-[0_2px_10px_rgba(21,128,61,0.22)]'
                      : 'bg-white border-[#641623]/25 text-[#641623]/75'
                  }`}
                >
                  {tier.id === 'free-shipping' ? (
                    <DeliveryTruckIcon className={compact ? 'w-4 h-4' : 'w-[18px] h-[18px]'} />
                  ) : tier.id === 'discount-10' ? (
                    <span className={`font-extrabold ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
                      10%
                    </span>
                  ) : (
                    <div className="flex flex-col items-center leading-none">
                      <DaisyIcon className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                      <span className="text-[8px] font-black -mt-0.5">20%</span>
                    </div>
                  )}

                  {isUnlocked && (
                    <span
                      aria-label={`${tier.label} unlocked`}
                      className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs"
                    >
                      <CheckStrokeIcon className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>

                {/* Reward Label Below */}
                <span
                  className={`mt-1 font-bold leading-tight ${
                    compact ? 'text-[9.5px]' : 'text-[10.5px]'
                  } ${isUnlocked ? 'text-emerald-800' : 'text-[#2D2424]/80'}`}
                >
                  {tier.shortLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
