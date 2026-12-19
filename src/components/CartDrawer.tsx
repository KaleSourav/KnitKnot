import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCart } from '../context/CartContext';
import { useProducts } from '../context/ProductContext';
import { calculateCartRewards } from '../../shared/rewardTiers';
import { hasCompletedOrderBefore } from '../utils/customerPromo';
import { RewardMilestoneBar } from './RewardMilestoneBar';
import { CartOffersBox } from './CartOffersBox';
import {
  CheckStrokeIcon,
  CrochetHeartIcon,
  DaisyIcon,
  SparkleIcon,
  StitchAsteriskIcon,
  YarnSpoolIcon,
} from './ArtisanIcons';
import {
  computeItemsSubtotal,
  optimizeShopifyImageUrl,
  parsePositivePrice,
} from '../utils/priceResolution';
import {
  getCartRecommendations,
  getSuggestedBrowseCategories,
} from '../utils/cartRecommendations';

interface CartDrawerProps {
  onNavigateShop?: (category?: string) => void;
  onNavigateProduct?: (productId: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  onNavigateShop,
  onNavigateProduct,
}) => {
  const {
    isCartOpen,
    closeCart,
    items,
    cost,
    appliedPromoCode,
    isLoading,
    addToShopifyCart,
    updateLineQuantity,
    removeLine,
    proceedToCheckout,
  } = useCart();
  const { products } = useProducts();
  const [addingUpsellId, setAddingUpsellId] = useState<string | null>(null);
  const [addedUpsellId, setAddedUpsellId] = useState<string | null>(null);
  const upsellScrollRef = useRef<HTMLDivElement>(null);

  // Close on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isCartOpen) {
        closeCart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCartOpen, closeCart]);

  // Lock body scroll when cart is open
  useEffect(() => {
    if (isCartOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isCartOpen]);

  // Gamified 3-tier milestone & combined savings calculation
  const computedSubtotal = computeItemsSubtotal(items);
  const shopifySubtotal = parsePositivePrice(cost.subtotal);
  const currentSubtotal = shopifySubtotal > 0 ? shopifySubtotal : computedSubtotal;
  const hasInvalidItemPrice = items.some((it) => parsePositivePrice(it.price) <= 0);
  const isReturningLocal = hasCompletedOrderBefore();
  const rewards = useMemo(
    () =>
      calculateCartRewards(currentSubtotal, appliedPromoCode, {
        isReturningCustomer: isReturningLocal,
      }),
    [currentSubtotal, appliedPromoCode, isReturningLocal]
  );
  const cartTotal = rewards.finalTotal + rewards.shippingCharge;

  const compareAtSavings = useMemo(
    () =>
      items.reduce((sum, it) => {
        const orig = parsePositivePrice(it.originalPrice);
        return orig > it.price ? sum + (orig - it.price) * it.quantity : sum;
      }, 0),
    [items]
  );
  const totalCombinedSavings = compareAtSavings + rewards.discountAmount;
  const originalBagTotal = currentSubtotal + compareAtSavings;
  const effectiveSavingsPct =
    originalBagTotal > 0 && totalCombinedSavings > 0
      ? Math.round((totalCombinedSavings / originalBagTotal) * 100)
      : 0;

  // Affinity + tier-aware product recommendations ("You May Also Pick" & "Pairs With Your Bag")
  const recommendations = useMemo(
    () => getCartRecommendations(items, products, currentSubtotal, { maxResults: 6 }),
    [items, products, currentSubtotal]
  );

  const browseCategories = useMemo(
    () => getSuggestedBrowseCategories(items, products),
    [items, products]
  );

  const scrollUpsells = (dir: 'left' | 'right') => {
    upsellScrollRef.current?.scrollBy({
      left: dir === 'left' ? -170 : 170,
      behavior: 'smooth',
    });
  };

  const handleUpsellAdd = async (variantId: string, productId: string) => {
    setAddingUpsellId(productId);
    try {
      await addToShopifyCart(variantId, 1);
      setAddedUpsellId(productId);
      setTimeout(() => {
        setAddedUpsellId((prev) => (prev === productId ? null : prev));
      }, 1500);
    } catch (err) {
      console.error('[CartDrawer] Failed to add upsell item:', err);
    } finally {
      setAddingUpsellId(null);
    }
  };

  if (!isCartOpen) return null;

  const drawerContent = (
    <div className="fixed inset-0 z-[80] flex justify-end overflow-hidden">
      {/* 1. Backdrop Overlay */}
      <div
        onClick={closeCart}
        className="fixed inset-0 bg-[#2D2424]/50 backdrop-blur-[2px] transition-opacity duration-300"
        aria-hidden="true"
      />

      {/* 2. Slide-Over Panel */}
      <aside
        data-testid="cart-drawer"
        className="relative w-full max-w-md knots-cart-bg bg-[#FBF8CF] text-[#2D2424] h-dvh max-h-dvh overflow-hidden shadow-[0_0_50px_rgba(100,22,35,0.25)] flex flex-col font-ui z-10 transition-transform duration-300 ease-out transform translate-x-0"
        aria-label="Shopping Cart Drawer"
      >
        {/* Floating decorative daisy accents */}
        <DaisyIcon className="pointer-events-none absolute top-16 right-3 w-5 h-5 text-[#F7BE44]/50 animate-cartFloat" aria-hidden="true" />
        <StitchAsteriskIcon className="pointer-events-none absolute top-40 left-3 w-4 h-4 text-[#811B2B]/30 animate-cartFloat" style={{ animationDelay: '0.8s' }} aria-hidden="true" />

        {/* Compact Top Header */}
        <div
          data-testid="cart-drawer-header"
          className="relative px-4 py-2.5 sm:px-5 sm:py-3 border-b border-[#641623]/12 bg-gradient-to-r from-[#FFFDF8] to-[#FFF5CC] shrink-0 flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <h2 className="font-ui font-semibold text-base sm:text-lg text-[#641623] flex items-center gap-1.5">
              <span>Your Bag</span>
              <CrochetHeartIcon className="w-4 h-4 text-[#811B2B]/80 animate-heartPop" />
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#FCE2EB] text-[#641623] text-xs font-bold leading-none ring-1 ring-[#811B2B]/15">
              {items.reduce((acc, it) => acc + it.quantity, 0)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                onClick={() => {
                  closeCart();
                  onNavigateShop?.('all');
                }}
                type="button"
                className="px-2.5 py-1 rounded-full bg-[#FFF5CC] hover:bg-[#FFE999] border border-[#641623]/20 text-[11px] font-bold text-[#641623] transition-colors cursor-pointer whitespace-nowrap"
              >
                + Add More
              </button>
            )}
            <button
              onClick={closeCart}
              type="button"
              className="w-8 h-8 rounded-full border border-[#641623]/20 flex items-center justify-center text-[#641623] hover:bg-[#641623]/10 active:scale-95 transition-all cursor-pointer"
              aria-label="Close cart drawer"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Slim Reward Milestone Bar */}
        <RewardMilestoneBar subtotal={currentSubtotal} promoCode={appliedPromoCode} />

        {/* Spacious Workable Area (Bigger, Uncluttered Cart Item & Offer Cards) */}
        <div
          data-testid="cart-workable-area"
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-5 space-y-4"
        >
          {items.length === 0 ? (
            <div className="py-4 flex flex-col items-center justify-center text-center text-[#641623]">
              <div className="w-16 h-16 rounded-full bg-[#FFF5CC] border border-[#641623]/15 flex items-center justify-center mb-3">
                <YarnSpoolIcon className="w-8 h-8 text-[#641623]/75" />
              </div>
              <h3 className="font-handwritten font-semibold text-[23px] mb-1">Your bag is empty</h3>
              <p className="text-xs text-[#2D2424]/70 max-w-xs mb-4">
                Fill it with everlasting handmade bouquets, keychains, and adorable plushies!
              </p>
              <button
                onClick={() => {
                  closeCart();
                  onNavigateShop?.('all');
                }}
                type="button"
                className="px-6 py-2.5 rounded-full bg-[#641623] text-white font-bold text-sm shadow-sm hover:bg-[#52121c] active:scale-95 transition-all cursor-pointer"
              >
                Explore Handcrafted Blooms
              </button>
            </div>
          ) : (
            <>
              {items.map((item) => {
                const originalPrice = item.originalPrice;
                const hasDiscount =
                  typeof originalPrice === 'number' && originalPrice > item.price;
                const itemSavings = hasDiscount
                  ? (originalPrice - item.price) * item.quantity
                  : 0;
                return (
                <div
                  key={item.lineId}
                  data-testid="cart-item-card"
                  className="relative p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-white to-[#FFFBF7] border border-[#641623]/12 shadow-[0_4px_14px_rgba(100,22,35,0.06)] hover:shadow-[0_8px_22px_rgba(100,22,35,0.1)] transition-shadow flex gap-3.5 sm:gap-4 items-center"
                >
                  {/* Generous Product Image */}
                  <button
                    type="button"
                    onClick={() => {
                      if (item.handle) {
                        closeCart();
                        onNavigateProduct?.(item.handle);
                      }
                    }}
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-[#FFFDF8] border border-[#641623]/10 flex-shrink-0 cursor-pointer shadow-inner"
                  >
                    {item.image ? (
                      <img
                        src={optimizeShopifyImageUrl(item.image, 180)}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#641623]/40">
                        <DaisyIcon className="w-8 h-8" />
                      </div>
                    )}
                  </button>

                  {/* Uncluttered Item Details */}
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-bold text-[15px] sm:text-base text-[#641623] line-clamp-2 leading-snug">
                          {item.title}
                        </h4>
                        {item.subtitle && (
                          <p className="mt-0.5 text-xs text-[#641623]/65 truncate">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => removeLine(item.lineId)}
                        type="button"
                        disabled={isLoading}
                        aria-label={`Remove ${item.title}`}
                        className="text-[#641623]/40 hover:text-[#641623] p-1.5 -mt-1 -mr-1 transition-colors cursor-pointer shrink-0"
                      >
                        <svg
                          className="w-4 h-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6" />
                          <path d="M14 11v6" />
                        </svg>
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      {/* Bigger Tactile Quantity Stepper */}
                      <div className="inline-flex items-center h-9 px-1 rounded-full border border-[#641623]/25 bg-[#FBF8CF] text-sm font-bold text-[#641623] shadow-inner">
                        <button
                          onClick={() => updateLineQuantity(item.lineId, item.quantity - 1)}
                          type="button"
                          disabled={isLoading}
                          aria-label="Decrease quantity"
                          className="w-7 h-7 rounded-full hover:bg-[#641623]/10 disabled:opacity-30 cursor-pointer flex items-center justify-center transition-colors"
                        >
                          −
                        </button>
                        <span className="px-2 select-none min-w-[1.5rem] text-center">{item.quantity}</span>
                        <button
                          onClick={() => updateLineQuantity(item.lineId, item.quantity + 1)}
                          type="button"
                          disabled={isLoading}
                          aria-label="Increase quantity"
                          className="w-7 h-7 rounded-full hover:bg-[#641623]/10 disabled:opacity-30 cursor-pointer flex items-center justify-center transition-colors"
                        >
                          +
                        </button>
                      </div>

                      {/* Clean Price + Strikethrough */}
                      <div className="text-right flex flex-col items-end">
                        <div className="flex items-baseline gap-1.5">
                          {hasDiscount && (
                            <span className="text-xs text-[#2D2424]/45 line-through">
                              ₹{(originalPrice * item.quantity).toLocaleString('en-IN')}
                            </span>
                          )}
                          <span className="font-extrabold text-base text-[#641623]">
                            ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {itemSavings > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-100/80 px-1.5 py-0.5 rounded-full leading-none mt-0.5">
                            <CheckStrokeIcon className="w-2.5 h-2.5" />
                            Save ₹{itemSavings.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                );
              })}

              {/* Spacious Coupon & Craft Offers Panel */}
              <CartOffersBox subtotal={currentSubtotal} />
            </>
          )}

          {/* Personalized Upsell & "You May Also Pick" Swipe Deck (Mobile-First) */}
          {recommendations.length > 0 && (
            <div className="pt-2 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2.5 py-1 rounded-lg bg-[#641623] text-[#FBF8CF] text-[10px] font-bold uppercase tracking-[0.12em] whitespace-nowrap">
                    {items.length > 0 ? 'Pairs With Your Bag' : 'Popular Picks'}
                  </span>
                  <span className="text-[11px] font-semibold text-[#641623]/75 truncate">
                    {rewards.nextTier
                      ? `Reach ₹${rewards.nextTier.threshold.toLocaleString('en-IN')}`
                      : 'You may also pick'}
                  </span>
                </div>

                {/* Desktop quick-scroll arrows */}
                <div className="hidden sm:flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => scrollUpsells('left')}
                    aria-label="Previous recommendations"
                    className="w-6 h-6 rounded-full bg-white border border-[#641623]/20 text-[#641623] text-xs font-bold flex items-center justify-center hover:bg-[#FFF5CC] cursor-pointer"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollUpsells('right')}
                    aria-label="Next recommendations"
                    className="w-6 h-6 rounded-full bg-white border border-[#641623]/20 text-[#641623] text-xs font-bold flex items-center justify-center hover:bg-[#FFF5CC] cursor-pointer"
                  >
                    ›
                  </button>
                </div>
              </div>

              {/* Horizontal Snap Card Strip (Larger, Cleaner Cards) */}
              <div
                ref={upsellScrollRef}
                className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1.5 no-scrollbar"
              >
                {recommendations.map(({ product: rec, reason, unlocksNextTier }, idx) => {
                  const isUpsellAdding = addingUpsellId === rec.id;
                  const isUpsellAdded = addedUpsellId === rec.id;
                  return (
                    <div
                      key={rec.id}
                      className="w-[164px] sm:w-[174px] shrink-0 snap-start p-2.5 rounded-2xl bg-gradient-to-br from-white to-[#FFFBF7] border border-[#641623]/12 shadow-[0_4px_14px_rgba(100,22,35,0.06)] hover:shadow-[0_8px_22px_rgba(100,22,35,0.1)] hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="relative h-28 w-full rounded-xl overflow-hidden bg-[#FFFBF7] border border-[#641623]/10">
                          <button
                            type="button"
                            onClick={() => {
                              closeCart();
                              onNavigateProduct?.(rec.handle || rec.id);
                            }}
                            className="w-full h-full block cursor-pointer"
                          >
                            <img
                              src={optimizeShopifyImageUrl(rec.image, 240)}
                              alt={rec.name}
                              className="w-full h-full object-cover"
                              loading={idx < 3 ? 'eager' : 'lazy'}
                            />
                          </button>
                          {/* badge */}
                          <span
                            className={`absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold shadow-2xs leading-none ${
                              unlocksNextTier
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[#FFF5CC]/95 text-[#641623] border border-[#641623]/15'
                            }`}
                          >
                            {unlocksNextTier && <SparkleIcon className="w-2 h-2" />}
                            {reason}
                          </span>
                          {/* little love heart */}
                          <span className="absolute top-1.5 right-1.5 text-[#811B2B]/80 animate-heartPop">
                            <CrochetHeartIcon className="w-3.5 h-3.5" />
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            closeCart();
                            onNavigateProduct?.(rec.handle || rec.id);
                          }}
                          className="text-left w-full mt-1.5 cursor-pointer"
                        >
                          <h4 className="font-bold text-xs text-[#2D2424] line-clamp-2 leading-snug hover:text-[#641623]">
                            {rec.name}
                          </h4>
                        </button>
                      </div>

                      <div className="pt-2 border-t border-dashed border-[#641623]/15 space-y-2">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-sm font-extrabold text-[#641623]">
                            ₹{rec.price.toLocaleString('en-IN')}
                          </span>
                          {rec.originalPrice && rec.originalPrice > rec.price && (
                            <span className="text-[11px] text-[#2D2424]/45 line-through truncate">
                              ₹{rec.originalPrice.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isLoading || isUpsellAdding || !rec.variantId}
                          onClick={() => rec.variantId && handleUpsellAdd(rec.variantId, rec.id)}
                          className={`w-full min-h-[36px] py-1.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer active:scale-95 disabled:opacity-60 ${isUpsellAdded
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-[#FFFDF6] border-[#641623]/30 text-[#641623] hover:bg-[#641623] hover:text-white'
                            }`}
                        >
                          {isUpsellAdding ? (
                            'Adding...'
                          ) : isUpsellAdded ? (
                            <span className="inline-flex items-center justify-center gap-1">
                              <span>Added</span>
                              <CheckStrokeIcon className="w-3 h-3" />
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center gap-1">
                              <span>+ Add</span>
                              <CrochetHeartIcon className="w-3 h-3" />
                            </span>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Category Pills to Add More Products */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                {browseCategories.map((cat) => (
                  <button
                    key={cat.categoryId}
                    type="button"
                    onClick={() => {
                      closeCart();
                      onNavigateShop?.(cat.categoryId);
                    }}
                    className="px-2.5 py-1 rounded-full bg-white border border-[#641623]/20 hover:bg-[#FFF5CC] text-[11px] font-semibold text-[#641623] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    + {cat.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    closeCart();
                    onNavigateShop?.('all');
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#FCE2EB] border border-[#641623]/20 hover:bg-[#641623] hover:text-white text-[11px] font-bold text-[#641623] whitespace-nowrap cursor-pointer transition-colors"
                >
                  Shop All →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Compact Bottom Checkout Footer — fully opaque with safe-area bottom spacing */}
        {items.length > 0 && (
          <div
            data-testid="cart-drawer-footer"
            className="relative z-20 px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5 sm:pt-3.5 sm:pb-4 border-t-2 border-[#641623]/15 bg-[#FFFDF8] space-y-2 shadow-[0_-10px_28px_rgba(100,22,35,0.14)] shrink-0"
          >
            {/* Single Clean Total + Savings Summary Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-bold text-[#2D2424]">Estimated Total</span>
                  {totalCombinedSavings > 0 && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold leading-none">
                      <CheckStrokeIcon className="w-2.5 h-2.5" />
                      Save ₹{totalCombinedSavings.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#2D2424]/60 truncate mt-0.5">
                  {rewards.freeShippingUnlocked
                    ? rewards.discountAmount > 0 && rewards.discountCode
                      ? `${rewards.discountCode} applied • Free Delivery`
                      : 'Free Delivery (₹999+) included'
                    : rewards.discountAmount > 0 && rewards.discountCode
                    ? `${rewards.discountCode} applied • +₹${rewards.shippingCharge} delivery (< ₹999)`
                    : `+₹${rewards.shippingCharge} delivery included • ₹${rewards.amountToFreeShipping.toLocaleString('en-IN')} to FREE`}
                </p>
              </div>

              <div className="text-right shrink-0 flex items-baseline gap-1.5">
                {originalBagTotal > rewards.finalTotal && (
                  <span className="text-xs text-[#2D2424]/45 line-through">
                    ₹{(originalBagTotal + rewards.shippingCharge).toLocaleString('en-IN')}
                  </span>
                )}
                <span className="font-extrabold text-lg text-[#641623]">
                  ₹{cartTotal.toLocaleString('en-IN')}
                </span>
                {effectiveSavingsPct > 0 && (
                  <span className="text-[10px] font-extrabold text-emerald-700">
                    ({effectiveSavingsPct}% OFF)
                  </span>
                )}
              </div>
            </div>

            {hasInvalidItemPrice && (
              <p className="text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                We couldn&apos;t load the price for an item in your bag. Please remove it and re-add it from the shop.
              </p>
            )}

            {/* Compact Checkout CTA with shimmer */}
            <button
              onClick={proceedToCheckout}
              type="button"
              disabled={isLoading || rewards.finalTotal <= 0 || hasInvalidItemPrice}
              className="relative w-full overflow-hidden py-3 px-4 rounded-2xl bg-gradient-to-r from-[#811B2B] to-[#641623] hover:brightness-105 active:scale-[0.99] text-white font-bold text-sm sm:text-base flex items-center justify-between gap-2 shadow-[0_8px_22px_rgba(100,22,35,0.28)] transition-all cursor-pointer disabled:opacity-70"
            >
              {/* Shimmer sweep */}
              <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                <span className="absolute top-0 left-0 h-full w-1/3 bg-white/20 blur-[2px] animate-cartShimmer" />
              </span>
              <span className="relative flex items-center gap-2 font-ui font-semibold uppercase tracking-[0.05em]">
                <CrochetHeartIcon className="w-4 h-4" />
                <span>CHECKOUT • ₹{cartTotal.toLocaleString('en-IN')}</span>
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </span>

              <span className="relative flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold text-[#FBF8CF] whitespace-nowrap">
                <span>UPI</span>
                <span>•</span>
                <span>GPay</span>
                <span>•</span>
                <span>Cards</span>
              </span>
            </button>

            <p className="text-[10px] text-[#641623]/70 font-medium text-center leading-tight">
              <StitchAsteriskIcon className="w-2.5 h-2.5 text-[#811B2B]/80 inline-block mr-1 -mt-0.5" />
              <span>Handcrafted in Surat • Delivered in 4–7 days (8–10 days if out of stock)</span>
            </p>
          </div>
        )}
      </aside>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(drawerContent, document.body) : drawerContent;
};

