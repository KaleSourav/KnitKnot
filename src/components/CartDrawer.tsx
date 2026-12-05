import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  SavingsGlowIcon,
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

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* 1. Backdrop Overlay */}
      <div
        onClick={closeCart}
        className="fixed inset-0 bg-[#2D2424]/45 backdrop-blur-[2px] transition-opacity duration-300"
        aria-hidden="true"
      />

      {/* 2. Slide-Over Panel */}
      <aside
        className="relative w-full max-w-md bg-[#FBF8CF] text-[#2D2424] h-full shadow-[0_0_50px_rgba(100,22,35,0.2)] flex flex-col font-['Fredoka'] z-10 transition-transform duration-300 ease-out transform translate-x-0"
        aria-label="Shopping Cart Drawer"
      >
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-[#641623]/15 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-lg sm:text-xl text-[#641623] flex items-center gap-2">
              <span>Your Crochet Bag</span>
              <CrochetHeartIcon className="w-4 h-4 text-[#811B2B]/80" />
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FCE2EB] text-[#641623] text-xs font-bold">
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

        {/* Gamified 3-Tier Stitch & Bloom Trail */}
        <RewardMilestoneBar subtotal={currentSubtotal} promoCode={appliedPromoCode} />

        {/* Cart Items List + Smart Mobile-First Recommendations */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5 space-y-3.5">
          {items.length === 0 ? (
            <div className="py-4 flex flex-col items-center justify-center text-center text-[#641623]">
              <div className="w-16 h-16 rounded-full bg-[#FFF5CC] border border-[#641623]/15 flex items-center justify-center mb-3">
                <YarnSpoolIcon className="w-8 h-8 text-[#641623]/75" />
              </div>
              <h3 className="font-bold text-base sm:text-lg mb-1">Your bag is empty</h3>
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
              {items.map((item) => (
                <div
                  key={item.lineId}
                  className="relative p-3 rounded-2xl bg-white border border-[#641623]/12 shadow-xs flex gap-3 items-center"
                >
                  {/* Product Image */}
                  <button
                    type="button"
                    onClick={() => {
                      if (item.handle) {
                        closeCart();
                        onNavigateProduct?.(item.handle);
                      }
                    }}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-white border border-[#641623]/10 flex-shrink-0 cursor-pointer"
                  >
                    {item.image ? (
                      <img
                        src={optimizeShopifyImageUrl(item.image, 160)}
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

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-sm text-[#641623] truncate leading-tight">
                        {item.title}
                      </h4>
                      <button
                        onClick={() => removeLine(item.lineId)}
                        type="button"
                        disabled={isLoading}
                        aria-label={`Remove ${item.title}`}
                        className="text-[#641623]/40 hover:text-[#641623] p-1 -mt-1 -mr-1 transition-colors cursor-pointer"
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

                    {/* Variant / Category Tag */}
                    {item.subtitle && (
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[#FCE2EB]/80 text-[10px] font-semibold text-[#641623] truncate max-w-full">
                        {item.subtitle}
                      </span>
                    )}

                    <div className="flex items-center justify-between gap-2 mt-2">
                      {/* Stepper */}
                      <div className="inline-flex items-center h-7 px-2 rounded-full border border-[#641623]/25 bg-[#FBF8CF] text-xs font-bold text-[#641623]">
                        <button
                          onClick={() => updateLineQuantity(item.lineId, item.quantity - 1)}
                          type="button"
                          disabled={isLoading}
                          aria-label="Decrease quantity"
                          className="px-1.5 hover:opacity-70 disabled:opacity-30 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="px-2 select-none">{item.quantity}</span>
                        <button
                          onClick={() => updateLineQuantity(item.lineId, item.quantity + 1)}
                          type="button"
                          disabled={isLoading}
                          aria-label="Increase quantity"
                          className="px-1.5 hover:opacity-70 disabled:opacity-30 cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      {/* Price + Compare-At Savings */}
                      <div className="text-right">
                        <div className="flex items-baseline justify-end gap-1.5">
                          {item.originalPrice && item.originalPrice > item.price && (
                            <span className="text-[11px] text-[#2D2424]/45 line-through">
                              ₹{(item.originalPrice * item.quantity).toLocaleString('en-IN')}
                            </span>
                          )}
                          <span className="font-bold text-sm text-[#641623]">
                            ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {item.originalPrice && item.originalPrice > item.price && (
                          <span className="text-[10px] font-bold text-emerald-700 block leading-none mt-0.5">
                            ({Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)}% OFF)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Option inside Cart to Keep Adding More Products */}
              <button
                type="button"
                onClick={() => {
                  closeCart();
                  onNavigateShop?.('all');
                }}
                className="w-full py-2.5 px-4 rounded-2xl border border-dashed border-[#641623]/30 bg-white/75 hover:bg-white text-xs font-bold text-[#641623] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>+ Add more crochet items to your bag</span>
                <span aria-hidden="true">→</span>
              </button>

              {/* Coupon Input + View All Craft Offers */}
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

              {/* Horizontal Snap Card Strip (Fits 2+ cards cleanly on Mobile 390px) */}
              <div
                ref={upsellScrollRef}
                className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1.5 no-scrollbar"
              >
                {recommendations.map(({ product: rec, reason, unlocksNextTier }, idx) => {
                  const isUpsellAdding = addingUpsellId === rec.id;
                  const isUpsellAdded = addedUpsellId === rec.id;
                  return (
                    <div
                      key={rec.id}
                      className="w-[148px] sm:w-[158px] shrink-0 snap-start p-2 rounded-2xl bg-white border border-[#641623]/12 shadow-2xs flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative h-24 w-full rounded-xl overflow-hidden bg-[#FFFBF7] border border-[#641623]/10">
                          <button
                            type="button"
                            onClick={() => {
                              closeCart();
                              onNavigateProduct?.(rec.handle || rec.id);
                            }}
                            className="w-full h-full block cursor-pointer"
                          >
                            <img
                              src={optimizeShopifyImageUrl(rec.image, 220)}
                              alt={rec.name}
                              className="w-full h-full object-cover"
                              loading={idx < 3 ? 'eager' : 'lazy'}
                            />
                          </button>
                          <span
                            className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold shadow-2xs leading-none ${
                              unlocksNextTier
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[#FFF5CC]/95 text-[#641623] border border-[#641623]/15'
                            }`}
                          >
                            {reason}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            closeCart();
                            onNavigateProduct?.(rec.handle || rec.id);
                          }}
                          className="text-left w-full mt-2 cursor-pointer"
                        >
                          <h4 className="font-bold text-xs text-[#2D2424] line-clamp-2 leading-tight hover:text-[#641623] min-h-[2rem]">
                            {rec.name}
                          </h4>
                        </button>
                      </div>

                      <div className="mt-2 pt-1.5 border-t border-[#641623]/10 space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-baseline gap-1 min-w-0">
                            <span className="text-xs font-extrabold text-[#641623]">
                              ₹{rec.price.toLocaleString('en-IN')}
                            </span>
                            {rec.originalPrice && rec.originalPrice > rec.price && (
                              <span className="text-[10px] text-[#2D2424]/45 line-through truncate">
                                ₹{rec.originalPrice.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              closeCart();
                              onNavigateProduct?.(rec.handle || rec.id);
                            }}
                            className="text-[10px] font-semibold text-[#811B2B] underline underline-offset-2 cursor-pointer shrink-0"
                          >
                            Details
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isLoading || isUpsellAdding || !rec.variantId}
                          onClick={() => rec.variantId && handleUpsellAdd(rec.variantId, rec.id)}
                          className={`w-full min-h-[32px] py-1 px-2.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer active:scale-95 disabled:opacity-60 ${isUpsellAdded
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
                            '+ Add To Bag'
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

        {/* Bottom Checkout Footer with Floating Savings Ribbon */}
        {items.length > 0 && (
          <div className="relative p-4 sm:p-5 border-t border-[#641623]/15 bg-white space-y-2.5 shadow-[0_-8px_24px_rgba(100,22,35,0.06)]">
            {totalCombinedSavings > 0 && (
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[11px] font-extrabold shadow-md whitespace-nowrap flex items-center gap-1.5">
                <SavingsGlowIcon className="w-3.5 h-3.5 text-[#FFF5CC] shrink-0" />
                <span>₹{totalCombinedSavings.toLocaleString('en-IN')} Saved so far!</span>
              </div>
            )}

            {/* Estimated Total + Reward Breakdown */}
            <div className={`flex items-start justify-between gap-2 ${totalCombinedSavings > 0 ? 'pt-1.5' : ''}`}>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#2D2424]">
                  <span className="w-5 h-5 rounded-md bg-[#641623] text-[#FBF8CF] text-[10px] font-black flex items-center justify-center">
                    ₹
                  </span>
                  <span>Estimated Total</span>
                </div>
                <p className="text-[11px] text-[#2D2424]/60 mt-0.5">
                  {rewards.discountAmount > 0 && rewards.discountCode
                    ? `${rewards.discountCode} (-₹${rewards.discountAmount.toLocaleString('en-IN')}) applied · Free Shipping`
                    : rewards.nextTier
                    ? `Free shipping included · Add ₹${rewards.amountToNextTier.toLocaleString('en-IN')} for ${rewards.nextTier.label}`
                    : 'Free Pan-India Shipping included'}
                </p>
              </div>

              <div className="text-right">
                <div className="flex items-baseline justify-end gap-1.5">
                  {originalBagTotal > rewards.finalTotal && (
                    <span className="text-xs text-[#2D2424]/45 line-through">
                      ₹{originalBagTotal.toLocaleString('en-IN')}
                    </span>
                  )}
                  <span className="font-extrabold text-lg text-[#641623]">
                    ₹{rewards.finalTotal.toLocaleString('en-IN')}
                  </span>
                </div>
                {effectiveSavingsPct > 0 && (
                  <span className="text-[11px] font-extrabold text-emerald-700 block leading-none">
                    ({effectiveSavingsPct}% OFF TOTAL)
                  </span>
                )}
              </div>
            </div>

            {hasInvalidItemPrice && (
              <p className="text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                We couldn&apos;t load the price for an item in your bag. Please remove it and re-add it from the shop.
              </p>
            )}

            {/* Direct Checkout CTA Button with UPI/Cards Quick Badges */}
            <button
              onClick={proceedToCheckout}
              type="button"
              disabled={isLoading || rewards.finalTotal <= 0 || hasInvalidItemPrice}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#811B2B] to-[#641623] hover:brightness-105 active:scale-[0.99] text-white font-bold text-sm sm:text-base flex items-center justify-between gap-2 shadow-[0_6px_18px_rgba(100,22,35,0.24)] transition-all cursor-pointer disabled:opacity-70"
            >
              <span className="flex items-center gap-2 tracking-wide">
                <span>CHECKOUT • ₹{rewards.finalTotal.toLocaleString('en-IN')}</span>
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

              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold text-[#FBF8CF] whitespace-nowrap">
                <span>UPI</span>
                <span>•</span>
                <span>GPay</span>
                <span>•</span>
                <span>Cards</span>
              </span>
            </button>

            {/* Handmade Craft & Security Trust Caption */}
            <p className="text-[10.5px] text-[#641623]/75 font-medium pt-0.5 text-center leading-snug">
              <StitchAsteriskIcon className="w-2.5 h-2.5 text-[#811B2B]/80 inline-block mr-1 -mt-0.5" />
              <span>Handcrafted in Surat • Delivered in 4–7 days (8–10 days if out of stock)</span>
            </p>
          </div>
        )}
      </aside>
    </div>
  );
};

