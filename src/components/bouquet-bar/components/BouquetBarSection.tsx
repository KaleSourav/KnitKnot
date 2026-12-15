import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, Sparkles } from 'lucide-react';
import type { FlowerCategory } from '../types/bouquet';

interface BouquetBarSectionProps {
  onEnterBouquetBar: (
    initialCategory?: 'All Flowers' | FlowerCategory,
    seedItemIds?: string[]
  ) => void;
  onProductClick?: (productId: string) => void;
}

interface StallBouquetPreset {
  id: string;
  shopifyProductId: string;
  shortLabel: string;
  name: string;
  price: number;
  swatch: string;
  /** Catalogue item ids used to pre-seed a matching bouquet in the builder. */
  seedItemIds: string[];
}

const STALL_BOUQUET_PRESETS: readonly StallBouquetPreset[] = [
  {
    id: 'mini-red-rose',
    shopifyProductId: 'gid://shopify/Product/8502150037567',
    shortLabel: 'Rose Garden',
    name: 'Mini Red Rose Garden Bouquet',
    price: 1000,
    swatch: '#D6455D',
    seedItemIds: [
      'flower-regular-rose-red',
      'flower-regular-rose-red',
      'flower-regular-rose-red',
      'flower-daisy-white',
    ],
  },
  {
    id: 'fairyland',
    shopifyProductId: 'gid://shopify/Product/8502148956223',
    shortLabel: 'Fairyland',
    name: 'Fairyland Bouquet',
    price: 3200,
    swatch: '#F6B8C6',
    seedItemIds: [
      'flower-tiger-lily-makeup-pink',
      'flower-rapunzel-lily',
      'flower-regular-rose-baby-pink',
      'flower-cosmos-yellow',
    ],
  },
  {
    id: 'lavender-lily',
    shopifyProductId: 'gid://shopify/Product/8502150234175',
    shortLabel: 'Lavender Lily',
    name: 'Lavender Sunshine Lily Bouquet',
    price: 3100,
    swatch: '#C8AEE2',
    seedItemIds: [
      'flower-rapunzel-lily',
      'flower-lavender-lilac',
      'flower-lavender-lilac',
      'flower-dahlia-purple',
    ],
  },
  {
    id: 'little-frost',
    shopifyProductId: 'gid://shopify/Product/8502150856767',
    shortLabel: 'Little Frost',
    name: 'Little Frost',
    price: 2800,
    swatch: '#BFE0EE',
    seedItemIds: [
      'flower-daisy-blue',
      'flower-cosmos-blue',
      'flower-cynthia-blue',
      'flower-fairy-lotus-blue',
    ],
  },
  {
    id: 'red-velvet',
    shopifyProductId: 'gid://shopify/Product/8502150168639',
    shortLabel: 'Red Velvet',
    name: 'Red Velvet Bloom Bouquet',
    price: 3000,
    swatch: '#9B1B30',
    seedItemIds: [
      'flower-regular-rose-red',
      'flower-regular-rose-red',
      'flower-thai-rose',
      'flower-tiger-lily-maroon',
    ],
  },
];

