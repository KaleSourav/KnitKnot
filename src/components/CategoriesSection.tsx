import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Cat,
  ChevronLeft,
  ChevronRight,
  Flower,
  Flower2,
  Home,
  KeyRound,
  Ribbon,
  ShoppingBag,
  Sprout,
} from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import {
  computeCategoryCounts,
  normalizeCategory,
  SHOPIFY_COLLECTION_COUNTS,
} from '../data/categories';

interface CategoryItem {
  id: string;
  buttonLabel: string;
  count: number;
  image: string;
  hoverImage: string;
  icon: React.ReactNode;
}

const CATEGORIES: CategoryItem[] = [
  {
    id: 'flowers',
    buttonLabel: 'FLOWERS',
    count: 101,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/MpOpmvn8_XGXV1GYLDL_2026-09-29_2_a6ae283a-88f0-4d20-ac43-b7f760f7434f.jpg?v=1793949799',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LblZM5aH_T40Q1WBCHV_2026-09-29_2_99db06c7-ad5e-48c2-90f6-3003bc3725f2.jpg?v=1793949812',
    icon: <Flower2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:rotate-12" strokeWidth={2.2} />,
  },
  {
    id: 'bouquets',
    buttonLabel: 'BOUQUETS',
    count: 45,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DkNdEIUO_1791261171133_ppm15wu6ir03zlw.jpg?v=1793949877',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DkNdEIUO_1791261171212_f0o9dx165knbcyv.jpg?v=1793949877',
    icon: <Flower className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:scale-110" strokeWidth={2.2} />,
  },
  {
    id: 'plushies',
    buttonLabel: 'PLUSHIES',
    count: 15,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_jNuEnN6i_1791261160491_7m8icj05q4ucs7u.jpg?v=1793949882',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_jNuEnN6i_1791261160774_xuc01si95x02g5m.jpg?v=1793949883',
    icon: <Cat className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:scale-110" strokeWidth={2.2} />,
  },
  {
    id: 'bags',
    buttonLabel: 'BAGS',
    count: 21,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/e3wpWmZB_3TNMZBM166_2026-09-29_1_c05a608f-9693-4e83-958b-f353a48288d3.jpg?v=1793949720',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/e3wpWmZB_9PC0EUHCYP_2026-09-29_2_d7d43cb9-5d03-4835-bcfd-439dd06240b2.jpg?v=1793949720',
    icon: <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:-rotate-6" strokeWidth={2.2} />,
  },
  {
    id: 'keychains',
    buttonLabel: 'KEYCHAINS',
    count: 40,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TpmXihBW_1791261167432_2ekupxrps6ykckj.jpg?v=1793949860',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TpmXihBW_1791261167458_j3kgqq6g5bvdqnu.jpg?v=1793949859',
    icon: <KeyRound className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:rotate-12" strokeWidth={2.2} />,
  },
  {
    id: 'flower-pots',
    buttonLabel: 'FLOWER POTS',
    count: 9,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_TOCR5HPCZ8_2026-09-29_1_50c65584-7dad-4a47-988f-5fe7349b76dd.jpg?v=1793949840',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_MbTBGwFQ_1791261137655_r3ws72hdfmsw1va_48243969-bf74-431e-9e1d-0f3e7e92041b.jpg?v=1793949844',
    icon: <Sprout className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5" strokeWidth={2.2} />,
  },
  {
    id: 'home-decor',
    buttonLabel: 'HOME DECOR',
    count: 33,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/GzWHNryG_Q71ZCDQ83J_2026-09-29_1.jpg?v=1793949884',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_I4rX4lsE_1791261147784_g4z4qifwy2x2ffo.jpg?v=1793949884',
    icon: <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:scale-110" strokeWidth={2.2} />,
  },
  {
    id: 'accessories',
    buttonLabel: 'ACCESSORIES',
    count: 28,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_UHTT3669DS_2026-09-29_1_6fbf59d8-b422-46c9-831f-50b9737956e7.jpg?v=1793949750',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_8LZ4YJUZLG_2026-09-29_2_2474a603-a2a9-4d75-ae0e-974f8c2d4b33.jpg?v=1793949749',
    icon: <Ribbon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:rotate-12" strokeWidth={2.2} />,
  },
];

