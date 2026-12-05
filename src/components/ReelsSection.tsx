import React, { useRef, useState, useEffect } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import { optimizeShopifyImageUrl } from '../utils/priceResolution';

export interface ReelItem {
  id: string;
  videoUrl: string;
  caption: string;
  ctaLabel: string;
  actionType: 'category' | 'product';
  targetCategory?: string;
  targetProductId?: string;
  fallbackTitle: string;
  fallbackSubtitle: string;
  fallbackPrice?: number;
  fallbackImage: string;
}

interface ReelsSectionProps {
  onProductClick?: (productId: string) => void;
  onCategorySelect?: (category: string) => void;
}

const REELS_DATA: ReelItem[] = [
  {
    id: 'reel-1',
    videoUrl: 'https://cdn.shopify.com/videos/c/o/v/3d26da2130644fa7a08ebdabdcf4938c.mp4',
    caption: 'Handcrafted crochet plushies stitched by our Dadis',
    ctaLabel: 'View',
    actionType: 'category',
    targetCategory: 'Plushies',
    fallbackTitle: 'Plushies',
    fallbackSubtitle: 'Browse collection',
    fallbackImage:
      'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/oW7pgD9v_7PTC8ICJMV_2026-09-29_1.jpg?v=1793949753',
  },
  {
    id: 'reel-2',
    videoUrl: 'https://cdn.shopify.com/videos/c/o/v/614525d651744b639752a37fba9f113b.mp4',
    caption: 'Golden Glow handmade crochet sunflower & rose bouquet',
    ctaLabel: 'Shop',
    actionType: 'product',
    targetProductId: 'gid://shopify/Product/8502147514431',
    fallbackTitle: 'Golden Glow',
    fallbackSubtitle: 'Bouquets',
    fallbackPrice: 1100,
    fallbackImage:
      'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_HlaGdz4d_1791261152985_uvfj3vvo6fyywq7.jpg?v=1793949877',
  },
  {
    id: 'reel-3',
    videoUrl: 'https://cdn.shopify.com/videos/c/o/v/3c272dbc4d10499a83f12c25a9f4fd56.mp4',
    caption: 'Ocean Themed Checkered Bag handcrafted stitch by stitch',
    ctaLabel: 'Shop',
    actionType: 'product',
    targetProductId: 'gid://shopify/Product/8473638436927',
    fallbackTitle: 'Ocean Themed Checkered Bag',
    fallbackSubtitle: 'Bags',
    fallbackPrice: 3200,
    fallbackImage:
      'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/AUjBoWVZ_RU2UOAWGB5_2026-09-29_1_c481044d-043b-48a8-89b2-52e8861159b6.jpg?v=1793949717',
  },
];

