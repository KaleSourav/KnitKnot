import React, { useState } from 'react';
import { CRAFT_OFFERS, calculateCartRewards, isFirstOrderPromoCode } from '../../shared/rewardTiers';
import { useCart } from '../context/CartContext';
import { hasCompletedOrderBefore } from '../utils/customerPromo';
import {
  CheckStrokeIcon,
  ChevronIcon,
  CouponTagIcon,
  CraftOfferTicketIcon,
} from './ArtisanIcons';

interface CartOffersBoxProps {
  subtotal: number;
  compact?: boolean;
  customerEmail?: string;
  customerPhone?: string;
  isReturningOverride?: boolean;
}

/**
 * Calm, Spacious Coupon Code & Craft Offers Panel:
 * Keeps auto-applied promo status to one crisp row and expands input/offers only on demand.
 */
export const CartOffersBox: React.FC<CartOffersBoxProps> = ({
  subtotal,
  compact = false,
  customerEmail,
  customerPhone,
  isReturningOverride,
}) => {
  const { appliedPromoCode, applyPromoCode, clearPromoCode } = useCart();
  const [couponInput, setCouponInput] = useState('');
  const [isInputOpen, setIsInputOpen] = useState(false);
  const [isOffersOpen, setIsOffersOpen] = useState(false);

  const isReturningLocal =
    typeof isReturningOverride === 'boolean'
      ? isReturningOverride
      : hasCompletedOrderBefore(customerEmail, customerPhone);
  const rewards = calculateCartRewards(subtotal, appliedPromoCode, {
    isReturningCustomer: isReturningLocal,
  });

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    applyPromoCode(couponInput.trim());
    setIsInputOpen(false);
  };

  const hasErrorFeedback =
    rewards.promoFeedback &&
    rewards.promoFeedback.status !== 'applied' &&
    rewards.promoFeedback.status !== 'superseded_by_tier';

  return (
    <div
      data-testid="cart-offers-box"
      className={`rounded-2xl bg-white border border-[#641623]/12 shadow-2xs overflow-hidden ${
        compact ? 'text-xs' : 'text-xs sm:text-sm'
      }`}
    >
      {/* 1. Clean Single-Row Coupon Bar (expands input only on tap) */}
      <div className={compact ? 'p-3' : 'px-4 py-3.5'}>
        {rewards.discountCode && !isInputOpen ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckStrokeIcon className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-[13px] font-bold text-[#2D2424] truncate">
                  {rewards.discountCode} applied{' '}
                  <span className="text-emerald-700 font-extrabold">
                    (-₹{rewards.discountAmount.toLocaleString('en-IN')})
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setIsInputOpen(true)}
                className="text-[#641623] hover:underline cursor-pointer"
              >
                Change
              </button>
              {appliedPromoCode && (
                <button
                  type="button"
                  onClick={() => {
                    clearPromoCode();
                    setCouponInput('');
                  }}
                  aria-label="Remove coupon code"
                  className="text-[#641623]/60 hover:text-[#641623] cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsInputOpen((prev) => !prev)}
            className="w-full flex items-center justify-between text-left font-bold text-[#641623] cursor-pointer"
          >
            <span className="flex items-center gap-2 text-xs sm:text-[13px]">
              <CouponTagIcon className="w-4 h-4 text-[#811B2B] shrink-0" />
              <span>Have a coupon code?</span>
            </span>
            <span className="text-xs font-semibold text-[#811B2B] flex items-center gap-1">
              <span>{isInputOpen ? 'Close' : 'Enter code'}</span>
              <ChevronIcon
                direction={isInputOpen ? 'up' : 'down'}
                className="w-3.5 h-3.5 text-[#641623]/75 shrink-0"
              />
            </span>
          </button>
        )}

        {isInputOpen && (
          <form onSubmit={handleApplySubmit} className="mt-3 flex items-center gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Try WELCOME10 or DADILOVE"
              aria-label="Enter coupon code"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#641623]/20 bg-[#FFFDF6] text-xs font-semibold text-[#2D2424] placeholder:text-[#2D2424]/40 focus:outline-none focus:border-[#641623]"
            />
            <button
              type="submit"
              disabled={!couponInput.trim()}
              className="px-4 py-2 rounded-xl bg-[#641623] hover:bg-[#52121c] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 shrink-0"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => setIsInputOpen(false)}
              className="px-2.5 py-2 rounded-xl border border-[#641623]/20 text-[11px] font-semibold text-[#641623] hover:bg-[#FCE2EB]/50 cursor-pointer shrink-0"
            >
              Cancel
            </button>
          </form>
        )}

        {hasErrorFeedback && rewards.promoFeedback && (
          <p className="mt-2.5 text-[11px] font-semibold px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
            {rewards.promoFeedback.message}
          </p>
        )}
      </div>

      {/* 2. Clean Craft Offers Row */}
      <div className="border-t border-[#641623]/10 bg-[#FFFBF7]">
        <button
          type="button"
          onClick={() => setIsOffersOpen((prev) => !prev)}
          className={`w-full flex items-center justify-between hover:bg-[#FFF5CC]/45 transition-colors cursor-pointer ${
            compact ? 'px-3 py-2.5' : 'px-4 py-3'
          }`}
        >
          <span className="flex items-center gap-2 text-xs sm:text-[13px] font-bold text-[#2D2424]">
            <CraftOfferTicketIcon className="w-4 h-4 text-[#811B2B] shrink-0" />
            <span>View Craft Offers</span>
          </span>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#641623]">
            <span className="px-2 py-0.5 rounded-full bg-[#FCE2EB] text-[#641623] text-[11px] font-bold leading-none">
              {CRAFT_OFFERS.length}
            </span>
            <ChevronIcon
              direction={isOffersOpen ? 'down' : 'right'}
              className="w-3.5 h-3.5 text-[#641623]"
            />
          </span>
        </button>

        {isOffersOpen && (
          <div className="px-3.5 sm:px-4 pb-3.5 space-y-2.5 border-t border-[#641623]/10 pt-3 bg-[#FFFDF6]">
            {CRAFT_OFFERS.map((offer) => {
              const isWelcomeLocked = isFirstOrderPromoCode(offer.code) && isReturningLocal;
              const isUnlocked = subtotal >= offer.minSubtotal && !isWelcomeLocked;
              const isCurrentlyActive = rewards.discountCode === offer.code && !isWelcomeLocked;
              const gap = Math.max(0, Math.ceil(offer.minSubtotal - subtotal));

              return (
                <div
                  key={offer.code}
                  className={`p-3 rounded-xl border border-dashed flex items-center justify-between gap-2.5 ${
                    isCurrentlyActive
                      ? 'bg-emerald-50/70 border-emerald-400'
                      : isWelcomeLocked
                      ? 'bg-neutral-50/80 border-[#641623]/15 opacity-75'
                      : 'bg-white border-[#641623]/25'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-[#FFF5CC] border border-[#641623]/20 text-[10px] font-black text-[#641623] tracking-wider">
                        {offer.code}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-[#FCE2EB] text-[10px] font-bold text-[#811B2B]">
                        {offer.badgeText}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#2D2424] mt-1 leading-snug">
                      {offer.title}
                    </p>
                    <p className="text-[11px] text-[#2D2424]/65 leading-tight mt-0.5">
                      {isWelcomeLocked
                        ? 'Available on first order only'
                        : isUnlocked
                        ? offer.description
                        : `Add ₹${gap.toLocaleString('en-IN')} more to unlock`}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isCurrentlyActive || isWelcomeLocked}
                    onClick={() => {
                      setCouponInput(offer.code);
                      applyPromoCode(offer.code);
                      setIsInputOpen(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all ${
                      isCurrentlyActive
                        ? 'bg-emerald-600 text-white cursor-default'
                        : isWelcomeLocked
                        ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed text-[10px]'
                        : isUnlocked
                        ? 'bg-[#641623] text-white hover:bg-[#52121c] cursor-pointer'
                        : 'bg-[#FFFDF6] border border-[#641623]/25 text-[#641623] hover:bg-[#FFF5CC] cursor-pointer'
                    }`}
                  >
                    {isWelcomeLocked ? (
                      'Used'
                    ) : isCurrentlyActive ? (
                      <span className="inline-flex items-center gap-1">
                        <span>Applied</span>
                        <CheckStrokeIcon className="w-3 h-3" />
                      </span>
                    ) : (
                      'Apply'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
