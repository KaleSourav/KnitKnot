import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cat,
  ChevronLeft,
  ChevronRight,
  Flower,
  Flower2,
  Home,
  KeyRound,
  MoveHorizontal,
  Ribbon,
  ShoppingBag,
  Sparkles,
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
  kind: 'collection' | 'occasion';
  count?: number;
  badgeLabel?: string;
  badgeIcon?: React.ReactNode;
  image: string;
  hoverImage: string;
  icon: React.ReactNode;
}

const COLLECTION_CATEGORIES: CategoryItem[] = [
  {
    id: 'flowers',
    buttonLabel: 'Flowers',
    kind: 'collection',
    count: 101,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/MpOpmvn8_XGXV1GYLDL_2026-09-29_2_a6ae283a-88f0-4d20-ac43-b7f760f7434f.jpg?v=1793949799',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LblZM5aH_T40Q1WBCHV_2026-09-29_2_99db06c7-ad5e-48c2-90f6-3003bc3725f2.jpg?v=1793949812',
    icon: <Flower2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:rotate-12" strokeWidth={2.2} />,
  },
  {
    id: 'bouquets',
    buttonLabel: 'Bouquets',
    kind: 'collection',
    count: 45,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DkNdEIUO_1791261171133_ppm15wu6ir03zlw.jpg?v=1793949877',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DkNdEIUO_1791261171212_f0o9dx165knbcyv.jpg?v=1793949877',
    icon: <Flower className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:scale-110" strokeWidth={2.2} />,
  },
  {
    id: 'plushies',
    buttonLabel: 'Plushies',
    kind: 'collection',
    count: 15,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_jNuEnN6i_1791261160491_7m8icj05q4ucs7u.jpg?v=1793949882',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_jNuEnN6i_1791261160774_xuc01si95x02g5m.jpg?v=1793949883',
    icon: <Cat className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:scale-110" strokeWidth={2.2} />,
  },
  {
    id: 'bags',
    buttonLabel: 'Bags',
    kind: 'collection',
    count: 21,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/e3wpWmZB_3TNMZBM166_2026-09-29_1_c05a608f-9693-4e83-958b-f353a48288d3.jpg?v=1793949720',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/e3wpWmZB_9PC0EUHCYP_2026-09-29_2_d7d43cb9-5d03-4835-bcfd-439dd06240b2.jpg?v=1793949720',
    icon: <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:-rotate-6" strokeWidth={2.2} />,
  },
  {
    id: 'keychains',
    buttonLabel: 'Keychains',
    kind: 'collection',
    count: 40,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TpmXihBW_1791261167432_2ekupxrps6ykckj.jpg?v=1793949860',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TpmXihBW_1791261167458_j3kgqq6g5bvdqnu.jpg?v=1793949859',
    icon: <KeyRound className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:rotate-12" strokeWidth={2.2} />,
  },
  {
    id: 'flower-pots',
    buttonLabel: 'Flower Pots',
    kind: 'collection',
    count: 9,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_TOCR5HPCZ8_2026-09-29_1_50c65584-7dad-4a47-988f-5fe7349b76dd.jpg?v=1793949840',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_MbTBGwFQ_1791261137655_r3ws72hdfmsw1va_48243969-bf74-431e-9e1d-0f3e7e92041b.jpg?v=1793949844',
    icon: <Sprout className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5" strokeWidth={2.2} />,
  },
  {
    id: 'home-decor',
    buttonLabel: 'Home Decor',
    kind: 'collection',
    count: 33,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/GzWHNryG_Q71ZCDQ83J_2026-09-29_1.jpg?v=1793949884',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_I4rX4lsE_1791261147784_g4z4qifwy2x2ffo.jpg?v=1793949884',
    icon: <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:scale-110" strokeWidth={2.2} />,
  },
  {
    id: 'accessories',
    buttonLabel: 'Accessories',
    kind: 'collection',
    count: 28,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_UHTT3669DS_2026-09-29_1_6fbf59d8-b422-46c9-831f-50b9737956e7.jpg?v=1793949750',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_8LZ4YJUZLG_2026-09-29_2_2474a603-a2a9-4d75-ae0e-974f8c2d4b33.jpg?v=1793949749',
    icon: <Ribbon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:rotate-12" strokeWidth={2.2} />,
  },
];