export const ReelsSection: React.FC<ReelsSectionProps> = ({
  onProductClick,
  onCategorySelect,
}) => {
  const { getProduct } = useProducts();
  const sectionRef = useRef<HTMLElement>(null);
  const videoRefs = useRef<{ [key: string]: HTMLVideoElement | null }>({});

  const [playingStates, setPlayingStates] = useState<{ [key: string]: boolean }>(() =>
    REELS_DATA.reduce((acc, reel) => ({ ...acc, [reel.id]: true }), {})
  );
  const [unmutedReelId, setUnmutedReelId] = useState<string | null>(null);

  // Only autoplay visible reels in viewport and pause when scrolled away
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            Object.values(videoRefs.current).forEach((video) => {
              if (video && video.paused) {
                video.muted = true;
                const p = video.play();
                if (p) p.catch(() => {});
              }
            });
          } else {
            Object.values(videoRefs.current).forEach((video) => {
              if (video && !video.paused) {
                video.pause();
              }
            });
          }
        });
      },
      { rootMargin: '120px 0px 120px 0px', threshold: 0.05 }
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  const togglePlay = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const video = videoRefs.current[id];
    if (!video) return;

    if (video.paused) {
      const p = video.play();
      if (p) p.catch(() => {});
      setPlayingStates((prev) => ({ ...prev, [id]: true }));
    } else {
      video.pause();
      setPlayingStates((prev) => ({ ...prev, [id]: false }));
    }
  };

  const toggleSound = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const video = videoRefs.current[id];
    if (!video) return;

    if (unmutedReelId === id) {
      video.muted = true;
      setUnmutedReelId(null);
    } else {
      Object.entries(videoRefs.current).forEach(([k, v]) => {
        if (v) v.muted = k !== id;
      });
      video.muted = false;
      setUnmutedReelId(id);
    }
  };

  const handleReelNavigate = (reel: ReelItem) => {
    if (reel.actionType === 'category' && reel.targetCategory) {
      if (onCategorySelect) {
        onCategorySelect(reel.targetCategory);
      } else {
        window.location.hash = `#/shop?category=${encodeURIComponent(reel.targetCategory)}`;
      }
      return;
    }

    if (reel.actionType === 'product' && reel.targetProductId) {
      if (onProductClick) {
        onProductClick(reel.targetProductId);
      } else {
        window.location.hash = `#/product?id=${encodeURIComponent(reel.targetProductId)}`;
      }
    }
  };

  return (
    <section ref={sectionRef} className="relative w-full bg-[#FBF8CF] py-12 md:py-16 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header: "from our community ♡" + @knotsnco._ */}
        <div className="flex items-center justify-between mb-5 sm:mb-8">
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <h2 className="font-['Fredoka'] text-lg sm:text-3xl md:text-4xl font-bold text-[#641623] tracking-tight whitespace-nowrap">
              <span>from </span>
              <span className="font-script text-[1.22em] text-[#811B2B] font-normal lowercase px-1 inline-block -rotate-2">our</span>
              <span> community</span>
            </h2>
            <svg
              className="w-4 h-4 sm:w-6 sm:h-6 md:w-7 md:h-7 text-[#641623] flex-shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </div>

          <a
            href="https://www.instagram.com/knotsnco._/"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 sm:gap-2.5 bg-[#FFE9A7] hover:bg-[#F7BE44] text-[#641623] font-semibold text-[11px] sm:text-sm md:text-base transition-all duration-200 py-1.5 px-2.5 sm:py-2 sm:px-3.5 rounded-full shadow-[0_3px_10px_rgba(100,22,35,0.12)] hover:shadow-[0_6px_18px_rgba(100,22,35,0.2)] border border-[#641623]/15 hover:border-[#641623]/30 flex-shrink-0 active:scale-95"
            aria-label="Join our community on Instagram — @knotsnco._"
          >
            <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-shrink-0">
              <svg
                className="w-full h-full text-[#641623] transition-transform duration-200 group-hover:scale-110"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
              </svg>
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-['Fredoka'] font-bold tracking-tight whitespace-nowrap">
                Join our Gram
              </span>
              <span className="text-[9px] sm:text-[11px] md:text-xs font-medium text-[#641623]/70 whitespace-nowrap mt-0.5">
                @knotsnco._
              </span>
            </div>
            <ArrowUpRight
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#811B2B] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </a>
        </div>

        {/* 3-Reel Showcase: Horizontal snap strip on mobile (card 2 peeking), centered 3-column grid on desktop */}
        <div
          className="flex md:grid md:grid-cols-3 md:max-w-[960px] md:mx-auto items-center gap-3.5 sm:gap-5 md:gap-6 overflow-x-auto md:overflow-visible scroll-smooth pb-3 pt-1 px-1 no-scrollbar snap-x snap-mandatory"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {REELS_DATA.map((reel) => {
            const isPlaying = playingStates[reel.id] ?? true;
            const isUnmuted = unmutedReelId === reel.id;
            const matchedProduct = reel.targetProductId
              ? getProduct(reel.targetProductId)
              : undefined;

            const cardTitle = matchedProduct?.name || reel.fallbackTitle;
            const cardImage = optimizeShopifyImageUrl(
              matchedProduct?.image || reel.fallbackImage,
              160
            );
            const cardPrice =
              reel.actionType === 'product'
                ? matchedProduct?.price ?? reel.fallbackPrice
                : undefined;

            return (
              <div
                key={reel.id}
                onClick={() => handleReelNavigate(reel)}
                role="button"
                tabIndex={0}
                aria-label={`${cardTitle} — ${reel.ctaLabel}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleReelNavigate(reel);
                  }
                }}
                className="flex-shrink-0 w-[250px] sm:w-[270px] md:w-full h-[444px] sm:h-[480px] md:h-[515px] relative rounded-[20px] sm:rounded-[22px] overflow-hidden bg-[#2D2424]/10 border-2 border-[#FAF2E8]/90 shadow-[0_6px_20px_rgba(100,22,35,0.08)] hover:shadow-[0_16px_36px_rgba(100,22,35,0.16)] transition-all duration-300 snap-start group/card cursor-pointer"
              >
                <video
                  ref={(el) => {
                    videoRefs.current[reel.id] = el;
                  }}
                  src={reel.videoUrl}
                  aria-label={reel.caption}
                  preload="auto"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                />

                {/* Top Right Media Controls (Play/Pause + Sound) */}
                <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
                  <button
                    onClick={(e) => togglePlay(reel.id, e)}
                    type="button"
                    aria-label={isPlaying ? 'Pause reel' : 'Play reel'}
                    className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-md text-white hover:bg-black/65 flex items-center justify-center transition-all duration-200 border border-white/25 hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    {isPlaying ? (
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <rect x="6" y="4" width="4" height="16" rx="1" />
                        <rect x="14" y="4" width="4" height="16" rx="1" />
                      </svg>
                    ) : (
                      <svg className="w-3.5 h-3.5 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M5 3l14 9-14 9V3z" />
                      </svg>
                    )}
                  </button>

                  <button
                    onClick={(e) => toggleSound(reel.id, e)}
                    type="button"
                    aria-label={isUnmuted ? 'Mute audio' : 'Unmute audio'}
                    className={`w-8 h-8 rounded-full backdrop-blur-md flex items-center justify-center transition-all duration-200 border border-white/25 hover:scale-105 active:scale-95 cursor-pointer ${
                      isUnmuted
                        ? 'bg-[#F7BE44] text-[#641623]'
                        : 'bg-black/45 text-white hover:bg-black/65'
                    }`}
                  >
                    {isUnmuted ? (
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                      </svg>
                    ) : (
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                        <line x1="23" y1="9" x2="17" y2="15" />
                        <line x1="17" y1="9" x2="23" y2="15" />
                      </svg>
                    )}
                  </button>
                </div>

                {/* Bottom Gradient Legibility Scrim */}
                <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/60 via-black/20 to-transparent pointer-events-none" />

                {/* Shoppable Product / Collection Bar */}
                <div className="absolute inset-x-2.5 bottom-2.5 sm:inset-x-3 sm:bottom-3 z-20">
                  <div className="flex items-center gap-2 sm:gap-2.5 p-2 rounded-xl bg-[#FFE9A7]/95 backdrop-blur-md border border-[#641623]/20 shadow-lg group-hover/card:border-[#641623]/50 transition-colors">
                    <img
                      src={cardImage}
                      alt={cardTitle}
                      loading="eager"
                      decoding="async"
                      className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg object-cover bg-[#FBF8CF] flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-['Fredoka'] text-xs sm:text-[13px] font-semibold text-[#641623] truncate leading-tight">
                        {cardTitle}
                      </p>
                      <p className="text-[11px] sm:text-xs text-[#2D2424]/75 font-medium truncate mt-0.5">
                        {cardPrice !== undefined
                          ? `₹${Math.round(cardPrice).toLocaleString('en-IN')}`
                          : reel.fallbackSubtitle}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full bg-[#641623] text-[#FFFDF8] text-[11px] font-semibold flex-shrink-0 group-hover/card:bg-[#811B2B] transition-colors">
                      <span>{reel.ctaLabel}</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
