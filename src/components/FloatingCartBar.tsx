import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { calculateCartRewards } from '../../shared/rewardTiers';
import { hasCompletedOrderBefore } from '../utils/customerPromo';

interface FloatingCartBarProps {
  hidden?: boolean;
}

/**
 * Persistent bottom cart dock shown whenever the cart has items (and drawers/modals are closed).
 * Lets shoppers browse and add multiple items seamlessly without hijacking the screen,
 * while displaying live count, stacked thumbnails, reward tier progress, and a 1-tap View Cart CTA.
 */
export const FloatingCartBar: React.FC<FloatingCartBarProps> = ({ hidden = false }) => {
  const {
    cartCount,
    items,
    cost,
    appliedPromoCode,
    isCartOpen,
    isCheckoutOpen,
    openCart,
  } = useCart();

  const [justAddedPulse, setJustAddedPulse] = useState(false);
  const prevCountRef = useRef<number>(cartCount);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (cartCount > prevCountRef.current) {
      setJustAddedPulse(true);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = setTimeout(() => {
        setJustAddedPulse(false);
      }, 2200);
    }
    prevCountRef.current = cartCount;
  }, [cartCount]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const isReturningLocal = hasCompletedOrderBefore();
  const rewards = useMemo(
    () =>
      calculateCartRewards(cost.subtotal, appliedPromoCode, {
        isReturningCustomer: isReturningLocal,
      }),
    [cost.subtotal, appliedPromoCode, isReturningLocal]
  );

  const previewThumbs = useMemo(() => {
    const unique: Array<{ id: string; src: string; title: string }> = [];
    const seen = new Set<string>();
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.image && !seen.has(it.image)) {
        seen.add(it.image);
        unique.push({ id: it.lineId, src: it.image, title: it.title });
      }
      if (unique.length >= 3) break;
    }
    return unique;
  }, [items]);

  if (hidden || cartCount <= 0 || isCartOpen || isCheckoutOpen) {
    return null;
  }

  const rewardNudge = !rewards.freeShippingUnlocked
    ? `Add ₹${rewards.amountToFreeShipping.toLocaleString('en-IN')} for FREE delivery`
    : rewards.nextTier
    ? `Free delivery ✓ • ₹${rewards.amountToNextTier.toLocaleString('en-IN')} to ${rewards.nextTier.label}`
    : '20% OFF + Free delivery ✓';

  const itemsPayable = rewards.finalTotal > 0 ? rewards.finalTotal : cost.subtotal;
  const displayTotal = itemsPayable > 0 ? itemsPayable + rewards.shippingCharge : 0;

  return (
    <div
      data-testid="floating-cart-bar"
      className="fixed bottom-0 inset-x-0 sm:inset-x-auto sm:bottom-4 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-[460px] z-40 pointer-events-none font-ui px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-0 bg-gradient-to-t from-[#FBF8CF] via-[#FBF8CF]/95 to-transparent sm:bg-none"
    >
      <button
        type="button"
        onClick={openCart}
        aria-label={`View cart (${cartCount} ${cartCount === 1 ? 'item' : 'items'})`}
        className={`group pointer-events-auto w-full rounded-[22px] bg-[#641623] text-white border border-[#FBF8CF]/25 shadow-[0_12px_34px_rgba(100,22,35,0.34)] px-2.5 sm:px-4 pt-2.5 pb-2 transition-all duration-300 cursor-pointer active:scale-[0.985] hover:bg-[#57121E] flex flex-col gap-1.5 text-left ${
          justAddedPulse ? 'scale-[1.02] ring-2 ring-[#FFE485]/70' : 'scale-100'
        }`}
      >
        <div className="flex items-center justify-between gap-2 sm:gap-2.5 w-full">
          {/* Left: Stacked Item Thumbnails + Item Count & Price */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <div className="flex items-center flex-shrink-0">
              {previewThumbs.length > 0 ? (
                previewThumbs.map((thumb) => (
                  <div
                    key={thumb.id}
                    className="w-7 h-7 sm:w-10 sm:h-10 rounded-full border-2 border-[#641623] bg-[#FFFDF8] overflow-hidden -ml-2.5 first:ml-0 shadow-xs"
                  >
                    <img
                      src={thumb.src}
                      alt={thumb.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))
              ) : (
                <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-full bg-[#FBF8CF]/15 border border-[#FBF8CF]/30 flex items-center justify-center text-[#FFE485]">
                  <ShoppingBag className="w-3.5 h-3.5 sm:w-5 sm:h-5" strokeWidth={2.2} />
                </div>
              )}
            </div>

            <div className="min-w-0 flex flex-col">
              <div className="flex items-center gap-1.5 flex-wrap">
                {justAddedPulse && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#FFE485] text-[#641623] text-[10px] font-bold uppercase tracking-wide leading-none">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                    Added
                  </span>
                )}
                <span className="text-xs sm:text-sm font-bold text-[#FFFDF6] truncate">
                  {cartCount} {cartCount === 1 ? 'item' : 'items'}
                  {displayTotal > 0 && (
                    <>
                      {' '}
                      <span className="text-[#FFE485]/75">•</span>{' '}
                      ₹{displayTotal.toLocaleString('en-IN')}
                    </>
                  )}
                </span>
                {rewards.discountAmount > 0 && cost.subtotal > displayTotal && (
                  <span className="text-[11px] text-[#FBF8CF]/55 line-through">
                    ₹{cost.subtotal.toLocaleString('en-IN')}
                  </span>
                )}
              </div>

              <span className="text-[10px] sm:text-xs font-medium text-[#FFE485] truncate tracking-[-0.01em]">
                {rewardNudge}
              </span>
            </div>
          </div>

          {/* Right: Crisp View Cart CTA Pill */}
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-[#FBF8CF] group-hover:bg-[#FFE485] text-[#641623] font-bold text-xs sm:text-sm shadow-xs transition-colors flex-shrink-0">
            <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.3]" />
            <span>View Cart</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={2.5} />
          </span>
        </div>

        {/* Bottom Micro Milestone Bar */}
        <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FFE485] via-[#F7BE44] to-[#6EE7B7] transition-all duration-500 ease-out"
            style={{ width: `${Math.max(4, Math.min(100, rewards.progressPercent))}%` }}
          />
        </div>
      </button>
    </div>
  );
};