export const BouquetBarSection: React.FC<BouquetBarSectionProps> = ({
  onEnterBouquetBar,
  onProductClick,
}) => {
  const [activePresetId, setActivePresetId] = useState<string>(STALL_BOUQUET_PRESETS[0].id);

  const activePreset =
    STALL_BOUQUET_PRESETS.find((preset) => preset.id === activePresetId) ??
    STALL_BOUQUET_PRESETS[0];

  const handleOpenProduct = (shopifyProductId: string) => {
    if (onProductClick) {
      onProductClick(shopifyProductId);
    } else {
      window.location.hash = `#/product?id=${encodeURIComponent(shopifyProductId)}`;
    }
  };

  return (
    <section
      aria-label="The Bouquet Bar"
      className="bouquet-bar-scope relative w-full bg-[#FFFDF2] text-[#3B1820] overflow-hidden border-y border-[#641623]/14"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(100, 22, 35, 0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(100, 22, 35, 0.055) 1px, transparent 1px)',
        backgroundSize: '46px 46px',
      }}
    >
      {/* Soft warm edge glow over the architectural grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_72%_48%,rgba(255,244,196,0.42),transparent_62%)]"
      />

      {/* Minimal Hand-Inked Floating Craft Doodles in Margins (Desktop) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        className="hidden md:block pointer-events-none absolute top-24 left-[36%] w-10 h-10 text-[#641623] opacity-85 -rotate-6"
        fill="none"
      >
        <path
          d="M32 27c-4-11-18-8-14 2-11-3-12 12-1 11-5 10 9 14 13 4 5 10 18 6 12-4 11 1 11-14 0-11 4-10-10-13-10-2Z"
          fill="#FAD7DE"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="34" r="5" fill="#FBE79C" stroke="currentColor" strokeWidth="2.2" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        className="hidden lg:block pointer-events-none absolute top-[44%] right-6 xl:right-12 w-11 h-11 text-[#641623] opacity-85 rotate-6"
        fill="none"
      >
        <path
          d="M32 30c-9-9-20-6-18 3 2 8 13 4 18-3Zm0 0c9-9 20-6 18 3-2 8-13 4-18-3Z"
          fill="#D2E8EF"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M29 33 21 50M35 33l8 17"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="32" cy="31" r="4" fill="#FAD7DE" stroke="currentColor" strokeWidth="2.2" />
      </svg>

      {/* Main Content Stage */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-10 sm:pt-14 lg:pt-16 pb-8 sm:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-8 items-center">
          {/* Left Column: Clean Editorial Hierarchy & CTA */}
          <div className="lg:col-span-5 flex flex-col items-start">
            <p className="font-label text-[11px] sm:text-xs font-medium tracking-[0.08em] uppercase text-[#641623]/75 mb-2.5 sm:mb-3.5">
              THE BOUQUET BAR
            </p>

            <h2
              className="font-script font-bold text-[clamp(2.65rem,1.95rem+3.2vw,4.6rem)] text-[#7C1429] leading-[1.06] tracking-[-0.025em]"
              style={{ textWrap: 'balance' }}
            >
              The
              <br />
              Bouquet
              <br />
              Bar.
            </h2>

            <p className="mt-3 sm:mt-4 font-body text-base sm:text-[19px] font-normal text-[#505154] leading-relaxed max-w-[34ch]">
              Pick stems. Wrap pretty. Gift forever.
            </p>

            <p className="mt-2 font-body text-xs sm:text-[14px] text-[#641623]/75 leading-relaxed max-w-[40ch]">
              Handcraft a crochet bouquet from 61 blooms with complimentary ribbon &amp; a handwritten note.
            </p>

            {/* Primary Dominant CTA */}
            <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onEnterBouquetBar('All Flowers')}
                className="group inline-flex items-center gap-3 pl-6 sm:pl-7 pr-2.5 sm:pr-3 py-2.5 sm:py-3 rounded-full bg-[#641623] text-[#FBF8CF] border-2 border-[#3E0812] shadow-[4px_4px_0_#FBE79C] hover:bg-[#7C1429] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#FBE79C] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#FBE79C] transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#641623] whitespace-nowrap"
              >
                <span className="font-ui text-xs sm:text-sm font-semibold uppercase tracking-[0.05em]">
                  Build Your Bouquet
                </span>
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FBE79C] text-[#641623] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:translate-x-0.5">
                  <ArrowRight className="w-4 h-4" strokeWidth={2.6} />
                </span>
              </button>
            </div>
          </div>

          {/* Right Column: Bespoke Knotsnco Bouquet Stall Showcase */}
          <div className="lg:col-span-7 flex flex-col items-center">
            <picture className="block w-full max-w-[420px] sm:max-w-[540px] lg:max-w-[580px]">
              <source srcSet="/stories/byob-bouquet-stall.webp" type="image/webp" />
              <img
                src="/stories/byob-bouquet-stall.png"
                alt="Knotsnco Bouquet Bar stall displaying crochet bouquets, bag charms and potted blooms"
                width={1254}
                height={1254}
                loading="eager"
                decoding="async"
                draggable={false}
                className="w-full h-auto select-none"
              />
            </picture>

            {/* Interactive Real Product Dock + Bouquet Swapper */}
            <div className="mt-1 sm:mt-2 flex flex-col items-center gap-2 w-full max-w-[580px]">
              {/* Live Spotlight Pill for the Active Stall Bouquet */}
              <div className="inline-flex flex-wrap items-center justify-center gap-2.5 px-4 py-1.5 sm:py-2 rounded-full bg-[#FFFEF8]/95 border border-[#641623]/20 shadow-sm">
                <span className="font-handwritten font-bold text-lg sm:text-[21px] text-[#641623] leading-none">
                  {activePreset.name}
                </span>
                <span className="font-ui text-xs sm:text-[13px] font-semibold text-[#811B2B] tabular-nums">
                  ₹{activePreset.price.toLocaleString('en-IN')}
                </span>
                <button
                  type="button"
                  onClick={() => onEnterBouquetBar('All Flowers', activePreset.seedItemIds)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#641623] hover:bg-[#811B2B] text-[#FBF8CF] font-ui text-[11px] font-semibold uppercase tracking-[0.05em] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Build this bouquet</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenProduct(activePreset.shopifyProductId)}
                  aria-label={`Buy ${activePreset.name}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#641623]/30 bg-white hover:bg-[#FFF5CC] text-[#641623] font-ui text-[11px] font-semibold uppercase tracking-[0.05em] transition-colors cursor-pointer"
                >
                  <span>Buy</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>

              {/* Swappable Signature Bouquet Presets */}
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-2xl sm:rounded-full bg-[#FFFEF8]/90 border border-[#641623]/14 shadow-2xs">
                <span className="font-label text-[10px] font-medium uppercase tracking-[0.08em] text-[#641623]/75 pr-1">
                  Try bouquet:
                </span>
                <div role="group" aria-label="Switch bouquet in cart" className="flex flex-wrap items-center justify-center gap-1.5">
                  {STALL_BOUQUET_PRESETS.map((preset) => {
                    const isSelected = preset.id === activePreset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setActivePresetId(preset.id)}
                        aria-pressed={isSelected}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-ui text-[10.5px] sm:text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#641623] text-[#FBF8CF] border-[#641623] shadow-2xs'
                            : 'bg-white text-[#641623] border-[#641623]/25 hover:bg-[#FFF5CC]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 rounded-full border border-[#641623]/30 shrink-0"
                          style={{ backgroundColor: preset.swatch }}
                        />
                        <span>{preset.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Editorial Bottom Strip */}
      <div className="w-full bg-[#E3F2F6]/60 border-t border-[#641623]/12 py-3 sm:py-3.5 px-4 text-center">
        <p className="font-ui text-xs sm:text-sm font-medium text-[#641623]/80 tracking-wide">
          Made by hand. Wrapped forever. &#9825;
        </p>
      </div>
    </section>
  );
};