interface CategoriesSectionProps {
  onCategorySelect?: (categoryId: string) => void;
  onShopAllClick?: () => void;
}

// Scalloped Cloud Boundary Paths (1440w)
const TOP_CLOUD_FILL =
  'M 0 60 L 0 35 C 32.5 7.0, 97.5 7.0, 130.0 35.0 C 157.5 12.0, 212.5 12.0, 240.0 35.0 C 277.5 7.0, 352.5 7.0, 390.0 35.0 C 420.0 12.0, 480.0 12.0, 510.0 35.0 C 545.0 7.0, 615.0 7.0, 650.0 35.0 C 682.5 12.0, 747.5 12.0, 780.0 35.0 C 810.0 7.0, 870.0 7.0, 900.0 35.0 C 937.5 12.0, 1012.5 12.0, 1050.0 35.0 C 1077.5 7.0, 1132.5 7.0, 1160.0 35.0 C 1195.0 12.0, 1265.0 12.0, 1300.0 35.0 C 1335.0 7.0, 1405.0 7.0, 1440.0 35.0 L 1440 60 Z';
const TOP_CLOUD_STROKE =
  'M 0 35 C 32.5 7.0, 97.5 7.0, 130.0 35.0 C 157.5 12.0, 212.5 12.0, 240.0 35.0 C 277.5 7.0, 352.5 7.0, 390.0 35.0 C 420.0 12.0, 480.0 12.0, 510.0 35.0 C 545.0 7.0, 615.0 7.0, 650.0 35.0 C 682.5 12.0, 747.5 12.0, 780.0 35.0 C 810.0 7.0, 870.0 7.0, 900.0 35.0 C 937.5 12.0, 1012.5 12.0, 1050.0 35.0 C 1077.5 7.0, 1132.5 7.0, 1160.0 35.0 C 1195.0 12.0, 1265.0 12.0, 1300.0 35.0 C 1335.0 7.0, 1405.0 7.0, 1440.0 35.0';

const BOT_CLOUD_FILL =
  'M 0 0 L 0 25 C 32.5 53.0, 97.5 53.0, 130.0 25.0 C 157.5 48.0, 212.5 48.0, 240.0 25.0 C 277.5 53.0, 352.5 53.0, 390.0 25.0 C 420.0 48.0, 480.0 48.0, 510.0 25.0 C 545.0 53.0, 615.0 53.0, 650.0 25.0 C 682.5 48.0, 747.5 48.0, 780.0 25.0 C 810.0 53.0, 870.0 53.0, 900.0 25.0 C 937.5 48.0, 1012.5 48.0, 1050.0 25.0 C 1077.5 53.0, 1132.5 53.0, 1160.0 25.0 C 1195.0 48.0, 1265.0 48.0, 1300.0 25.0 C 1335.0 53.0, 1405.0 53.0, 1440.0 25.0 L 1440 0 Z';
const BOT_CLOUD_STROKE =
  'M 0 25 C 32.5 53.0, 97.5 53.0, 130.0 25.0 C 157.5 48.0, 212.5 48.0, 240.0 25.0 C 277.5 53.0, 352.5 53.0, 390.0 25.0 C 420.0 48.0, 480.0 48.0, 510.0 25.0 C 545.0 53.0, 615.0 53.0, 650.0 25.0 C 682.5 48.0, 747.5 48.0, 780.0 25.0 C 810.0 53.0, 870.0 53.0, 900.0 25.0 C 937.5 48.0, 1012.5 48.0, 1050.0 25.0 C 1077.5 53.0, 1132.5 53.0, 1160.0 25.0 C 1195.0 48.0, 1265.0 48.0, 1300.0 25.0 C 1335.0 53.0, 1405.0 53.0, 1440.0 25.0';

const optimizeShopifyUrl = (url: string, width = 450) => {
  if (!url) return url;
  if (url.includes('cdn.shopify.com') && !url.includes('&width=')) {
    return `${url}&width=${width}&format=webp`;
  }
  return url;
};

