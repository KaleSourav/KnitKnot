import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Check, Heart, ChevronLeft, ChevronRight } from 'lucide-react';
import { ShopProduct } from '../data/allProductsData';

export interface ProductCardProps {
  product: ShopProduct;
  isLiked?: boolean;
  onProductClick?: (productId: string) => void;
  onAddToCart?: (product: ShopProduct) => void;
  onToggleWishlist?: (productId: string, e: React.MouseEvent) => void;
  className?: string;
}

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
}) => {
  const [isJustAdded, setIsJustAdded] = useState(false);
  const [isHeartPopping, setIsHeartPopping] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const lastSwipeAtRef = useRef<number>(0);

  // Deduplicated gallery images for direct card carousel (up to 6 slides cleanly)
  const cardImages = useMemo(() => {
    const raw = [product.image, ...(product.images || [])].filter(
      (u): u is string => typeof u === 'string' && u.trim().length > 0
    );
    return Array.from(new Set(raw)).slice(0, 6);
  }, [product.image, product.images]);

  useEffect(() => {
    setSlideIndex(0);
  }, [product.id]);

  const safeSlideIndex = slideIndex < cardImages.length ? slideIndex : 0;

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

  // Quick Add click handler with instant visual feedback only when cart mutation succeeds
  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid card click navigation
    if (onAddToCart) {
      try {
        await onAddToCart(product);
        setIsJustAdded(true);
        setTimeout(() => {
          setIsJustAdded(false);
        }, 1600);
      } catch (err) {
        console.error('[ProductCard] Failed to add item to cart:', err);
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
      role="button"
      tabIndex={0}
      onClick={() => {
        if (Date.now() - lastSwipeAtRef.current < 250) {
          return;
        }
        onProductClick?.(product.id);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onProductClick?.(product.id);
        }
      }}
      className={`group relative rounded-[20px] bg-[#FFFBF7] border border-[#811B2B]/10 shadow-[0_4px_16px_rgba(129,27,43,0.04)] hover:shadow-[0_14px_32px_rgba(129,27,43,0.12)] hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden cursor-pointer select-none active:scale-[0.99] ${className}`}
    >
      {/* Top Image Container */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#FAF2E8]/60">
        {/* Scalloped Yellow Discount / NEW Badge */}
        {product.badge && (
          <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none">
            <div className="relative inline-flex items-center justify-center px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-[#FFE485] border border-dashed border-[#B45309] text-[#78350F] text-[10px] sm:text-xs font-bold shadow-xs">
              <span className="tracking-tight">{product.badge}</span>
            </div>
          </div>
        )}

        {/* Cute Knotsnco Decorative Pop-in Element on Hover (Tiny Crochet Flower) */}
        <div
          className={`hidden sm:block absolute z-15 pointer-events-none transition-all duration-300 ease-out transform scale-0 opacity-0 group-hover:scale-100 group-hover:opacity-100 group-hover:rotate-12 ${product.badge ? 'top-11 left-3' : 'top-3 left-3'
            }`}
          aria-hidden="true"
        >
          <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#FFF5CC] border border-[#811B2B]/20 shadow-sm flex items-center justify-center p-1">
            <svg viewBox="0 0 24 24" className="w-full h-full text-[#811B2B]">
              {/* Crochet 5-petal flower with stitched center */}
              <circle cx="12" cy="7" r="3" fill="currentColor" opacity="0.9" />
              <circle cx="16.5" cy="10" r="3" fill="currentColor" opacity="0.9" />
              <circle cx="15" cy="15.5" r="3" fill="currentColor" opacity="0.9" />
              <circle cx="9" cy="15.5" r="3" fill="currentColor" opacity="0.9" />
              <circle cx="7.5" cy="10" r="3" fill="currentColor" opacity="0.9" />
              <circle cx="12" cy="12" r="2.8" fill="#F5D76E" stroke="#811B2B" strokeWidth="1" />
            </svg>
          </div>
        </div>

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
          className="w-full h-full relative overflow-hidden touch-pan-y"
          onTouchStart={handleImageTouchStart}
          onTouchEnd={handleImageTouchEnd}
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
                    src={optimizeShopifyUrl(imgUrl, 450)}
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
          ) : (
            <div className="w-full h-full bg-[#FBF8CF]" />
          )}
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

        {/* Desktop Quick Add Button: Slides smoothly upwards into bottom of image */}
        <div className="hidden sm:block absolute bottom-3 left-3 right-3 z-20 pointer-events-none">
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Quick add ${product.name} to cart`}
            className={`w-full py-2 px-3 rounded-full font-['Fredoka'] font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-1.5 transition-all duration-300 ease-out cursor-pointer pointer-events-auto transform translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 active:scale-95 focus:opacity-100 focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-[#811B2B]/40 ${isJustAdded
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
              <span className="text-[11px] font-['Fredoka'] font-bold tracking-tight">Added</span>
            </>
          ) : (
            <Plus className="w-4 h-4 stroke-[2.4]" />
          )}
        </button>
      </div>

      {/* Bottom Details Container */}
      <div className="p-3 sm:p-4 text-left flex flex-col justify-between flex-1">
        <div>
          {/* Title */}
          <h3 className="text-sm sm:text-base font-bold text-[#2D2424] group-hover:text-[#811B2B] transition-colors line-clamp-1">
            {product.name}
          </h3>

          {/* Subtitle / Type */}
          <p className="text-[11px] sm:text-xs text-[#811B2B]/70 font-normal mt-0.5 line-clamp-1">
            {product.subtitle}
          </p>
        </div>

        {/* Price Row */}
        <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap pt-1">
          <span className="text-sm sm:text-base font-bold text-[#811B2B]">
            ₹{product.price.toLocaleString('en-IN')}
          </span>

          {product.originalPrice && (
            <span className="text-[11px] sm:text-xs text-[#2D2424]/45 line-through">
              ₹{product.originalPrice.toLocaleString('en-IN')}
            </span>
          )}

          {product.discount && (
            <span className="text-[10px] sm:text-xs font-semibold text-[#2E7D32]">
              {product.discount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
