import React, { useRef, useState, useEffect } from 'react';
import { ArrowUpRight, Pause, Play, Volume2, VolumeX } from 'lucide-react';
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
    caption: 'Dhoop — handmade crochet sunflower bouquet stitched by our grandmother artisans',
    ctaLabel: 'Shop',
    actionType: 'product',
    targetProductId: 'gid://shopify/Product/8502151446591',
    fallbackTitle: 'Dhoop',
    fallbackSubtitle: 'Bouquets',
    fallbackPrice: 1600,
    fallbackImage:
      'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/6ZtPxjtd_6IH9BOC0ZA_2026-09-29_1.jpg?v=1793949971',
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
  const [activeControlReelId, setActiveControlReelId] = useState<string | null>(null);
  const userPausedRef = useRef<{ [key: string]: boolean }>({});
  const unmutedReelIdRef = useRef<string | null>(null);
  const controlTimerRef = useRef<number | null>(null);

  useEffect(() => {
    unmutedReelIdRef.current = unmutedReelId;
  }, [unmutedReelId]);

  useEffect(() => {
    return () => {
      if (controlTimerRef.current) {
        window.clearTimeout(controlTimerRef.current);
      }
    };
  }, []);

  // Only autoplay visible reels (unless user explicitly paused) and pause when scrolled away
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const nextPlaying: { [key: string]: boolean } = {};
            REELS_DATA.forEach((reel) => {
              const video = videoRefs.current[reel.id];
              const isUserPaused = Boolean(userPausedRef.current[reel.id]);
              if (video && !isUserPaused) {
                video.muted = unmutedReelIdRef.current !== reel.id;
                if (video.paused) {
                  const p = video.play();
                  if (p) p.catch(() => { });
                }
                nextPlaying[reel.id] = true;
              } else {
                nextPlaying[reel.id] = false;
              }
            });
            setPlayingStates((prev) => ({ ...prev, ...nextPlaying }));
          } else {
            REELS_DATA.forEach((reel) => {
              const video = videoRefs.current[reel.id];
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

  const flashControlsOverlay = (id: string) => {
    setActiveControlReelId(id);
    if (controlTimerRef.current) {
      window.clearTimeout(controlTimerRef.current);
    }
    controlTimerRef.current = window.setTimeout(() => {
      setActiveControlReelId((prev) => (prev === id ? null : prev));
    }, 2200);
  };

  const togglePlay = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const video = videoRefs.current[id];
    if (!video) return;

    const currentlyPlaying = playingStates[id] ?? !video.paused;
    if (currentlyPlaying) {
      video.pause();
      userPausedRef.current[id] = true;
      setPlayingStates((prev) => ({ ...prev, [id]: false }));
      setActiveControlReelId(id);
      if (controlTimerRef.current) {
        window.clearTimeout(controlTimerRef.current);
      }
    } else {
      userPausedRef.current[id] = false;
      const p = video.play();
      if (p) p.catch(() => { });
      setPlayingStates((prev) => ({ ...prev, [id]: true }));
      flashControlsOverlay(id);
    }
  };

  const toggleSound = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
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
    if (playingStates[id] ?? true) {
      flashControlsOverlay(id);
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
        {/* Header: "From our Community ♡" (Bouquet Bar Lobster Two styling) + @knotsnco._ */}
        <div className="flex items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-8">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <h2 className="font-script font-bold text-[24px] sm:text-[clamp(1.9rem,1rem+2vw,3rem)] text-[#7C1429] leading-[1.06] tracking-[-0.025em] sm:whitespace-nowrap">
              From our <br className="sm:hidden" />
              <span className="inline-flex items-center gap-1.5 sm:gap-2.5">
                <span>Community</span>
                <svg
                  className="w-4 h-4 sm:w-6 sm:h-6 md:w-7 md:h-7 text-[#7C1429] flex-shrink-0 inline-block"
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
              </span>
            </h2>
          </div>

          <a
            href="https://www.instagram.com/knotsnco._/"
            target="_blank"
            rel="noopener noreferrer"
            className="group relative inline-flex items-center gap-2.5 sm:gap-3 overflow-hidden rounded-full py-2.5 pl-3 pr-3.5 sm:py-3 sm:pl-3.5 sm:pr-4 text-white shadow-[0_4px_16px_rgba(214,41,118,0.4)] hover:shadow-[0_10px_26px_rgba(214,41,118,0.55)] transition-all duration-300 active:scale-95 flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d62976] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF8CF]"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #feda75 0%, #fa7e1e 25%, #d62976 55%, #962fbf 80%, #4f5bd5 100%)',
            }}
            aria-label="Follow @knotsnco._ on Instagram"
          >
            {/* Shimmer sweep */}
            <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
              <span className="absolute top-0 left-0 h-full w-1/3 bg-white/30 blur-[2px] animate-igShimmer" />
            </span>

            {/* Instagram glyph */}
            <div className="relative w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center flex-shrink-0">
              <svg
                className="w-full h-full text-white drop-shadow-sm transition-transform duration-300 group-hover:scale-110"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16Zm0 1.62c-3.15 0-3.5.01-4.74.07-1.08.05-1.67.23-2.06.38-.52.2-.89.44-1.28.83-.39.39-.63.76-.83 1.28-.15.39-.33.98-.38 2.06-.06 1.24-.07 1.59-.07 4.74s.01 3.5.07 4.74c.05 1.08.23 1.67.38 2.06.2.52.44.89.83 1.28.39.39.76.63 1.28.83.39.15.98.33 2.06.38 1.24.06 1.59.07 4.74.07s3.5-.01 4.74-.07c1.08-.05 1.67-.23 2.06-.38.52-.2.89-.44 1.28-.83.39-.39.63-.76.83-1.28.15-.39.33-.98.38-2.06.06-1.24.07-1.59.07-4.74s-.01-3.5-.07-4.74c-.05-1.08-.23-1.67-.38-2.06a3.44 3.44 0 0 0-.83-1.28 3.44 3.44 0 0 0-1.28-.83c-.39-.15-.98-.33-2.06-.38-1.24-.06-1.59-.07-4.74-.07Zm0 2.76a5.46 5.46 0 1 1 0 10.92 5.46 5.46 0 0 1 0-10.92Zm0 1.62a3.84 3.84 0 1 0 0 7.68 3.84 3.84 0 0 0 0-7.68Zm5.64-2.9a1.28 1.28 0 1 1 0 2.56 1.28 1.28 0 0 1 0-2.56Z" />
              </svg>
            </div>

            <div className="relative flex flex-col leading-none">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-white animate-livePulse flex-shrink-0" />
                <span className="font-ui font-semibold tracking-[0.05em] text-xs sm:text-sm uppercase whitespace-nowrap">
                  Follow us
                </span>
              </span>
              <span className="text-[10px] sm:text-xs md:text-sm font-medium text-white/85 whitespace-nowrap mt-0.5">
                @knotsnco._
              </span>
            </div>

            <ArrowUpRight
              className="relative w-4 h-4 sm:w-5 sm:h-5 text-white transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 flex-shrink-0"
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

            const showCenterControls = !isPlaying || activeControlReelId === reel.id;

            return (
              <div
                key={reel.id}
                data-testid={`reel-card-${reel.id}`}
                className="flex-shrink-0 w-[250px] sm:w-[270px] md:w-full h-[444px] sm:h-[480px] md:h-[515px] relative rounded-[20px] sm:rounded-[22px] overflow-hidden bg-[#2D2424]/10 border-2 border-[#FAF2E8]/90 shadow-[0_6px_20px_rgba(100,22,35,0.08)] hover:shadow-[0_16px_36px_rgba(100,22,35,0.16)] transition-all duration-300 snap-start group/card"
              >
                {/* Tapping anywhere on the reel video surface toggles Play/Pause and reveals Play/Pause + Mute options */}
                <div
                  data-testid={`reel-tap-surface-${reel.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={(e) => togglePlay(reel.id, e)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      togglePlay(reel.id);
                    }
                  }}
                  aria-label={`${isPlaying ? 'Pause' : 'Play'} reel: ${cardTitle}`}
                  className="w-full h-full relative cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623]"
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

                  {/* Center Play/Pause + Mute Controls Overlay (appears cleanly on tap or while paused) */}
                  {showCenterControls && (
                    <div
                      data-testid={`reel-tap-overlay-${reel.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none"
                    >
                      <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/25 shadow-xl text-white">
                        <button
                          type="button"
                          data-testid={`reel-overlay-play-${reel.id}`}
                          onClick={(e) => togglePlay(reel.id, e)}
                          aria-label={isPlaying ? 'Pause reel' : 'Play reel'}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          {isPlaying ? (
                            <>
                              <Pause className="w-3.5 h-3.5 fill-current" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Play</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid={`reel-overlay-mute-${reel.id}`}
                          onClick={(e) => toggleSound(reel.id, e)}
                          aria-label={isUnmuted ? 'Mute audio' : 'Unmute audio'}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${isUnmuted
                            ? 'bg-[#F7BE44] text-[#641623]'
                            : 'bg-white/15 hover:bg-white/25 text-white'
                            }`}
                        >
                          {isUnmuted ? (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>Mute</span>
                            </>
                          ) : (
                            <>
                              <VolumeX className="w-3.5 h-3.5" />
                              <span>Unmute</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Top Right Media Controls (Always-accessible Play/Pause + Mute) */}
                <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
                  <button
                    onClick={(e) => togglePlay(reel.id, e)}
                    type="button"
                    data-testid={`reel-top-play-${reel.id}`}
                    aria-label={isPlaying ? 'Pause reel' : 'Play reel'}
                    className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-md text-white hover:bg-black/65 flex items-center justify-center transition-all duration-200 border border-white/25 hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    )}
                  </button>

                  <button
                    onClick={(e) => toggleSound(reel.id, e)}
                    type="button"
                    data-testid={`reel-top-mute-${reel.id}`}
                    aria-label={isUnmuted ? 'Mute audio' : 'Unmute audio'}
                    className={`w-8 h-8 rounded-full backdrop-blur-md flex items-center justify-center transition-all duration-200 border border-white/25 hover:scale-105 active:scale-95 cursor-pointer ${isUnmuted
                      ? 'bg-[#F7BE44] text-[#641623]'
                      : 'bg-black/45 text-white hover:bg-black/65'
                      }`}
                  >
                    {isUnmuted ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Bottom Gradient Legibility Scrim */}
                <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/60 via-black/20 to-transparent pointer-events-none" />

                {/* Shoppable Product / Collection Bar (redirects ONLY on clicking Shop/View CTA button) */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute inset-x-2.5 bottom-2.5 sm:inset-x-3 sm:bottom-3 z-20"
                >
                  <div className="flex items-center gap-2 sm:gap-2.5 p-2 rounded-xl bg-[#FFE9A7]/95 backdrop-blur-md border border-[#641623]/20 shadow-lg transition-colors">
                    <img
                      src={cardImage}
                      alt={cardTitle}
                      loading="eager"
                      decoding="async"
                      className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg object-cover bg-[#FBF8CF] flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-handwritten text-[19px] sm:text-[21px] font-semibold text-[#641623] truncate leading-tight">
                        {cardTitle}
                      </p>
                      <p className="text-[11px] sm:text-xs text-[#2D2424]/75 font-medium truncate mt-0.5">
                        {cardPrice !== undefined
                          ? `₹${Math.round(cardPrice).toLocaleString('en-IN')}`
                          : reel.fallbackSubtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid={`reel-shop-btn-${reel.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleReelNavigate(reel);
                      }}
                      className="inline-flex items-center gap-0.5 px-3 py-1.5 rounded-full bg-[#641623] hover:bg-[#811B2B] text-[#FFFDF8] font-ui text-[11px] sm:text-xs font-semibold uppercase tracking-[0.05em] flex-shrink-0 shadow-xs active:scale-95 transition-all cursor-pointer"
                    >
                      <span>{reel.ctaLabel}</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </button>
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
