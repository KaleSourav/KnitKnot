import React from 'react';
import { REWARD_TIERS, calculateCartRewards } from '../../shared/rewardTiers';
import { DeliveryTruckIcon } from './ArtisanIcons';

interface RewardMilestoneBarProps {
  subtotal: number;
  compact?: boolean;
}

/**
 * Gamified 3-tier cart & checkout progress bar:
 * ₹999 Free Shipping -> ₹1,499 10% Off -> ₹2,499 20% Off
 */
export const RewardMilestoneBar: React.FC<RewardMilestoneBarProps> = ({
  subtotal,
  compact = false,
}) => {
  const rewards = calculateCartRewards(subtotal);

  let statusMessage: React.ReactNode;
  if (subtotal <= 0) {
    statusMessage = (
      <span>
        Shop <strong className="text-[#811B2B]">₹999+</strong> for Free Shipping, up to{' '}
        <strong className="text-emerald-700">20% Off</strong>!
      </span>
    );
  } else if (rewards.nextTier) {
    const unlockedPrefix = rewards.discountPercent > 0
      ? `${rewards.discountPercent}% Off unlocked! `
      : rewards.freeShippingUnlocked
      ? 'Free shipping unlocked! '
      : '';
    statusMessage = (
      <span>
        {unlockedPrefix}
        Add <strong className="text-[#811B2B]">₹{rewards.amountToNextTier.toLocaleString('en-IN')}</strong> to get{' '}
        <strong className="text-[#641623]">{rewards.nextTier.label.toLowerCase()}</strong>
      </span>
    );
  } else {
    statusMessage = (
      <span className="text-emerald-800 font-bold">
        Free shipping + <strong className="text-emerald-700">20% Off</strong> unlocked!{' '}
        <span className="whitespace-nowrap">
          You save <strong className="text-emerald-800">₹{rewards.discountAmount.toLocaleString('en-IN')}</strong>
        </span>
      </span>
    );
  }

  return (
    <div
      className={`bg-[#FFFDF4] border-b border-[#641623]/12 ${
        compact ? 'px-3.5 py-2.5 rounded-2xl border' : 'px-4 sm:px-5 py-3.5'
      }`}
    >
      {/* Top Status Callout */}
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center justify-center gap-1.5 text-center font-medium text-[#2D2424] ${
          compact ? 'text-[11px] mb-2.5' : 'text-xs sm:text-[13px] mb-3'
        }`}
      >
        <span aria-hidden="true">{rewards.nextTier ? '👉' : '🎉'}</span>
        {statusMessage}
      </div>

      {/* Horizontal Progress Track + 3 Milestone Circles */}
      <div className="relative pt-1">
        {/* Track anchored behind the horizontal center of the 3 circles */}
        <div
          className={`relative z-0 ${
            compact ? 'translate-y-[24px]' : 'translate-y-[28px]'
          }`}
        >
          <progress
            className="knots-reward-progress"
            value={Math.min(100, Math.max(0, Math.round(rewards.progressPercent)))}
            max={100}
            aria-label={`Reward progress towards ₹2,499 maximum tier (${rewards.progressPercent}%)`}
          />
        </div>

        {/* 3 Milestone Columns centered at 16.67%, 50%, 83.33% */}
        <div className="relative z-10 grid grid-cols-3 gap-1">
          {REWARD_TIERS.map((tier) => {
            const isUnlocked = subtotal >= tier.threshold;
            return (
              <div key={tier.id} className="flex flex-col items-center text-center">
                {/* Circular Reward Badge */}
                <div
                  className={`relative flex flex-col items-center justify-center rounded-full border-2 transition-all duration-300 shadow-xs ${
                    compact ? 'w-11 h-11' : 'w-[52px] h-[52px]'
                  } ${
                    isUnlocked
                      ? 'bg-[#FCE2EB] border-emerald-600 text-[#641623] shadow-[0_2px_10px_rgba(21,128,61,0.2)]'
                      : 'bg-white border-[#641623]/20 text-[#2D2424]'
                  }`}
                >
                  {tier.id === 'free-shipping' ? (
                    <>
                      <span
                        className={`font-bold leading-[1.05] ${
                          compact ? 'text-[8px]' : 'text-[9px]'
                        }`}
                      >
                        Free
                        <br />
                        shipping
                      </span>
                      <DeliveryTruckIcon
                        className={`mt-0.5 ${
                          compact ? 'w-3 h-3' : 'w-3.5 h-3.5'
                        } ${isUnlocked ? 'text-emerald-700' : 'text-[#2D2424]'}`}
                      />
                    </>
                  ) : (
                    <>
                      <span
                        className={`font-extrabold leading-none ${
                          compact ? 'text-[10px]' : 'text-[11px]'
                        } ${isUnlocked ? 'text-emerald-800' : 'text-[#2D2424]'}`}
                      >
                        {tier.discountPercent}%
                      </span>
                      <span
                        className={`font-bold leading-tight ${
                          compact ? 'text-[9px]' : 'text-[10px]'
                        }`}
                      >
                        Off
                      </span>
                    </>
                  )}

                  {/* Unlocked Checkmark Pill */}
                  {isUnlocked && (
                    <span
                      aria-label={`${tier.label} unlocked`}
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-black flex items-center justify-center shadow-xs"
                    >
                      ✓
                    </span>
                  )}
                </div>

                {/* Threshold Label Below Circle */}
                <span
                  className={`mt-1.5 font-extrabold tracking-tight ${
                    compact ? 'text-[10px]' : 'text-[11px]'
                  } ${isUnlocked ? 'text-emerald-700' : 'text-[#811B2B]'}`}
                >
                  ₹{tier.threshold.toLocaleString('en-IN')}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
