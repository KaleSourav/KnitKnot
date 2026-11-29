import React, { useEffect, useMemo, useState } from 'react';
import { useCart } from '../context/CartContext';
import { useProducts } from '../context/ProductContext';
import { calculateCartRewards } from '../../shared/rewardTiers';
import { RewardMilestoneBar } from './RewardMilestoneBar';
import { DaisyIcon, YarnBallIcon } from './ArtisanIcons';
import { computeItemsSubtotal, parsePositivePrice } from '../utils/priceResolution';

interface CartDrawerProps {
  onNavigateShop?: (category?: string) => void;
  onNavigateProduct?: (productId: string) => void;
}

const optimizeShopifyUrl = (url?: string, width = 200) => {
  if (!url) return '';
  if (url.includes('cdn.shopify.com') && !url.includes('&width=')) {
    return `${url}&width=${width}&format=webp`;
  }
  return url;
};

export const CartDrawer: React.FC<CartDrawerProps> = ({
  onNavigateShop,
  onNavigateProduct,
}) => {
  const {
    isCartOpen,
    closeCart,
    items,
    cost,
    isLoading,
    addToShopifyCart,
    updateLineQuantity,
    removeLine,
    proceedToCheckout,
  } = useCart();
  const { products } = useProducts();
  const [addingUpsellId, setAddingUpsellId] = useState<string | null>(null);
  const [addedUpsellId, setAddedUpsellId] = useState<string | null>(null);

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

  // Gamified 3-tier milestone calculation (₹999 Free Shipping, ₹1,499 10% Off, ₹2,499 20% Off)
  const computedSubtotal = computeItemsSubtotal(items);
  const shopifySubtotal = parsePositivePrice(cost.subtotal);
  const currentSubtotal = shopifySubtotal > 0 ? shopifySubtotal : computedSubtotal;
  const hasInvalidItemPrice = items.some((it) => parsePositivePrice(it.price) <= 0);
  const rewards = useMemo(() => calculateCartRewards(currentSubtotal), [currentSubtotal]);

  // Frequently Bought Together upsells tailored to help unlock the next reward tier
  const upsellProducts = useMemo(() => {
    if (items.length === 0 || products.length === 0) return [];
    const cartVariantIds = new Set(items.map((it) => it.variantId));
    const cartHandles = new Set(items.map((it) => it.handle).filter(Boolean));
    const candidates = products.filter(
      (p) =>
        p.inStock &&
        Boolean(p.variantId) &&
        parsePositivePrice(p.price) > 0 &&
        Boolean(p.image) &&
        !cartVariantIds.has(p.variantId!) &&
        !(p.handle && cartHandles.has(p.handle))
    );

    const targetGap = rewards.amountToNextTier > 0 ? rewards.amountToNextTier : 350;
    const sorted = [...candidates].sort((a, b) => {
      const aReaches = a.price >= targetGap && a.price <= targetGap + 450 ? 0 : 1;
      const bReaches = b.price >= targetGap && b.price <= targetGap + 450 ? 0 : 1;
      if (aReaches !== bReaches) return aReaches - bReaches;
      return Math.abs(a.price - Math.min(targetGap, 650)) - Math.abs(b.price - Math.min(targetGap, 650));
    });

    return sorted.slice(0, 3);
  }, [items, products, rewards.amountToNextTier]);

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
              <span className="text-sm font-normal text-[#641623]/70">♡</span>
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FCE2EB] text-[#641623] text-xs font-bold">
              {items.reduce((acc, it) => acc + it.quantity, 0)}
            </span>
          </div>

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

        {/* Gamified 3-Tier Progress Milestone Bar */}
        <RewardMilestoneBar subtotal={currentSubtotal} />

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#641623]">
              <div className="w-20 h-20 rounded-full bg-[#FFF5CC] border border-[#641623]/15 flex items-center justify-center mb-4">
                <YarnBallIcon className="w-10 h-10 text-[#641623]/70" />
              </div>
              <h3 className="font-bold text-lg mb-1">Your bag is empty</h3>
              <p className="text-xs text-[#2D2424]/70 max-w-xs mb-6">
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
            items.map((item) => (
              <div
                key={item.lineId}
                className="relative p-3 rounded-2xl bg-white border border-[#641623]/12 shadow-xs flex gap-3.5 items-center"
              >
                {/* Product Image */}
                <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-white border border-[#641623]/10 flex-shrink-0">
                  {item.image ? (
                    <img
                      src={optimizeShopifyUrl(item.image, 160)}
                      alt={item.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#641623]/40">
                      <DaisyIcon className="w-8 h-8" />
                    </div>
                  )}
                </div>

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

                  {item.subtitle && (
                    <p className="text-[11px] text-[#2D2424]/60 truncate mt-0.5">{item.subtitle}</p>
                  )}

                  <div className="flex items-center justify-between mt-2.5">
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

                    {/* Price */}
                    <span className="font-bold text-sm text-[#641623]">
                      ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Frequently Bought Together Upsell Section */}
          {items.length > 0 && upsellProducts.length > 0 && (
            <div className="pt-2 space-y-3">
              {/* Divider & Pill Header */}
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#641623]/15" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#641623]/70">
                  or pair it with
                </span>
                <div className="h-px flex-1 bg-[#641623]/15" />
              </div>

              <div className="w-full py-2 px-3 rounded-xl bg-[#641623] text-[#FBF8CF] text-center text-[11px] font-bold uppercase tracking-[0.14em] shadow-xs">
                Frequently Bought Together
              </div>

              <div className="space-y-2.5">
                {upsellProducts.map((upsell) => {
                  const isUpsellAdding = addingUpsellId === upsell.id;
                  const isUpsellAdded = addedUpsellId === upsell.id;
                  return (
                    <div
                      key={upsell.id}
                      className="p-2.5 rounded-2xl bg-white border border-[#641623]/12 shadow-2xs flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          closeCart();
                          onNavigateProduct?.(upsell.handle || upsell.id);
                        }}
                        className="w-13 h-13 rounded-xl overflow-hidden bg-[#FFFBF7] border border-[#641623]/10 flex-shrink-0 cursor-pointer"
                      >
                        <img
                          src={optimizeShopifyUrl(upsell.image, 140)}
                          alt={upsell.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </button>

                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-xs text-[#2D2424] truncate">
                          {upsell.name}
                        </h4>
                        <p className="text-xs font-extrabold text-[#641623] mt-0.5">
                          ₹{upsell.price.toLocaleString('en-IN')}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            closeCart();
                            onNavigateProduct?.(upsell.handle || upsell.id);
                          }}
                          className="text-[11px] font-semibold text-[#811B2B] underline underline-offset-2 hover:text-[#641623] mt-0.5 cursor-pointer"
                        >
                          Show Details
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isLoading || isUpsellAdding || !upsell.variantId}
                        onClick={() => upsell.variantId && handleUpsellAdd(upsell.variantId, upsell.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shrink-0 active:scale-95 disabled:opacity-60 ${
                          isUpsellAdded
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-[#FFFDF6] border-[#641623]/30 text-[#641623] hover:bg-[#641623] hover:text-white'
                        }`}
                      >
                        {isUpsellAdding ? 'Adding...' : isUpsellAdded ? 'Added ✓' : 'Add To Cart'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Checkout Footer */}
        {items.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-[#641623]/15 bg-white space-y-2.5">
            {/* Subtotal / Discount Savings Breakdown */}
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#2D2424]/75 font-medium">Subtotal</span>
              <span className="font-bold text-[#2D2424]">
                ₹{currentSubtotal.toLocaleString('en-IN')}
              </span>
            </div>

            {rewards.discountAmount > 0 && (
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="font-bold text-emerald-700 flex items-center gap-1">
                  <span>Savings</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px]">
                    {rewards.discountPercent}% OFF
                  </span>
                </span>
                <span className="font-extrabold text-emerald-700">
                  -₹{rewards.discountAmount.toLocaleString('en-IN')}
                </span>
              </div>
            )}

            {hasInvalidItemPrice && (
              <p className="text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                We couldn&apos;t load the price for an item in your bag. Please remove it and re-add it from the shop.
              </p>
            )}

            <p className="text-[11px] text-[#2D2424]/60">
              {rewards.freeShippingUnlocked
                ? 'Free Express Shipping applied • Extra tier discounts apply automatically.'
                : 'Taxes and tier rewards calculated automatically at checkout.'}
            </p>

            {/* Direct Checkout CTA Button */}
            <button
              onClick={proceedToCheckout}
              type="button"
              disabled={isLoading || rewards.finalTotal <= 0 || hasInvalidItemPrice}
              className="w-full py-3.5 rounded-full bg-[#641623] hover:bg-[#52121c] active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(100,22,35,0.2)] transition-all cursor-pointer disabled:opacity-70"
            >
              <span>Checkout • ₹{rewards.finalTotal.toLocaleString('en-IN')}</span>
              {rewards.discountAmount > 0 && (
                <span className="text-xs font-normal text-white/75 line-through">
                  ₹{currentSubtotal.toLocaleString('en-IN')}
                </span>
              )}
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
            </button>

            {/* Secure Payment Trust Badge */}
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#641623]/70 font-medium">
              <svg className="w-3.5 h-3.5 text-emerald-600" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
              </svg>
              <span>Secure Checkout powered by Shopify • UPI & Cards accepted</span>
            </div>

            {/* Handmade Craft & 24h Return Reassurance */}
            <div className="pt-1.5 border-t border-[#641623]/10 text-center">
              <span className="text-[10px] text-[#641623]/75 font-medium leading-tight block">
                ✦ 7–10 days handmade production • 24-hr return on transit defects with unboxing video
              </span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};