export const CategoriesSection: React.FC<CategoriesSectionProps> = ({
  onCategorySelect,
  onShopAllClick,
}) => {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const { products, collectionsMeta } = useProducts();

  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pendingTargetRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const scrollFallbackTimerRef = useRef<number | null>(null);
  const settledSlideRef = useRef(0);

  // Dynamically compute real-time counts matching Shopify Collections
  const dynamicCategories = useMemo(() => {
    const counts = computeCategoryCounts(products, collectionsMeta);

    return CATEGORIES.map((cat) => {
      const colKey = normalizeCategory(cat.id);
      const liveCount = counts[colKey] ?? SHOPIFY_COLLECTION_COUNTS[colKey] ?? cat.count;
      return {
        ...cat,
        count: liveCount,
      };
    });
  }, [products, collectionsMeta]);

  const computeLeftmostSlide = useCallback(() => {
    const track = trackRef.current;
    if (!track || slideRefs.current.length === 0) return 0;

    let bestIndex = 0;
    let bestDist = Infinity;
    const trackLeft = track.getBoundingClientRect().left;

    slideRefs.current.forEach((slide, idx) => {
      if (!slide) return;
      const dist = Math.abs(slide.getBoundingClientRect().left - trackLeft);
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = idx;
      }
    });
    return bestIndex;
  }, []);

  const handleSettle = useCallback(
    (announce = true) => {
      const track = trackRef.current;
      const atEnd =
        !!track && track.scrollWidth > track.clientWidth + 8 &&
        track.scrollLeft + track.clientWidth >= track.scrollWidth - 8;

      const resolved =
        pendingTargetRef.current !== null
          ? pendingTargetRef.current
          : atEnd
            ? Math.max(0, dynamicCategories.length - 1)
            : computeLeftmostSlide();

      pendingTargetRef.current = null;
      setActiveSlide(resolved);

      if (announce && resolved !== settledSlideRef.current) {
        settledSlideRef.current = resolved;
        const cat = dynamicCategories[resolved];
        setStatusMessage(
          cat
            ? `Slide ${resolved + 1} of ${dynamicCategories.length}: ${cat.buttonLabel} (${cat.count})`
            : `Slide ${resolved + 1} of ${dynamicCategories.length}`
        );
      } else {
        settledSlideRef.current = resolved;
      }
    },
    [computeLeftmostSlide, dynamicCategories]
  );

  const scrollToSlide = useCallback(
    (targetIdx: number) => {
      const track = trackRef.current;
      const total = dynamicCategories.length;
      if (!track || total === 0) return;

      const wrappedIdx = ((targetIdx % total) + total) % total;
      const targetEl = slideRefs.current[wrappedIdx];
      if (!targetEl) return;

      pendingTargetRef.current = wrappedIdx;
      setActiveSlide(wrappedIdx);

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth);
      const nextLeft = Math.min(maxScrollLeft, Math.max(0, targetEl.offsetLeft - track.offsetLeft));

      track.scrollTo({
        left: nextLeft,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });

      if (prefersReducedMotion || Math.abs(nextLeft - track.scrollLeft) < 2) {
        handleSettle(true);
      }
    },
    [dynamicCategories.length, handleSettle]
  );

  const handleStep = useCallback(
    (delta: number) => {
      const track = trackRef.current;
      const total = dynamicCategories.length;
      if (!track || total === 0) return;

      const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth);
      const baseIndex =
        pendingTargetRef.current !== null ? pendingTargetRef.current : computeLeftmostSlide();

      if (delta > 0) {
        const atEnd =
          pendingTargetRef.current === null && track.scrollLeft >= maxScrollLeft - 8;
        if (atEnd || baseIndex >= total - 1) {
          scrollToSlide(0);
          return;
        }
        const nextIdx = baseIndex + 1;
        const targetEl = slideRefs.current[nextIdx];
        const nextLeft = targetEl
          ? Math.min(maxScrollLeft, Math.max(0, targetEl.offsetLeft - track.offsetLeft))
          : 0;
        if (Math.abs(nextLeft - track.scrollLeft) < 8 && track.scrollLeft >= maxScrollLeft - 8) {
          scrollToSlide(0);
          return;
        }
        scrollToSlide(nextIdx);
        return;
      }

      // delta < 0
      const atStart = pendingTargetRef.current === null && track.scrollLeft <= 8;
      if (atStart || baseIndex <= 0) {
        scrollToSlide(total - 1);
        return;
      }
      // Step strictly back to the previous slide that moves scrollLeft leftwards
      let prevIdx = baseIndex - 1;
      while (prevIdx > 0) {
        const candidate = slideRefs.current[prevIdx];
        const candidateLeft = candidate
          ? Math.min(maxScrollLeft, Math.max(0, candidate.offsetLeft - track.offsetLeft))
          : 0;
        if (candidateLeft < track.scrollLeft - 8 || pendingTargetRef.current !== null) break;
        prevIdx -= 1;
      }
      scrollToSlide(prevIdx);
    },
    [computeLeftmostSlide, dynamicCategories.length, scrollToSlide]
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const supportsScrollEnd = 'onscrollend' in window;

    const onScroll = () => {
      if (pendingTargetRef.current === null && rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          const atEnd =
            track.scrollWidth > track.clientWidth + 8 &&
            track.scrollLeft + track.clientWidth >= track.scrollWidth - 8;
          const nearest = atEnd
            ? Math.max(0, dynamicCategories.length - 1)
            : computeLeftmostSlide();
          setActiveSlide((prev) => (prev === nearest ? prev : nearest));
        });
      }

      if (!supportsScrollEnd) {
        if (scrollFallbackTimerRef.current !== null) {
          window.clearTimeout(scrollFallbackTimerRef.current);
        }
        scrollFallbackTimerRef.current = window.setTimeout(() => {
          scrollFallbackTimerRef.current = null;
          handleSettle(true);
        }, 140);
      }
    };

    const onScrollEnd = () => {
      handleSettle(true);
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    if (supportsScrollEnd) {
      track.addEventListener('scrollend', onScrollEnd, { passive: true });
    }

    return () => {
      track.removeEventListener('scroll', onScroll);
      if (supportsScrollEnd) {
        track.removeEventListener('scrollend', onScrollEnd);
      }
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (scrollFallbackTimerRef.current !== null) {
        window.clearTimeout(scrollFallbackTimerRef.current);
      }
    };
  }, [computeLeftmostSlide, dynamicCategories.length, handleSettle]);

  const handleAllClick = () => {
    if (onShopAllClick) {
      onShopAllClick();
    } else if (onCategorySelect) {
      onCategorySelect('all');
    }
  };

  return (
    <div className="w-full relative mt-0 select-none">
      {/* 1. Top Puffy Cloud Scalloped Border with Clean Maroon Stroke */}
      <div className="w-full overflow-hidden leading-none -mb-[1px]">
        <svg
          viewBox="0 0 1440 60"
          preserveAspectRatio="none"
          className="w-full h-9 sm:h-12 md:h-14 block"
          aria-hidden="true"
        >
          <path d={TOP_CLOUD_FILL} fill="#D4EFF4" />
          <path
            d={TOP_CLOUD_STROKE}
            fill="none"
            stroke="#641623"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* 2. Main Cloud Body in Theme's Pastel Blue (#D4EFF4) */}
      <section className="w-full bg-[#D4EFF4] py-4 sm:py-7 md:py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="w-full max-w-[1240px] mx-auto relative z-10">
          {/* Header */}
          <div className="flex flex-col items-center justify-center mb-6 sm:mb-8 md:mb-10 text-center">
            <h2 className="font-['Fredoka'] font-bold text-2xl sm:text-3xl md:text-4xl lg:text-[42px] text-[#641623] tracking-tight whitespace-nowrap">
              <span>shop </span>
              <span className="font-script text-[1.25em] text-[#811B2B] font-normal lowercase px-1 inline-block -rotate-2">by</span>
              <span> category</span>
            </h2>
          </div>

          {/* =========================================================================
              COLLECTION CARDS CAROUSEL (SLIDING FORMAT ON BOTH MOBILE & DESKTOP)
              ========================================================================= */}
          <div
            role="region"
            aria-roledescription="carousel"
            aria-label="Shop by category"
            className="relative w-full"
          >
            {/* Previous / Next Controls placed before the track in DOM order */}
            <div className="pointer-events-none hidden sm:flex items-center justify-between absolute inset-x-0 top-[38%] -translate-y-1/2 z-30 -mx-2 lg:-mx-5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous categories"
                className="pointer-events-auto touch-manipulation w-10 h-10 lg:w-11 lg:h-11 rounded-full border-2 border-[#641623] bg-[#FBF8CF] text-[#641623] flex items-center justify-center shadow-[0_3px_0_0_#641623] hover:bg-[#641623] hover:text-[#FBF8CF] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623] focus-visible:ring-offset-2 focus-visible:ring-offset-[#D4EFF4]"
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={2.6} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next categories"
                className="pointer-events-auto touch-manipulation w-10 h-10 lg:w-11 lg:h-11 rounded-full border-2 border-[#641623] bg-[#FBF8CF] text-[#641623] flex items-center justify-center shadow-[0_3px_0_0_#641623] hover:bg-[#641623] hover:text-[#FBF8CF] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623] focus-visible:ring-offset-2 focus-visible:ring-offset-[#D4EFF4]"
              >
                <ChevronRight className="w-5 h-5" strokeWidth={2.6} aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable & Snapping Horizontal Track */}
            <div
              ref={trackRef}
              tabIndex={0}
              role="group"
              aria-label="Category slides"
              data-testid="category-slider-track"
              className="flex items-stretch gap-3.5 sm:gap-5 lg:gap-6 overflow-x-auto no-scrollbar py-2 px-1 snap-x snap-mandatory overscroll-x-contain touch-manipulation motion-safe:scroll-smooth focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623] rounded-3xl"
            >
              {dynamicCategories.map((cat, idx) => {
                const isHovered = hoveredCategory === cat.id;

                return (
                  <div
                    key={cat.id}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                    role="group"
                    aria-roledescription="slide"
                    aria-label={`${idx + 1} of ${dynamicCategories.length}: ${cat.buttonLabel} (${cat.count})`}
                    title={`${cat.buttonLabel} (${cat.count})`}
                    onClick={() => onCategorySelect?.(cat.id)}
                    onMouseEnter={() => setHoveredCategory(cat.id)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onCategorySelect?.(cat.id);
                      }
                    }}
                    tabIndex={0}
                    className="group flex-shrink-0 w-[60vw] max-w-[235px] sm:w-[228px] sm:max-w-none md:w-[250px] lg:w-[274px] snap-start cursor-pointer flex flex-col items-center relative transition-transform duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623] rounded-[22px] sm:rounded-[28px]"
                  >
                    {/* 1. Square Aspect Ratio Image Box with Maroon Border & Hover Crossfade */}
                    <div className="relative w-full aspect-square rounded-[18px] sm:rounded-[26px] overflow-hidden border-[1.8px] sm:border-[2.2px] border-[#641623] bg-white transition-all duration-300 group-hover:-translate-y-1 shadow-[0_4px_14px_rgba(100,22,35,0.06)] group-hover:shadow-[0_12px_28px_rgba(100,22,35,0.14)]">
                      {/* Default Image */}
                      <img
                        src={optimizeShopifyUrl(cat.image, 450)}
                        alt={cat.buttonLabel}
                        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ease-in-out select-none ${
                          isHovered ? 'opacity-0' : 'opacity-100 group-hover:opacity-0'
                        }`}
                        loading="lazy"
                        decoding="async"
                      />

                      {/* Secondary Alternate / Lifestyle Image (Fades In on Hover) */}
                      <img
                        src={optimizeShopifyUrl(cat.hoverImage, 450)}
                        alt={`${cat.buttonLabel} alternate view`}
                        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ease-in-out select-none ${
                          isHovered ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                        loading="lazy"
                        decoding="async"
                      />
                    </div>

                    {/* 2. Sleek 3D Offset Pill Button Matching the Card Width */}
                    <div className="w-full mt-2 sm:mt-3 flex justify-center">
                      <div className="w-full py-1.5 sm:py-2.5 px-2 sm:px-3 rounded-full border-[1.8px] sm:border-[2.2px] border-[#641623] shadow-[0_3px_0_0_#641623] sm:shadow-[0_5px_0_0_#641623] flex items-center justify-center gap-1.5 text-center font-['Fredoka'] font-black tracking-wide sm:tracking-wider text-[11px] sm:text-xs md:text-[13px] uppercase transition-all duration-200 bg-[#FBF8CF] group-hover:bg-[#FFF5CC] text-[#641623] group-hover:translate-y-[2px] group-hover:shadow-[0_3px_0_0_#641623] active:translate-y-1 active:shadow-[0_1px_0_0_#641623] select-none">
                        {cat.icon}
                        <span className="leading-tight truncate">{cat.buttonLabel}</span>
                        <span className="text-[10px] sm:text-[11px] font-bold opacity-80 flex-shrink-0">({cat.count})</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Visually Hidden Live Region for Slide Changes */}
            <p className="sr-only" role="status" aria-live="polite">
              {statusMessage}
            </p>

            {/* Bottom Controls Row: Mobile Arrow Controls + Accessible Pagination Markers */}
            <div className="flex items-center justify-center gap-2 sm:gap-1.5 mt-4 sm:mt-6">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous category slide"
                className="sm:hidden touch-manipulation w-8 h-8 rounded-full border-[1.8px] border-[#641623] bg-[#FBF8CF] text-[#641623] flex items-center justify-center shadow-[0_2px_0_0_#641623] active:translate-y-[1px] active:shadow-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623]"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={2.6} aria-hidden="true" />
              </button>

              <nav aria-label="Choose a category slide" className="flex items-center justify-center gap-0.5 sm:gap-1">
                {dynamicCategories.map((cat, idx) => {
                  const isActive = activeSlide === idx;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => scrollToSlide(idx)}
                      aria-label={`Show ${cat.buttonLabel.toLowerCase()} (slide ${idx + 1} of ${dynamicCategories.length})`}
                      aria-current={isActive ? 'true' : undefined}
                      className="touch-manipulation min-w-[24px] min-h-[24px] p-1 flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623] rounded-full"
                    >
                      <span
                        className={`block h-2.5 rounded-full transition-all duration-200 ${
                          isActive
                            ? 'w-6 bg-[#641623]'
                            : 'w-2.5 border-[1.8px] border-[#641623]/70 bg-transparent hover:border-[#641623]'
                        }`}
                      />
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next category slide"
                className="sm:hidden touch-manipulation w-8 h-8 rounded-full border-[1.8px] border-[#641623] bg-[#FBF8CF] text-[#641623] flex items-center justify-center shadow-[0_2px_0_0_#641623] active:translate-y-[1px] active:shadow-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623]"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={2.6} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* =========================================================================
              FINAL INVITATION STATION
              ========================================================================= */}
          <div className="relative mt-8 sm:mt-12 flex flex-col items-center justify-center text-center">
            {/* Final Invitation Speech Bubble */}
            <div className="max-w-[560px] bg-[#FFF5CC] border-[2px] border-[#641623] rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-[0_6px_20px_rgba(100,22,35,0.08)] mb-4 relative">
              <p className="font-['Fredoka'] font-bold text-base sm:text-xl text-[#811B2B]">
                &ldquo;There&apos;s something special waiting for you!&rdquo;
              </p>
              <p className="font-['Fredoka'] text-xs sm:text-sm text-[#641623]/80 mt-1">
                Find your favourite little handmade thing.
              </p>
            </div>

            {/* Clear Call-To-Action Button: Explore all collections */}
            <button
              onClick={handleAllClick}
              className="group relative inline-flex items-center gap-2.5 py-3 sm:py-3.5 px-6 sm:px-8 rounded-full bg-[#FBF8CF] hover:bg-[#FFF5CC] border-[2.2px] border-[#641623] shadow-[0_5px_0_0_#641623] hover:shadow-[0_2px_0_0_#641623] hover:translate-y-[3px] active:translate-y-1 active:shadow-[0_0_0_0_#641623] transition-all duration-150 cursor-pointer focus:outline-none"
            >
              <span className="font-['Fredoka'] font-bold text-sm sm:text-base md:text-lg text-[#641623] tracking-wide">
                Explore all collections
              </span>
              <span className="text-base sm:text-lg font-bold text-[#641623] transition-transform group-hover:translate-x-1">
                →
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. Bottom Puffy Cloud Scalloped Border with Clean Maroon Stroke */}
      <div className="w-full overflow-hidden leading-none -mt-[1px]">
        <svg
          viewBox="0 0 1440 60"
          preserveAspectRatio="none"
          className="w-full h-9 sm:h-12 md:h-14 block"
          aria-hidden="true"
        >
          <path d={BOT_CLOUD_FILL} fill="#D4EFF4" />
          <path
            d={BOT_CLOUD_STROKE}
            fill="none"
            stroke="#641623"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
};
