import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Heart, X } from 'lucide-react';

interface CustomerReviewItem {
  id: string;
  webpSrc: string;
  jpgSrc: string;
  alt: string;
  caption: string;
  productLabel: string;
}

const CUSTOMER_REVIEWS: CustomerReviewItem[] = [
  {
    id: 'review-01',
    webpSrc: '/reviews/review-01.webp',
    jpgSrc: '/reviews/review-01.jpg',
    alt: 'Happy customer wearing pink crochet flower hairclip and holding a handmade bouquet',
    caption: '“Sure! And she loved ittt” — customer styling our pink crochet flower hairclip & bouquet.',
    productLabel: 'Flower Hairclip & Bouquet',
  },
  {
    id: 'review-02',
    webpSrc: '/reviews/review-02.webp',
    jpgSrc: '/reviews/review-02.jpg',
    alt: 'Customer DM praising crochet sunflower and white tulip bouquet craftsmanship',
    caption: '“The crochet flowers are absolutely stunning!! The finishing of the product is amazing.”',
    productLabel: 'Sunflower & Tulip Bouquet',
  },
  {
    id: 'review-03',
    webpSrc: '/reviews/review-03.webp',
    jpgSrc: '/reviews/review-03.jpg',
    alt: 'Instagram DM review for custom Hot Wheels and blue crochet lily gift bouquet',
    caption: '“He loved it! Thank you so much, you did an amazing job” — custom Hot Wheels bouquet.',
    productLabel: 'Custom Lily Gift Bouquet',
  },
  {
    id: 'review-04',
    webpSrc: '/reviews/review-04.webp',
    jpgSrc: '/reviews/review-04.jpg',
    alt: 'Customer holding crocheted double sunflower pot with five-star review message',
    caption: '“I absolutely love it! The finishing is perfect, and the craftsmanship is amazing.”',
    productLabel: 'Twin Sunflower Crochet Pot',
  },
  {
    id: 'review-05',
    webpSrc: '/reviews/review-05.webp',
    jpgSrc: '/reviews/review-05.jpg',
    alt: 'Customer thank-you message with handmade pink crocheted lotus stem bouquet',
    caption: '“The lotus flower holds great significance and it’s stunningly beautiful.”',
    productLabel: 'Handcrafted Pink Lotus',
  },
  {
    id: 'review-06',
    webpSrc: '/reviews/review-06.webp',
    jpgSrc: '/reviews/review-06.jpg',
    alt: 'Cute crocheted smiley cupcake pot with red heart topper and customer appreciation DM',
    caption: '“Thank you so much. It’s so good. I just loved it.”',
    productLabel: 'Heart Cupcake Crochet Pot',
  },
];

// Duplicate set enables seamless bidirectional wrap-around and continuous smooth gliding
const LOOPED_REVIEWS = [
  ...CUSTOMER_REVIEWS.map((item) => ({ item, isClone: false })),
  ...CUSTOMER_REVIEWS.map((item) => ({ item, isClone: true })),
];

const AUTO_GLIDE_PX_PER_MS = 0.028; // Gentle, readable studio drift (~28px/sec)
const INTERACTION_PAUSE_MS = 2200;