const OCCASION_CATEGORIES: CategoryItem[] = [
  {
    id: 'birthdays',
    buttonLabel: 'Birthdays',
    kind: 'occasion',
    badgeLabel: 'celebrate',
    badgeIcon: (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#641623]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
        <path d="M4 21h16" />
        <path d="M12 7v4" />
        <path d="M12 3a1 1 0 0 1 1 1c0 1-1 2-1 2s-1-1-1-2a1 1 0 0 1 1-1z" fill="#F7BE44" />
      </svg>
    ),
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_XYjbB_DJ_1791261166417_3l7oukh265vjtjy.jpg?v=1793949872',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xikgsXR6_5B4G6VHD2M_2026-09-29_1.jpg?v=1793949925',
    icon: <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0" strokeWidth={2.2} />,
  },
  {
    id: 'anniversaries',
    buttonLabel: 'Anniversaries',
    kind: 'occasion',
    badgeLabel: 'with love',
    badgeIcon: (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#641623]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" fill="#F472B6" />
      </svg>
    ),
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DlhI_qXJ_1791261174851_7ircqgdvvz7aeb1.jpg?v=1793949938',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DlhI_qXJ_1791261175003_kd00cx2qr19tfk9.jpg?v=1793949938',
    icon: <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0" strokeWidth={2.2} />,
  },
  {
    id: 'thank-you',
    buttonLabel: 'Thank You',
    kind: 'occasion',
    badgeLabel: 'gratitude',
    badgeIcon: (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#641623]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="4" fill="#F7BE44" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    ),
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DkNdEIUO_1791261171133_ppm15wu6ir03zlw.jpg?v=1793949877',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DkNdEIUO_1791261171212_f0o9dx165knbcyv.jpg?v=1793949877',
    icon: <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0" strokeWidth={2.2} />,
  },
  {
    id: 'just-because',
    buttonLabel: 'Just Because',
    kind: 'occasion',
    badgeLabel: 'pure joy',
    badgeIcon: (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#641623]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </svg>
    ),
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_S1joXZHQ_1791261165706_rszy83chhrcpyp6.jpg?v=1793949900',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_S1joXZHQ_1791261166017_p8avr2g8cr99e96.jpg?v=1793949900',
    icon: <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0" strokeWidth={2.2} />,
  },
  {
    id: 'festive-gifting',
    buttonLabel: 'Festive Gifting',
    kind: 'occasion',
    badgeLabel: 'special',
    badgeIcon: (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#641623]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 12 20 22 4 22 4 12" />
        <rect x="2" y="7" width="20" height="5" />
        <line x1="12" y1="22" x2="12" y2="7" />
        <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" fill="#D96B43" />
        <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" fill="#D96B43" />
      </svg>
    ),
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_INJ8CYwF_1791261129050_t23x12y0o5x1sxc.jpg?v=1793949838',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_INJ8CYwF_1791261131333_t5pf6tavljt99xs.jpg?v=1793949839',
    icon: <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0" strokeWidth={2.2} />,
  },
];

interface CategoriesSectionProps {
  onCategorySelect?: (categoryId: string) => void;
  onOccasionSelect?: (occasionId: string) => void;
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
  onOccasionSelect,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'collections' | 'occasions'>('all');
  const { products, collectionsMeta } = useProducts();

  // Manual horizontal scrolling: pointer drag on desktop + native touch/trackpad scroll
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ active: false, startX: 0, startScroll: 0, moved: false });

  // Dynamically compute real-time counts matching Shopify Collections
  const dynamicCollections = useMemo(() => {
    const counts = computeCategoryCounts(products, collectionsMeta);

    return COLLECTION_CATEGORIES.map((cat) => {
      const colKey = normalizeCategory(cat.id);
      const liveCount = counts[colKey] ?? SHOPIFY_COLLECTION_COUNTS[colKey] ?? cat.count;
      return {
        ...cat,
        count: liveCount,
      };
    });
  }, [products, collectionsMeta]);

  // Interleave collections + occasion gifting categories for a curated continuous garland
  const allMergedCategories = useMemo<CategoryItem[]>(() => {
    const merged: CategoryItem[] = [];
    const maxLen = Math.max(dynamicCollections.length, OCCASION_CATEGORIES.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < dynamicCollections.length) merged.push(dynamicCollections[i]);
      if (i < OCCASION_CATEGORIES.length) merged.push(OCCASION_CATEGORIES[i]);
    }
    return merged;
  }, [dynamicCollections]);

  const visibleItems = useMemo(() => {
    if (activeFilter === 'collections') return dynamicCollections;
    if (activeFilter === 'occasions') return OCCASION_CATEGORIES;
    return allMergedCategories;
  }, [activeFilter, dynamicCollections, allMergedCategories]);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    updateScrollArrows();
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => updateScrollArrows();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateScrollArrows);
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateScrollArrows);
    };
  }, [visibleItems, updateScrollArrows]);

  const scrollCategoriesBy = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  const handleItemClick = (cat: CategoryItem) => {
    // Ignore the click that ends a horizontal drag gesture
    if (dragState.current.moved) return;
    if (cat.kind === 'occasion') {
      if (onOccasionSelect) {
        onOccasionSelect(cat.id);
      } else {
        onCategorySelect?.('all');
      }
      return;
    }
    onCategorySelect?.(cat.id);
  };

  // Pointer-driven manual scrolling (desktop mouse drag); touch falls back to native swipe scrolling
  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    dragState.current = { active: true, startX: e.clientX, startScroll: el.scrollLeft, moved: false };

    const onMove = (ev: PointerEvent) => {
      if (!dragState.current.active) return;
      const dx = ev.clientX - dragState.current.startX;
      if (Math.abs(dx) > 6) dragState.current.moved = true;
      el.scrollLeft = dragState.current.startScroll - dx;
    };
    const onEnd = () => {
      dragState.current.active = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  const renderCard = (cat: CategoryItem, idx: number) => {
    const hoverId = `${cat.id}-${idx}`;
    const isHovered = hoveredKey === hoverId;
    const isOccasion = cat.kind === 'occasion';
    const tiltClass = idx % 2 === 0 ? '-rotate-[1.6deg] translate-y-0.5' : 'rotate-[1.6deg] -translate-y-0.5';

    return (
      <button
        key={hoverId}
        type="button"
        onClick={() => handleItemClick(cat)}
        onMouseEnter={() => setHoveredKey(hoverId)}
        onMouseLeave={() => setHoveredKey(null)}
        aria-label={
          isOccasion
            ? `${cat.buttonLabel} gifts (${cat.badgeLabel})`
            : `${cat.buttonLabel} (${cat.count})`
        }
        title={isOccasion ? `${cat.buttonLabel} — ${cat.badgeLabel}` : `${cat.buttonLabel} (${cat.count})`}
        className={`group flex-shrink-0 w-[56vw] max-w-[225px] sm:w-[228px] sm:max-w-none md:w-[248px] lg:w-[264px] pt-3 cursor-pointer flex flex-col items-center relative transition-all duration-300 ease-out hover:rotate-0 hover:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623] rounded-[22px] sm:rounded-[28px] ${tiltClass}`}
      >
        {/* Whimsical Wooden Yarn Clothespin Dot at Top of Card */}
        <span
          aria-hidden="true"
          className="absolute top-0.5 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center w-6 h-4 rounded-full bg-[#FFE24A] border-[1.8px] border-[#641623] shadow-[0_2px_0_0_#641623] transition-transform duration-300 group-hover:scale-110"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#641623]" />
        </span>

        {/* 1. Framed Crochet Card with Maroon Stroke, Stitch Corner & Hover Crossfade */}
        <div
          className={`relative w-full aspect-square rounded-[20px] sm:rounded-[26px] overflow-hidden border-[2px] border-[#641623] p-1.5 transition-all duration-300 group-hover:-translate-y-1.5 shadow-[0_5px_14px_rgba(100,22,35,0.08)] group-hover:shadow-[0_14px_28px_rgba(100,22,35,0.16)] ${
            isOccasion ? 'bg-[#FFF5F7]' : 'bg-[#FFFDF8]'
          }`}
        >
          <div className="relative w-full h-full rounded-[14px] sm:rounded-[19px] overflow-hidden bg-white border border-[#641623]/12">
            {/* Default Image */}
            <img
              src={optimizeShopifyUrl(cat.image, 450)}
              alt={cat.buttonLabel}
              draggable={false}
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 ease-out select-none ${
                isHovered ? 'opacity-0 scale-105' : 'opacity-100 scale-100 group-hover:opacity-0 group-hover:scale-105'
              }`}
              loading="lazy"
              decoding="async"
            />

            {/* Secondary Alternate / Lifestyle Image */}
            <img
              src={optimizeShopifyUrl(cat.hoverImage, 450)}
              alt=""
              draggable={false}
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 ease-out select-none ${
                isHovered ? 'opacity-100 scale-105' : 'opacity-0 scale-100 group-hover:opacity-100 group-hover:scale-105'
              }`}
              loading="lazy"
              decoding="async"
            />

            {/* Floating Occasion / Gift Stamp Badge */}
            {isOccasion && cat.badgeLabel && (
              <div className="absolute top-2 right-2 z-10 bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-full border border-[#641623]/20 shadow-xs flex items-center gap-1 transition-transform duration-300 group-hover:scale-105">
                <span className="scale-90">{cat.badgeIcon}</span>
                <span className="font-label text-[9.5px] sm:text-[10.5px] font-medium text-[#641623] tracking-[0.08em] uppercase">
                  {cat.badgeLabel}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 2. Sleek 3D Offset Pill Button Matching the Card Width */}
        <div className="w-full mt-2.5 sm:mt-3 flex justify-center">
          <div
            className={`w-full py-1.5 sm:py-2 px-2.5 sm:px-3.5 rounded-full border-[1.8px] sm:border-[2.2px] border-[#641623] shadow-[0_3px_0_0_#641623] sm:shadow-[0_5px_0_0_#641623] flex items-center justify-center gap-1.5 text-center font-handwritten font-bold text-[16px] sm:text-[18.5px] md:text-[20px] leading-none transition-all duration-200 text-[#641623] group-hover:translate-y-[2px] group-hover:shadow-[0_3px_0_0_#641623] active:translate-y-1 active:shadow-[0_1px_0_0_#641623] select-none ${
              isOccasion
                ? 'bg-[#FCE2EB] group-hover:bg-[#FAD1DF]'
                : 'bg-[#FBF8CF] group-hover:bg-[#FFF5CC]'
            }`}
          >
            {cat.icon}
            <span className="leading-none truncate pb-0.5">{cat.buttonLabel}</span>
            {typeof cat.count === 'number' ? (
              <span className="font-ui text-[10px] sm:text-[11px] font-semibold opacity-75 flex-shrink-0">
                ({cat.count})
              </span>
            ) : (
              <span className="font-label text-[9px] sm:text-[10px] font-medium uppercase tracking-[0.08em] opacity-75 flex-shrink-0">
                gift
              </span>
            )}
          </div>
        </div>
      </button>
    );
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
      <section className="w-full bg-[#D4EFF4] pt-5 pb-7 sm:pt-8 sm:pb-10 md:pt-11 md:pb-12 relative overflow-hidden">
        <div className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Header + Filter Switcher */}
          <div className="flex flex-col items-center justify-center mb-5 sm:mb-7 text-center">
            <h2 className="font-heading-playful font-bold text-[clamp(1.5rem,2.5vw,1.875rem)] text-[#6E122B] leading-[1.15] whitespace-nowrap">
              shop <span className="text-[#811B2B]">by</span> category
            </h2>
            <p className="font-tagline italic text-sm sm:text-base text-[#641623]/80 mt-1">
              every bloom, plushie &amp; thoughtful occasion — stitched to treasure
            </p>

            {/* Quick Category vs Occasion Pills */}
            <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2">
              {[
                { key: 'all' as const, label: `All (${allMergedCategories.length})` },
                { key: 'collections' as const, label: `Collections (${dynamicCollections.length})` },
                { key: 'occasions' as const, label: `Occasions (${OCCASION_CATEGORIES.length})` },
              ].map((tab) => {
                const active = activeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveFilter(tab.key)}
                    className={`px-3.5 py-1.5 rounded-full border-[1.8px] border-[#641623] font-ui text-xs sm:text-[13px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#641623] text-[#FBF8CF] shadow-xs'
                        : 'bg-[#FBF8CF]/90 text-[#641623] hover:bg-[#FFF5CC]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}

              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-[1.8px] border-[#641623]/25 bg-white/70 text-[#641623]/75 font-ui text-xs font-medium select-none">
                <MoveHorizontal className="w-3.5 h-3.5" />
                <span>Drag to scroll</span>
              </span>
            </div>
          </div>
        </div>

        {/* =========================================================================
            MANUALLY SCROLLABLE STUDIO BUNTING GARLAND (COLLECTIONS + OCCASIONS)
            Cards hang from a curly yarn rope and scroll through it by drag / swipe
            ========================================================================= */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Shop by category and occasion"
          className="relative w-full py-4 sm:py-5"
        >
          {/* Curly Yarn Rope Hanger — the garland the cards clip onto (stays fixed) */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 w-full h-20 z-0"
          >
            <defs>
              <pattern
                id="categoryRopeWave"
                x="0"
                y="4"
                width="120"
                height="60"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M0 30 C 20 19, 40 19, 60 30 C 80 41, 100 41, 120 30"
                  fill="none"
                  stroke="#641623"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeDasharray="8 7"
                  opacity="0.55"
                />
              </pattern>
            </defs>
            <rect x="0" y="0" width="100%" height="100%" fill="url(#categoryRopeWave)" />
          </svg>

          {/* Edge Feather Gradients on Larger Screens */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden md:block absolute inset-y-0 left-0 w-14 lg:w-20 z-20 bg-gradient-to-r from-[#D4EFF4] to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden md:block absolute inset-y-0 right-0 w-14 lg:w-20 z-20 bg-gradient-to-l from-[#D4EFF4] to-transparent"
          />

          {/* Left Category Carousel Arrow */}
          <button
            type="button"
            data-testid="category-scroll-left"
            onClick={() => scrollCategoriesBy('left')}
            disabled={!canScrollLeft}
            aria-label="Scroll categories left"
            className={`absolute left-2 sm:left-3 lg:left-5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#811B2B] text-[#FFF5CC] border-2 border-[#FFFEF8] shadow-[0_6px_16px_rgba(100,22,35,0.28)] flex items-center justify-center transition-all duration-200 cursor-pointer hover:bg-[#641623] hover:scale-105 active:scale-95 disabled:opacity-0 disabled:pointer-events-none`}
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.6]" />
          </button>

          {/* Right Category Carousel Arrow */}
          <button
            type="button"
            data-testid="category-scroll-right"
            onClick={() => scrollCategoriesBy('right')}
            disabled={!canScrollRight}
            aria-label="Scroll categories right"
            className={`absolute right-2 sm:right-3 lg:right-5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#811B2B] text-[#FFF5CC] border-2 border-[#FFFEF8] shadow-[0_6px_16px_rgba(100,22,35,0.28)] flex items-center justify-center transition-all duration-200 cursor-pointer hover:bg-[#641623] hover:scale-105 active:scale-95 disabled:opacity-0 disabled:pointer-events-none`}
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.6]" />
          </button>

          {/* Horizontally scrollable garland — manual drag / swipe / arrows, no auto-scroll */}
          <div
            ref={scrollerRef}
            data-testid="category-slider-track"
            onPointerDown={handleDragStart}
            tabIndex={0}
            aria-label="Scrollable category garland — drag to explore"
            className="relative z-10 w-full overflow-x-auto no-scrollbar cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623]/40 rounded-lg"
          >
            <div className="flex w-max items-stretch gap-4 sm:gap-5 lg:gap-6 px-10 sm:px-14 lg:px-16 py-2">
              {visibleItems.map((cat, idx) => renderCard(cat, idx))}
            </div>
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
