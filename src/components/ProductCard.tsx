import React, { useEffect, useMemo, useRef, useState } from 'react';
import { buildRouteUrl, handleSpaLinkClick, yarnCategory } from '../utils/routes';
import { Plus, Check, Heart, ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import { ProductVariantOption, ShopProduct } from '../data/allProductsData';

export interface ProductCardProps {
  product: ShopProduct;
  isLiked?: boolean;
  onProductClick?: (productId: string) => void;
  onAddToCart?: (product: ShopProduct, quantity?: number) => void;
  showQuantity?: boolean;
  onToggleWishlist?: (productId: string, e: React.MouseEvent) => void;
  className?: string;
  inHorizontalRail?: boolean;
}

const VARIANT_COLOUR_HEX_MAP: Array<{ match: RegExp; hex: string }> = [
  { match: /off[\s-]*white|cream|ivory/i, hex: '#FAF4E6' },
  { match: /pearl[\s-]*purple|lavender|lilac/i, hex: '#C8B2E6' },
  { match: /purple|violet|plum/i, hex: '#8A56AC' },
  { match: /maroon|burgundy|wine/i, hex: '#7D1935' },
  { match: /makeup[\s-]*pink|blush|soft[\s-]*pink|baby[\s-]*pink/i, hex: '#F4BCCB' },
  { match: /shaded[\s-]*pink|rose[\s-]*pink|hot[\s-]*pink/i, hex: '#E8739B' },
  { match: /pink/i, hex: '#F29AB3' },
  { match: /red|crimson|ruby/i, hex: '#C92A2A' },
  { match: /butter[\s-]*yellow|pastel[\s-]*yellow/i, hex: '#FBE68A' },
  { match: /yellow|gold|mustard|sunflower/i, hex: '#F3C13A' },
  { match: /shaded[\s-]*blue|sky[\s-]*blue|baby[\s-]*blue|light[\s-]*blue/i, hex: '#8AC4EC' },
  { match: /navy|royal[\s-]*blue/i, hex: '#284B8C' },
  { match: /blue/i, hex: '#5596D6' },
  { match: /sage|mint|olive|leaf/i, hex: '#7EA87C' },
  { match: /green/i, hex: '#528B55' },
  { match: /orange|peach|coral/i, hex: '#EC8A5C' },
  { match: /brown|chocolate|beige|tan/i, hex: '#8D6346' },
  { match: /black|charcoal/i, hex: '#2A2424' },
  { match: /white/i, hex: '#FFFFFF' },
];

const resolveVariantSwatchHex = (label: string, fallbackIndex: number): string => {
  const cleaned = label.trim();
  for (const entry of VARIANT_COLOUR_HEX_MAP) {
    if (entry.match.test(cleaned)) {
      return entry.hex;
    }
  }
  const palette = ['#F29AB3', '#FBE68A', '#8AC4EC', '#C8B2E6', '#7EA87C', '#EC8A5C'];
  return palette[fallbackIndex % palette.length];
};

const getVariantDisplayLabel = (variant: ProductVariantOption): string => {
  const colorOpt = variant.selectedOptions?.find((opt) =>
    /colou?r|shade|variant/i.test(opt.name)
  );
  return (colorOpt?.value || variant.title || '').trim();
};

const optimizeShopifyUrl = (url: string, width = 500) => {
  if (!url) return url;
  if (url.includes('cdn.shopify.com') && !url.includes('&width=')) {
    return `${url}&width=${width}&format=webp`;
  }
  return url;
};

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isLiked = false,
  onProductClick,
  onAddToCart,
  onToggleWishlist,
  className = '',
  inHorizontalRail = false,
  showQuantity = false,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [cartError, setCartError] = useState(false);
  const [isJustAdded, setIsJustAdded] = useState(false);
  const [isHeartPopping, setIsHeartPopping] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const lastSwipeAtRef = useRef<number>(0);

  // Real Shopify variants (only shown when product has 2+ non-default variants)
  const variantOptions = useMemo(() => {
    const list = (product.variants || []).filter((v) => {
      const label = getVariantDisplayLabel(v).toLowerCase();
      return label.length > 0 && label !== 'default title';
    });
    return list.length > 1 ? list : [];
  }, [product.variants]);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(() => {
    if (!product.variants || product.variants.length <= 1) return null;
    const initial =
      product.variants.find((v) => v.id === product.variantId) ||
      product.variants.find((v) => v.availableForSale) ||
      product.variants[0];
    return initial?.id ?? null;
  });

  useEffect(() => {
    if (showQuantity && variantOptions.some(v => v.id === selectedVariantId && v.availableForSale)) return;
    if (variantOptions.length > 1) {
      const initial =
        variantOptions.find((v) => v.id === product.variantId) ||
        variantOptions.find((v) => v.availableForSale) ||
        variantOptions[0];
      setSelectedVariantId(initial?.id ?? null);
    } else {
      setSelectedVariantId(null);
    }
    setSlideIndex(0);
  }, [product.id, product.variantId, variantOptions, showQuantity]);

  const activeVariant = useMemo(() => {
    if (variantOptions.length <= 1) return null;
    return variantOptions.find((v) => v.id === selectedVariantId) || variantOptions[0];
  }, [variantOptions, selectedVariantId]);

  const yarn = showQuantity || Boolean(yarnCategory(product.collectionHandles));
  const canOrder = !yarn || (activeVariant?.availableForSale ?? product.inStock);
  const activePrice = activeVariant ? activeVariant.price : product.price;
  const activeOriginalPrice = activeVariant
    ? activeVariant.originalPrice
    : product.originalPrice;
  const activeDiscount =
    activeOriginalPrice && activeOriginalPrice > activePrice
      ? `${Math.round(((activeOriginalPrice - activePrice) / activeOriginalPrice) * 100)}% OFF`
      : activeVariant
      ? undefined
      : product.discount;

  // Deduplicated gallery images for direct card carousel (includes variant images)
  const cardImages = useMemo(() => {
    const variantImgs = (product.variants || [])
      .map((v) => v.image)
      .filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
    const raw = [product.image, ...(product.images || []), ...variantImgs].filter(
      (u): u is string => typeof u === 'string' && u.trim().length > 0
    );
    // Keep the selected yarn image in the gallery even for a large shade range.
    if (showQuantity && activeVariant?.image) raw.unshift(activeVariant.image);
    return Array.from(new Set(raw)).slice(0, 8);
  }, [product.image, product.images, product.variants, showQuantity, activeVariant?.image]);

  const safeSlideIndex = slideIndex < cardImages.length ? slideIndex : 0;

  const handleSelectVariant = (variant: ProductVariantOption, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedVariantId(variant.id);
    if (showQuantity) setSlideIndex(0);
    else if (variant.image) {
      const matchedIdx = cardImages.findIndex((url) => url === variant.image);
      if (matchedIdx >= 0) {
        setSlideIndex(matchedIdx);
      }
    }
  };

  const goToPrevSlide = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (cardImages.length <= 1) return;
    setSlideIndex((prev) => (prev === 0 ? cardImages.length - 1 : prev - 1));
  };

  const goToNextSlide = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (cardImages.length <= 1) return;
    setSlideIndex((prev) => (prev + 1) % cardImages.length);
  };

  const handleImageTouchStart = (e: React.TouchEvent) => {
    if (cardImages.length <= 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleImageTouchEnd = (e: React.TouchEvent) => {
    if (cardImages.length <= 1 || touchStartX.current === null || touchStartY.current === null) {
      return;
    }
    const dx = touchStartX.current - e.changedTouches[0].clientX;
    const dy = touchStartY.current - e.changedTouches[0].clientY;
    if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) {
      lastSwipeAtRef.current = Date.now();
      if (dx > 0) {
        goToNextSlide();
      } else {
        goToPrevSlide();
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  // Quick Add click handler — always passes the exact selected Shopify variant
  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid card click navigation
    if (onAddToCart && canOrder) {
      const payload: ShopProduct = activeVariant
        ? {
            ...product,
            variantId: activeVariant.id,
            price: activeVariant.price,
            originalPrice: activeVariant.originalPrice,
            image: activeVariant.image || product.image,
            color: getVariantDisplayLabel(activeVariant) || product.color,
            inStock: activeVariant.availableForSale,
          }
        : product;
      try {
        if (showQuantity) {
          if (adding || !payload.inStock) return;
          setAdding(true);
          setCartError(false);
          await onAddToCart(payload, quantity);
        } else {
          await onAddToCart(payload);
        }
        setIsJustAdded(true);
        setTimeout(() => {
          setIsJustAdded(false);
        }, 1600);
      } catch (err) {
        if (showQuantity) setCartError(true);
        console.error('[ProductCard] Failed to add item to cart:', err);
      } finally {
        if (showQuantity) setAdding(false);
      }
    }
  };

  // Wishlist click handler with spring bounce pop
  const handleWishlistClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsHeartPopping(true);
    setTimeout(() => setIsHeartPopping(false), 400);
    if (onToggleWishlist) {
      onToggleWishlist(product.id, e);
    }
  };

  return (
    <div
      role={showQuantity ? 'group' : 'button'}
      tabIndex={showQuantity ? undefined : 0}
      onClick={() => {
        if (Date.now() - lastSwipeAtRef.current < 250) {
          return;
        }
        onProductClick?.(product.id);
      }}
      onKeyDown={(e) => {
        if ((inHorizontalRail || showQuantity) && e.currentTarget !== e.target) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onProductClick?.(product.id);
        }
      }}
      className={`group relative rounded-[20px] bg-gradient-to-b from-[#FFFBF7] to-[#FFF8F3] border border-[#811B2B]/10 shadow-[0_4px_16px_rgba(129,27,43,0.05)] hover:shadow-[0_16px_36px_rgba(129,27,43,0.14)] hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden cursor-pointer select-none active:scale-[0.99] ${className}`}
    >
      {/* Top Image Container */}
      <div className="relative aspect-[5/6] w-full overflow-hidden bg-[#FAF2E8]/60">
        {/* Discount Badge (when on sale) */}
        {activeDiscount && (
          <div className="absolute top-2.5 left-2.5 z-20 rounded-full bg-[#E8553A] text-white font-ui text-[10px] font-semibold uppercase tracking-[0.05em] px-2.5 py-1 shadow-md">
            {activeDiscount}
          </div>
        )}

        {/* Top Right Circular Wishlist Heart Button */}
        <button
          onClick={handleWishlistClick}
          type="button"
          aria-label={isLiked ? 'Remove from wishlist' : 'Add to wishlist'}
          className="group/heart absolute top-2.5 right-2.5 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/90 backdrop-blur-sm border border-[#811B2B]/10 text-[#811B2B] flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#811B2B]/30"
        >
          <span
            className={`transition-transform duration-300 ${isHeartPopping ? 'scale-130' : 'scale-100'
              }`}
          >
            {isLiked ? (
              <Heart className="w-4 h-4 fill-[#811B2B] text-[#811B2B]" />
            ) : (
              <Heart className="w-4 h-4 text-[#811B2B] stroke-[2.2]" />
            )}
          </span>
        </button>

        {/* Swipeable / Slideable Product Image Track */}
        <div
          className={`w-full h-full relative overflow-hidden ${inHorizontalRail ? '' : 'touch-pan-y'}`}
          onTouchStart={inHorizontalRail ? undefined : handleImageTouchStart}
          onTouchEnd={inHorizontalRail ? undefined : handleImageTouchEnd}
        >
          {cardImages.length > 0 ? (
            <div
              className="flex w-full h-full transition-transform duration-300 ease-out will-change-transform"
              style={{ transform: `translate3d(-${safeSlideIndex * 100}%, 0, 0)` }}
            >
              {cardImages.map((imgUrl, idx) => (
                <div
                  key={`${imgUrl}-${idx}`}
                  className="w-full h-full shrink-0 relative transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                >
                  <img
                    src={optimizeShopifyUrl(imgUrl, 500)}
                    alt={idx === 0 ? product.name : `${product.name} view ${idx + 1}`}
                    loading={idx > 0 && idx === safeSlideIndex ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable={false}
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                    className="w-full h-full object-cover select-none block"
                  />
                </div>
              ))}
            </div>
          ) : yarn ? (
            <div className="w-full h-full grid place-content-center justify-items-center gap-2 bg-[#fff6e4] text-[#811B2B]/75 font-ui text-xs">
              <ImageOff aria-hidden="true" size={26} strokeWidth={1.4} />
              Photo unavailable
            </div>
          ) : <div className="w-full h-full bg-[#FBF8CF]" />}
        </div>

        {/* Desktop Prev/Next Slide Arrows on Hover (when product has > 1 image) */}
        {cardImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={goToPrevSlide}
              aria-label={`Previous image for ${product.name}`}
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-white/85 hover:bg-white text-[#641623] border border-[#641623]/15 shadow-xs items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer active:scale-90"
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={goToNextSlide}
              aria-label={`Next image for ${product.name}`}
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-white/85 hover:bg-white text-[#641623] border border-[#641623]/15 shadow-xs items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer active:scale-90"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </>
        )}

        {/* Small Image Slide Dots (interactive, no overlap with mobile + Quick Add) */}
        {cardImages.length > 1 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-2.5 left-2.5 sm:left-1/2 sm:-translate-x-1/2 sm:bottom-3 sm:group-hover:bottom-13 z-20 flex items-center gap-1 px-1.5 py-1 rounded-full bg-white/85 backdrop-blur-xs border border-[#641623]/12 shadow-2xs transition-all duration-200"
          >
            {cardImages.map((_, idx) => {
              const isActive = idx === safeSlideIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlideIndex(idx);
                  }}
                  aria-label={`View image ${idx + 1} of ${cardImages.length}`}
                  aria-current={isActive ? 'true' : 'false'}
                  className={`rounded-full transition-all duration-200 cursor-pointer ${isActive
                    ? 'w-3 h-1.5 bg-[#811B2B]'
                    : 'w-1.5 h-1.5 bg-[#641623]/30 hover:bg-[#641623]/60'
                    }`}
                />
              );
            })}
          </div>
        )}

        {!showQuantity && canOrder && <>
        {/* Desktop Quick Add Button: Slides smoothly upwards into bottom of image */}
        <div className="hidden sm:block absolute bottom-3 left-3 right-3 z-20 pointer-events-none">
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Quick add ${product.name} to cart`}
            className={`w-full py-2 px-3 rounded-full font-ui font-semibold text-xs sm:text-sm uppercase tracking-[0.05em] shadow-md flex items-center justify-center gap-1.5 transition-all duration-300 ease-out cursor-pointer pointer-events-auto transform translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 active:scale-95 focus:opacity-100 focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-[#811B2B]/40 ${isJustAdded
              ? 'bg-[#2E7D32] text-white'
              : 'bg-[#811B2B] hover:bg-[#641623] text-[#FFFEF8]'
              }`}
          >
            {isJustAdded ? (
              <>
                <Check className="w-4 h-4 stroke-[2.6] animate-bounce" />
                <span>Added to bag!</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 stroke-[2.4]" />
                <span>Quick Add</span>
              </>
            )}
          </button>
        </div>

        {/* Mobile Quick Add Button: Morphs into crisp "Added" pill on tap */}
        <button
          type="button"
          onClick={handleQuickAdd}
          aria-label={`Quick add ${product.name} to cart`}
          className={`sm:hidden absolute bottom-2.5 right-2.5 z-20 h-8 rounded-full shadow-md flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-90 focus:outline-none ${isJustAdded
            ? 'bg-[#2E7D32] text-white px-2.5 gap-1'
            : 'bg-[#811B2B] text-[#FFFEF8] w-8'
            }`}
        >
          {isJustAdded ? (
            <>
              <Check className="w-3.5 h-3.5 stroke-[2.8]" />
              <span className="text-[11px] font-ui font-semibold uppercase tracking-[0.05em]">Added</span>
            </>
          ) : (
            <Plus className="w-4 h-4 stroke-[2.4]" />
          )}
        </button>
        </>}
      </div>

      {/* Bottom Details Container */}
      <div className="px-2.5 py-2.5 sm:px-3.5 sm:py-3 text-left flex flex-col justify-between flex-1 gap-1">
        <div>
          {/* Title */}
          <h3 className="font-handwritten font-semibold text-[clamp(1.1875rem,1.05rem+0.45vw,1.4375rem)] text-[#641623] group-hover:text-[#811B2B] transition-colors line-clamp-1 leading-[1.15] pb-0.5">
            {showQuantity ? (
              <a href={buildRouteUrl('product', product.id)} onClick={e => {
                e.stopPropagation();
                if (onProductClick) handleSpaLinkClick(e, () => onProductClick(product.id));
              }}>{product.name}</a>
            ) : product.name}
          </h3>

          {/* Subtitle / Type */}
          <p className="font-label text-[9.5px] sm:text-[10.5px] uppercase tracking-[0.08em] text-[#811B2B]/70 font-medium mt-0.5 line-clamp-1">
            {product.subtitle}
          </p>
        </div>

        {/* Colour Variant Swatches (directly on card from real Shopify variants) */}
        {showQuantity && variantOptions.length > 1 ? (
          <select aria-label={`Choose variant for ${product.name}`} value={activeVariant?.id}
            className="w-full min-w-0 rounded-xl border border-[#811B2B]/20 bg-white px-2 py-2 font-ui text-sm"
            onClick={e => e.stopPropagation()}
            onChange={e => { setSelectedVariantId(e.target.value); setSlideIndex(0); setCartError(false); }}>
            {variantOptions.map(v => (
              <option key={v.id} value={v.id} disabled={!v.availableForSale || v.price <= 0}>
                {v.title}{!v.availableForSale || v.price <= 0 ? ' (Out of stock)' : ''}
              </option>
            ))}
          </select>
        ) : variantOptions.length > 1 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1.5 flex-wrap pt-1"
            role="radiogroup"
            aria-label={`Choose colour for ${product.name}`}
          >
            {variantOptions.map((variant, idx) => {
              const label = getVariantDisplayLabel(variant);
              const swatchHex = resolveVariantSwatchHex(label, idx);
              const isSelected = activeVariant?.id === variant.id;
              const isLight = /^#(fff|faf|fbe)/i.test(swatchHex);

              return (
                <button
                  key={variant.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={inHorizontalRail && !variant.availableForSale}
                  aria-label={`${label}${!variant.availableForSale ? ' (Out of stock)' : ''}`}
                  title={label}
                  onClick={(e) => handleSelectVariant(variant, e)}
                  className={`relative w-5 h-5 rounded-full transition-all cursor-pointer flex-shrink-0 ${
                    isSelected
                      ? 'ring-2 ring-[#811B2B] ring-offset-1 ring-offset-[#FFFBF7] scale-110'
                      : 'hover:scale-110 opacity-85 hover:opacity-100'
                  } ${isLight ? 'border border-[#641623]/30' : 'border border-black/15'} ${
                    !variant.availableForSale ? 'opacity-45' : ''
                  }`}
                  style={{ backgroundColor: swatchHex }}
                />
              );
            })}
            {activeVariant && (
              <span className="font-ui text-[10px] font-medium text-[#641623]/75 ml-0.5 truncate max-w-[110px]">
                {getVariantDisplayLabel(activeVariant)}
              </span>
            )}
          </div>
        )}

        {/* Price Row */}
        <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap pt-1 font-ui">
          <span className="text-[14px] sm:text-[16px] font-bold text-[#811B2B] tracking-tight">
            {activePrice > 0 || activeVariant || product.variantId ? '₹' + activePrice.toLocaleString('en-IN') : 'Price unavailable'}
          </span>

          {activeOriginalPrice && activeOriginalPrice > activePrice && (
            <span className="text-[10px] sm:text-[11px] text-[#2D2424]/45 line-through">
              ₹{activeOriginalPrice.toLocaleString('en-IN')}
            </span>
          )}
        </div>
        {!canOrder && (
          <span className="mt-1 rounded-full bg-[#811B2B]/10 text-[#811B2B] py-2.5 font-ui text-center text-sm font-semibold">Out of stock</span>
        )}
        {showQuantity && canOrder && (
          <div className="font-ui text-sm mt-1" onClick={e => e.stopPropagation()}>
            <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-medium">In stock</span>
              <div className="inline-flex items-center border border-[#811B2B]/20 rounded-full bg-white">
                <button type="button" className="size-9 disabled:opacity-40" aria-label="Decrease quantity" disabled={quantity <= 1}
                  onClick={() => setQuantity(q => q - 1)}>−</button>
                <span className="min-w-5 text-center">{quantity}</span>
                <button type="button" className="size-9" aria-label="Increase quantity" onClick={() => setQuantity(q => q + 1)}>+</button>
              </div>
            </div>
            <button type="button" disabled={adding}
              aria-label={`Add ${product.name} to cart`} onClick={handleQuickAdd}
              className="rounded-full w-full py-2.5 bg-[#811B2B] hover:bg-[#641623] text-white font-bold disabled:opacity-60 cursor-pointer">
              {adding ? 'Adding…' : isJustAdded ? 'Added!' : 'Add to Cart'}
            </button>
            {cartError && <p role="alert" className="mt-1 text-xs">Couldn’t add this item. Please try again.</p>}
          </div>
        )}
      </div>
    </div>
  );
};