export const LoveClubReviewsSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedReviewIdx, setSelectedReviewIdx] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const virtualXRef = useRef(0);
  const pauseUntilRef = useRef(0);
  const isHoveredRef = useRef(false);
  const isInViewRef = useRef(false);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScroll: 0,
    moved: false,
  });
  const glideAnimRef = useRef<number | null>(null);

  const getStepMetrics = useCallback(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track) {
      return { stepPx: 0, halfWidth: 0 };
    }
    const firstCard = track.children[0] as HTMLElement | undefined;
    const secondCard = track.children[1] as HTMLElement | undefined;
    const stepPx =
      firstCard && secondCard
        ? secondCard.offsetLeft - firstCard.offsetLeft
        : firstCard
          ? firstCard.offsetWidth + 20
          : 0;
    const cloneStartCard = track.children[CUSTOMER_REVIEWS.length] as HTMLElement | undefined;
    const halfWidth = cloneStartCard ? cloneStartCard.offsetLeft : 0;
    return { stepPx, halfWidth };
  }, []);

  const syncActiveCounter = useCallback(() => {
    const scroller = scrollerRef.current;
    const { stepPx, halfWidth } = getStepMetrics();
    if (!scroller || stepPx <= 0 || halfWidth <= 0) return;
    const wrappedX = ((scroller.scrollLeft % halfWidth) + halfWidth) % halfWidth;
    const idx = Math.round(wrappedX / stepPx) % CUSTOMER_REVIEWS.length;
    setActiveIndex(idx);
  }, [getStepMetrics]);

  // Only auto-glide while visible in viewport so cards start cleanly at 01 / 06 on first arrival
  useEffect(() => {
    const sec = sectionRef.current;
    if (!sec || typeof IntersectionObserver === 'undefined') {
      isInViewRef.current = true;
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isInViewRef.current = entry.isIntersecting;
          if (entry.isIntersecting) {
            pauseUntilRef.current = performance.now() + 550;
          }
        });
      },
      { threshold: 0.12 }
    );
    observer.observe(sec);
    return () => observer.disconnect();
  }, []);

  // Continuous sub-pixel requestAnimationFrame smooth scroll
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(48, now - lastTs);
      lastTs = now;

      const scroller = scrollerRef.current;
      const shouldPause =
        !isInViewRef.current ||
        isPaused ||
        isHoveredRef.current ||
        dragStateRef.current.active ||
        selectedReviewIdx !== null ||
        glideAnimRef.current !== null ||
        now < pauseUntilRef.current;

      if (scroller && !shouldPause) {
        const { halfWidth } = getStepMetrics();
        if (halfWidth > 0) {
          // Keep virtual cursor aligned if user scrolled natively via wheel/trackpad
          if (Math.abs(scroller.scrollLeft - virtualXRef.current) > 3) {
            virtualXRef.current = scroller.scrollLeft;
          }
          virtualXRef.current += AUTO_GLIDE_PX_PER_MS * dt;
          if (virtualXRef.current >= halfWidth) {
            virtualXRef.current -= halfWidth;
          }
          scroller.scrollLeft = virtualXRef.current;
          syncActiveCounter();
        }
      } else if (scroller && !glideAnimRef.current) {
        virtualXRef.current = scroller.scrollLeft;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [getStepMetrics, isPaused, selectedReviewIdx, syncActiveCounter]);

  // Smooth cubic-eased card step navigation (arrows)
  const scrollByCards = (direction: -1 | 1) => {
    const scroller = scrollerRef.current;
    const { stepPx, halfWidth } = getStepMetrics();
    if (!scroller || stepPx <= 0 || halfWidth <= 0) return;

    if (glideAnimRef.current !== null) {
      window.cancelAnimationFrame(glideAnimRef.current);
      glideAnimRef.current = null;
    }

    pauseUntilRef.current = performance.now() + INTERACTION_PAUSE_MS;

    let startX = scroller.scrollLeft;
    if (direction < 0 && startX < stepPx * 0.5) {
      startX += halfWidth;
      scroller.scrollLeft = startX;
    } else if (direction > 0 && startX >= halfWidth) {
      startX -= halfWidth;
      scroller.scrollLeft = startX;
    }

    const currentCardPos = Math.round(startX / stepPx) * stepPx;
    const targetX = currentCardPos + direction * stepPx;
    const duration = 520;
    const startTs = performance.now();

    const animateStep = (now: number) => {
      const elapsed = Math.min(1, (now - startTs) / duration);
      // Smooth easeOutCubic
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const nextX = startX + (targetX - startX) * eased;
      const wrapped = ((nextX % halfWidth) + halfWidth) % halfWidth;
      scroller.scrollLeft = wrapped;
      virtualXRef.current = wrapped;
      syncActiveCounter();

      if (elapsed < 1) {
        glideAnimRef.current = window.requestAnimationFrame(animateStep);
      } else {
        glideAnimRef.current = null;
      }
    };

    glideAnimRef.current = window.requestAnimationFrame(animateStep);
  };

  // Pointer drag scrolling on desktop (keeps touch native)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;

    if (glideAnimRef.current !== null) {
      window.cancelAnimationFrame(glideAnimRef.current);
      glideAnimRef.current = null;
    }

    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScroll: scroller.scrollLeft,
      moved: false,
    };
    pauseUntilRef.current = performance.now() + INTERACTION_PAUSE_MS;

    const onMove = (ev: PointerEvent) => {
      if (!dragStateRef.current.active || !scroller) return;
      const dx = ev.clientX - dragStateRef.current.startX;
      if (Math.abs(dx) > 6) dragStateRef.current.moved = true;
      const { halfWidth } = getStepMetrics();
      if (halfWidth <= 0) return;
      let next = dragStateRef.current.startScroll - dx;
      next = ((next % halfWidth) + halfWidth) % halfWidth;
      scroller.scrollLeft = next;
      virtualXRef.current = next;
      syncActiveCounter();
    };

    const onUp = () => {
      dragStateRef.current.active = false;
      pauseUntilRef.current = performance.now() + INTERACTION_PAUSE_MS;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Handle native touch / trackpad wrap-around smoothly
  const handleNativeScroll = () => {
    const scroller = scrollerRef.current;
    const { halfWidth } = getStepMetrics();
    if (!scroller || halfWidth <= 0) return;

    if (!glideAnimRef.current && !dragStateRef.current.active) {
      if (scroller.scrollLeft >= halfWidth) {
        scroller.scrollLeft -= halfWidth;
      }
      virtualXRef.current = scroller.scrollLeft;
    }
    syncActiveCounter();
  };

  // Lightbox keyboard handling
  useEffect(() => {
    if (selectedReviewIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedReviewIdx(null);
      else if (e.key === 'ArrowRight') {
        setSelectedReviewIdx((prev) =>
          prev === null ? null : (prev + 1) % CUSTOMER_REVIEWS.length
        );
      } else if (e.key === 'ArrowLeft') {
        setSelectedReviewIdx((prev) =>
          prev === null
            ? null
            : (prev - 1 + CUSTOMER_REVIEWS.length) % CUSTOMER_REVIEWS.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedReviewIdx]);

  const formattedCounter = `${String(activeIndex + 1).padStart(2, '0')} / ${String(
    CUSTOMER_REVIEWS.length
  ).padStart(2, '0')}`;

  return (
    <section
      ref={sectionRef}
      id="section-love-club"
      aria-labelledby="love-club-heading"
      className="relative w-full overflow-hidden bg-[#FBF8CF] text-[#641623] select-none"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(110, 18, 43, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(110, 18, 43, 0.08) 1px, transparent 1px)',
        backgroundSize: '42px 42px',
      }}
    >
      {/* 1. Knotsnco Checkered Trim Divider Ribbon (Separates FAQ & Love Club cleanly) */}
      <div
        aria-hidden="true"
        className="w-full h-3.5 sm:h-4 border-y border-[#6E122B]/30"
        style={{
          backgroundColor: '#FFFDF4',
          backgroundImage: `
            linear-gradient(45deg, #6E122B 25%, transparent 25%),
            linear-gradient(-45deg, #6E122B 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, #6E122B 75%),
            linear-gradient(-45deg, transparent 75%, #6E122B 75%)
          `,
          backgroundSize: '14px 14px',
          backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
        }}
      />

      {/* Warm soft radial highlight + seamless fade into #FBF8CF above Stay-in-the-Loop wave */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,253,240,0.42)_0%,transparent_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#FBF8CF] to-transparent"
      />

      {/* Decorative Knotsnco Hand-Inked Margin Doodles */}
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        className="hidden sm:block pointer-events-none absolute top-11 left-[5%] lg:left-[8%] w-10 h-10 text-[#6E122B] opacity-90 -rotate-12 z-10"
        fill="none"
      >
        <path
          d="M32 24c-5-12-19-8-14 3-12-3-13 12-1 12-5 10 9 15 15 4 5 11 19 6 13-4 12 0 11-15-1-12 5-11-9-15-12-3Z"
          fill="#FAD7DE"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="34" r="5.5" fill="#FBE79C" stroke="currentColor" strokeWidth="2.2" />
      </svg>

      <img
        aria-hidden="true"
        src="/stories/sticker-yarn-ball.webp"
        alt=""
        loading="lazy"
        decoding="async"
        className="hidden md:block pointer-events-none absolute top-16 left-[14%] lg:left-[16%] w-11 h-11 object-contain opacity-90 rotate-6 drop-shadow-xs z-10"
      />

      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        className="hidden lg:block pointer-events-none absolute bottom-10 left-3 xl:left-8 w-12 h-12 text-[#6E122B] opacity-85 -rotate-12 z-0"
        fill="none"
      >
        <path
          d="M32 52S12 39 12 24a11 11 0 0 1 20-6 11 11 0 0 1 20 6c0 15-20 28-20 28Z"
          fill="#F9C5D2"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        className="hidden lg:block pointer-events-none absolute bottom-9 right-3 xl:right-8 w-12 h-12 text-[#6E122B] opacity-85 rotate-12 z-0"
        fill="none"
      >
        <path
          d="M32 10 38 25 54 27 42 38 45 54 32 46 19 54 22 38 10 27 26 25Z"
          fill="#BBD97B"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-10 pt-9 sm:pt-12 pb-10 sm:pb-14">
        {/* Top Row: Centered Handwritten Heading + Right Pagination Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 mb-7 sm:mb-9">
          {/* Desktop Balance Spacer */}
          <div aria-hidden="true" className="hidden sm:block sm:w-[172px]" />

          {/* Center Title */}
          <div className="flex flex-col items-center text-center">
            <h2
              id="love-club-heading"
              className="font-handwritten font-bold text-[clamp(2.05rem,3.6vw,3.15rem)] text-[#6E122B] leading-[1.05] tracking-[-0.01em] flex items-center justify-center gap-2"
            >
              <span>
                The <span className="text-[#811B2B] italic">knotsnco</span> love club
              </span>
              <Heart
                aria-hidden="true"
                className="w-5 h-5 sm:w-6 sm:h-6 text-[#811B2B] fill-[#FAD7DE] inline-block translate-y-0.5"
                strokeWidth={2.2}
              />
            </h2>
          </div>

          {/* Right Counter + Circular Prev / Next Buttons */}
          <div className="flex items-center justify-center sm:justify-end gap-2.5 sm:w-[172px]">
            <span
              aria-live="polite"
              className="font-ui text-xs sm:text-[13px] font-semibold tracking-[0.06em] text-[#6E122B]/80 tabular-nums mr-1"
            >
              {formattedCounter}
            </span>

            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              aria-label="Previous customer review"
              className="w-9 h-9 rounded-full border-[1.8px] border-[#6E122B] bg-[#FFFDF8] text-[#6E122B] hover:bg-[#6E122B] hover:text-[#FBF8CF] shadow-[0_2px_0_0_#6E122B] active:translate-y-[1px] active:shadow-none transition-all duration-150 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E122B]"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2.2} />
            </button>

            <button
              type="button"
              onClick={() => scrollByCards(1)}
              aria-label="Next customer review"
              className="w-9 h-9 rounded-full border-[1.8px] border-[#6E122B] bg-[#FFFDF8] text-[#6E122B] hover:bg-[#6E122B] hover:text-[#FBF8CF] shadow-[0_2px_0_0_#6E122B] active:translate-y-[1px] active:shadow-none transition-all duration-150 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E122B]"
            >
              <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Smooth Horizontal Carousel Viewport */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Knotsnco customer reviews"
          onMouseEnter={() => {
            isHoveredRef.current = true;
            setIsPaused(true);
          }}
          onMouseLeave={() => {
            isHoveredRef.current = false;
            pauseUntilRef.current = performance.now() + 500;
            setIsPaused(false);
          }}
          onFocus={() => setIsPaused(true)}
          onBlur={() => setIsPaused(false)}
          className="relative w-full"
        >
          <div
            ref={scrollerRef}
            data-testid="love-club-scroller"
            onPointerDown={handlePointerDown}
            onTouchStart={() => {
              pauseUntilRef.current = performance.now() + INTERACTION_PAUSE_MS;
            }}
            onTouchEnd={() => {
              pauseUntilRef.current = performance.now() + INTERACTION_PAUSE_MS;
            }}
            onWheel={() => {
              pauseUntilRef.current = performance.now() + INTERACTION_PAUSE_MS;
            }}
            onScroll={handleNativeScroll}
            tabIndex={0}
            className="w-full overflow-x-auto no-scrollbar cursor-grab active:cursor-grabbing py-3 px-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6E122B]/40 rounded-2xl"
          >
            <div ref={trackRef} className="flex w-full items-stretch gap-3.5 sm:gap-5">
              {LOOPED_REVIEWS.map(({ item, isClone }, index) => {
                const realIdx = index % CUSTOMER_REVIEWS.length;
                return (
                  <button
                    key={`${item.id}-${index}`}
                    type="button"
                    aria-hidden={isClone || undefined}
                    tabIndex={isClone ? -1 : 0}
                    aria-label={isClone ? undefined : `View review for ${item.productLabel}`}
                    onClick={() => {
                      if (dragStateRef.current.moved) return;
                      setSelectedReviewIdx(realIdx);
                    }}
                    className="group relative flex-shrink-0 w-[72vw] sm:w-[calc((100%-20px)/2)] md:w-[calc((100%-40px)/3)] lg:w-[calc((100%-60px)/4)] bg-[#FFFDF8] p-2 sm:p-2.5 rounded-[18px] border-2 border-[#6E122B] shadow-[0_5px_14px_rgba(110,18,43,0.08)] lg:hover:-translate-y-1.5 lg:hover:shadow-[0_10px_22px_rgba(110,18,43,0.14)] transition-all duration-300 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E122B]"
                  >
                    <div className="relative w-full aspect-[640/1100] rounded-[11px] overflow-hidden bg-[#F4F0E6]">
                      <picture className="block w-full h-full">
                        <source srcSet={item.webpSrc} type="image/webp" />
                        <img
                          src={item.jpgSrc}
                          alt={isClone ? '' : item.alt}
                          width={640}
                          height={1100}
                          draggable={false}
                          loading="eager"
                          decoding="async"
                          className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.02] select-none"
                        />
                      </picture>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Preview Modal for Full-Screen Reading */}
      {selectedReviewIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Customer review preview"
          onClick={() => setSelectedReviewIdx(null)}
          className="fixed inset-0 z-50 bg-[#2D0A12]/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[390px] bg-[#FFFDF8] p-3 rounded-[22px] border-2 border-[#6E122B] shadow-[0_18px_45px_rgba(45,10,18,0.45)]"
          >
            <button
              type="button"
              onClick={() => setSelectedReviewIdx(null)}
              aria-label="Close review preview"
              className="absolute -top-3.5 -right-3.5 w-9 h-9 rounded-full bg-[#6E122B] text-[#FBF8CF] border-2 border-[#FFFDF8] shadow-md flex items-center justify-center hover:bg-[#811B2B] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2.5} />
            </button>

            <div className="w-full aspect-[640/1100] max-h-[74dvh] rounded-[14px] overflow-hidden bg-[#1D1517]">
              <picture className="block w-full h-full">
                <source srcSet={CUSTOMER_REVIEWS[selectedReviewIdx].webpSrc} type="image/webp" />
                <img
                  src={CUSTOMER_REVIEWS[selectedReviewIdx].jpgSrc}
                  alt={CUSTOMER_REVIEWS[selectedReviewIdx].alt}
                  className="w-full h-full object-contain select-none"
                />
              </picture>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FCE2EB] border border-[#6E122B]/25 text-[#6E122B] font-ui text-[11px] font-semibold">
                <Heart className="w-3 h-3 fill-[#811B2B] text-[#811B2B]" />
                {CUSTOMER_REVIEWS[selectedReviewIdx].productLabel}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous review in modal"
                  onClick={() =>
                    setSelectedReviewIdx(
                      (selectedReviewIdx - 1 + CUSTOMER_REVIEWS.length) %
                        CUSTOMER_REVIEWS.length
                    )
                  }
                  className="w-8 h-8 rounded-full border border-[#6E122B]/40 bg-white text-[#6E122B] hover:bg-[#6E122B] hover:text-[#FBF8CF] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Next review in modal"
                  onClick={() =>
                    setSelectedReviewIdx((selectedReviewIdx + 1) % CUSTOMER_REVIEWS.length)
                  }
                  className="w-8 h-8 rounded-full border border-[#6E122B]/40 bg-white text-[#6E122B] hover:bg-[#6E122B] hover:text-[#FBF8CF] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
