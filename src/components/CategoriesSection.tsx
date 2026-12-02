import React, { useState, useMemo } from 'react';
import {
  Cat,
  Flower,
  Flower2,
  Home,
  KeyRound,
  Ribbon,
  ShoppingBag,
  Sprout,
} from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import { normalizeCategory, getShopifyCollection, SHOPIFY_COLLECTION_COUNTS } from '../data/categories';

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
    count: 87,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ocn7Itf__1791261168121_zatq139exytyux3_889a38be-1947-4be8-9d7c-1c62855d22cc.jpg?v=1793949761',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ocn7Itf__1791261168756_ky8iidjl0m9o7ve_2fab5bc4-8918-4d50-8a6e-07fbbbc81c26.jpg?v=1793949762',
    icon: <Flower2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:rotate-12" strokeWidth={2.2} />,
  },
  {
    id: 'bouquets',
    buttonLabel: 'BOUQUETS',
    count: 42,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DkNdEIUO_1791261171133_ppm15wu6ir03zlw.jpg?v=1793949877',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DkNdEIUO_1791261171212_f0o9dx165knbcyv.jpg?v=1793949877',
    icon: <Flower className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:scale-110" strokeWidth={2.2} />,
  },
  {
    id: 'plushies',
    buttonLabel: 'PLUSHIES',
    count: 33,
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
    count: 48,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TpmXihBW_1791261167432_2ekupxrps6ykckj.jpg?v=1793949860',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TpmXihBW_1791261167458_j3kgqq6g5bvdqnu.jpg?v=1793949859',
    icon: <KeyRound className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:rotate-12" strokeWidth={2.2} />,
  },
  {
    id: 'flower-pots',
    buttonLabel: 'FLOWER POTS',
    count: 40,
    image: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_TOCR5HPCZ8_2026-09-29_1_50c65584-7dad-4a47-988f-5fe7349b76dd.jpg?v=1793949840',
    hoverImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_MbTBGwFQ_1791261137655_r3ws72hdfmsw1va_48243969-bf74-431e-9e1d-0f3e7e92041b.jpg?v=1793949844',
    icon: <Sprout className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#641623] flex-shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5" strokeWidth={2.2} />,
  },
  {
    id: 'home-decor',
    buttonLabel: 'HOME DECOR',
    count: 30,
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
  const { products } = useProducts();

  // Dynamically compute real-time counts matching Shopify Collections
  const dynamicCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const col = getShopifyCollection(p);
      if (col) {
        counts[col] = (counts[col] || 0) + 1;
      }
    }

    return CATEGORIES.map((cat) => {
      const colKey = normalizeCategory(cat.id);
      const liveCount = counts[colKey] ?? SHOPIFY_COLLECTION_COUNTS[colKey] ?? cat.count;
      return {
        ...cat,
        count: liveCount,
      };
    });
  }, [products]);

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
              COLLECTION CARDS GRID
              Mobile: 2x2 Grid (grid-cols-2) with Big Cards
              Desktop: 4x2 Grid (lg:grid-cols-4)
              ========================================================================= */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6 pb-3 pt-1 px-1">
            {dynamicCategories.map((cat) => {
              const isHovered = hoveredCategory === cat.id;

              return (
                <div
                  key={cat.id}
                  title={`${cat.buttonLabel} (${cat.count})`}
                  onClick={() => onCategorySelect?.(cat.id)}
                  onMouseEnter={() => setHoveredCategory(cat.id)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  className="group w-full cursor-pointer flex flex-col items-center relative transition-transform duration-300"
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
