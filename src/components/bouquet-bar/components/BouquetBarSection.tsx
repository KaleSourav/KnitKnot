import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { RIBBON_MAP, WRAPPING_MAP } from '../data/catalog';
import type { BouquetNote, FlowerCategory, PlacedStem } from '../types/bouquet';
import { BouquetCanvas } from './BouquetCanvas';

interface BouquetBarSectionProps {
  onEnterBouquetBar: (initialCategory?: 'All Flowers' | FlowerCategory) => void;
}

const HERO_BOUQUET_STEMS: PlacedStem[] = [
  {
    instanceId: 'hero-sunflower',
    itemId: 'flower-regular-sunflower',
    x: 11,
    y: -14,
    rotation: 9,
    scale: 1.06,
    zIndex: 12,
  },
  {
    instanceId: 'hero-pink-rose',
    itemId: 'flower-regular-rose-baby-pink',
    x: -7,
    y: -11,
    rotation: -6,
    scale: 1.05,
    zIndex: 16,
  },
  {
    instanceId: 'hero-tulip-pink',
    itemId: 'flower-regular-tulip-pink',
    x: -20,
    y: -4,
    rotation: -18,
    scale: 1.02,
    zIndex: 18,
  },
  {
    instanceId: 'hero-lavender',
    itemId: 'flower-lavender-lilac',
    x: 22,
    y: -1,
    rotation: 19,
    scale: 1.04,
    zIndex: 20,
  },
  {
    instanceId: 'hero-daisy-white',
    itemId: 'flower-daisy-white',
    x: -14,
    y: 7,
    rotation: -14,
    scale: 1.02,
    zIndex: 24,
  },
  {
    instanceId: 'hero-butter-rose',
    itemId: 'flower-regular-rose-butter-yellow',
    x: 5,
    y: 4,
    rotation: 6,
    scale: 0.98,
    zIndex: 28,
  },
];

const EMPTY_NOTE: BouquetNote = {
  cardStyleId: 'note-pink-scallop',
  typedMessage: '',
  handwritingDataUrl: null,
  hasContent: false,
};

const WRAP_PREVIEW_PRESETS = [
  {
    id: 'butter',
    label: 'Butter Yellow wrap with Pink bow',
    wrapId: 'wrap-butter-yellow',
    ribbonId: 'ribbon-soft-pink',
    swatch: '#F5D76E',
  },
  {
    id: 'blush',
    label: 'Soft Pink wrap with Burgundy bow',
    wrapId: 'wrap-soft-pink',
    ribbonId: 'ribbon-burgundy',
    swatch: '#F6B8C6',
  },
  {
    id: 'cream',
    label: 'Classic Cream wrap with Burgundy bow',
    wrapId: 'wrap-classic-cream',
    ribbonId: 'ribbon-burgundy',
    swatch: '#F6EEDF',
  },
  {
    id: 'sky',
    label: 'Pastel Blue wrap with Butter Yellow bow',
    wrapId: 'wrap-pastel-blue',
    ribbonId: 'ribbon-butter-yellow',
    swatch: '#BFE0EE',
  },
] as const;

export const BouquetBarSection: React.FC<BouquetBarSectionProps> = ({
  onEnterBouquetBar,
}) => {
  const [activePresetId, setActivePresetId] =
    useState<(typeof WRAP_PREVIEW_PRESETS)[number]['id']>('butter');

  const activePreset =
    WRAP_PREVIEW_PRESETS.find((preset) => preset.id === activePresetId) ??
    WRAP_PREVIEW_PRESETS[0];
  const activeWrapping =
    WRAPPING_MAP[activePreset.wrapId] ?? Object.values(WRAPPING_MAP)[0];
  const activeRibbon =
    RIBBON_MAP[activePreset.ribbonId] ?? Object.values(RIBBON_MAP)[0];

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
            <p className="font-['Fredoka'] text-[11px] sm:text-xs font-semibold tracking-[0.22em] uppercase text-[#641623]/75 mb-2.5 sm:mb-3.5">
              THE BOUQUET BAR
            </p>

            <h2
              className="font-swash-serif font-black text-[clamp(2.55rem,1.8rem+3vw,4.35rem)] text-[#7C1429] leading-[0.98] tracking-[-0.015em]"
              style={{ textWrap: 'balance' }}
            >
              The
              <br />
              Bouquet
              <br />
              Bar.
            </h2>

            <p className="mt-4 sm:mt-6 font-['Fredoka'] text-base sm:text-[19px] font-medium text-[#542832] leading-relaxed max-w-[34ch]">
              Pick stems. Wrap pretty. Gift forever.
            </p>

            <p className="mt-2 font-['Fredoka'] text-xs sm:text-[14px] text-[#641623]/75 leading-relaxed max-w-[40ch]">
              Handcraft a crochet bouquet from 61 blooms with complimentary ribbon &amp; a handwritten note.
            </p>

            {/* Primary Dominant CTA */}
            <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onEnterBouquetBar('All Flowers')}
                className="group inline-flex items-center gap-3 pl-6 sm:pl-7 pr-2.5 sm:pr-3 py-2.5 sm:py-3 rounded-full bg-[#641623] text-[#FBF8CF] border-2 border-[#3E0812] shadow-[4px_4px_0_#FBE79C] hover:bg-[#7C1429] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#FBE79C] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#FBE79C] transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#641623] whitespace-nowrap"
              >
                <span className="font-['Fredoka'] text-[15px] sm:text-[17px] font-bold tracking-wide">
                  Build Your Bouquet
                </span>
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FBE79C] text-[#641623] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:translate-x-0.5">
                  <ArrowRight className="w-4 h-4" strokeWidth={2.6} />
                </span>
              </button>
            </div>
          </div>

          {/* Right Column: Bespoke Knotsnco Flower Cart Stage Holding Live Stems & Bouquet */}
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="relative w-full max-w-[420px] sm:max-w-[540px] lg:max-w-[580px] aspect-[788/824]">
              {/* Layer 1 (Stage Interior): Crochet Bouquets & Florist Buckets resting cleanly inside Cart Window */}
              <div className="absolute inset-0 z-10 pointer-events-none">
                {/* Left Florist Bucket Holding Trio of Real Crochet Blooms */}
                <div className="hidden sm:flex sm:left-[20%] sm:bottom-[45.3%] sm:w-[21%] sm:h-[26%] absolute items-end justify-center">
                  {/* Left Baby Pink Rose */}
                  <img
                    src="/bouquet-cutouts/44296315338815.png"
                    alt="Baby pink crochet rose"
                    width={160}
                    height={220}
                    loading="lazy"
                    decoding="async"
                    className="w-[62%] h-auto -rotate-[16deg] -mr-8 mb-3 object-contain drop-shadow-[0_4px_8px_rgba(100,22,35,0.14)]"
                  />
                  {/* Center Butter Yellow Rose */}
                  <img
                    src="/bouquet-cutouts/44296315633727.png"
                    alt="Butter yellow crochet rose"
                    width={160}
                    height={220}
                    loading="lazy"
                    decoding="async"
                    className="w-[62%] h-auto z-10 mb-6 object-contain drop-shadow-[0_4px_8px_rgba(100,22,35,0.14)]"
                  />
                  {/* Right Crimson Open Tulip */}
                  <img
                    src="/bouquet-cutouts/44296316780607.png"
                    alt="Crimson crochet tulip"
                    width={160}
                    height={220}
                    loading="lazy"
                    decoding="async"
                    className="w-[64%] h-auto rotate-[16deg] -ml-8 mb-3 object-contain drop-shadow-[0_4px_8px_rgba(100,22,35,0.14)]"
                  />
                  {/* Striped Blue & Butter-Yellow Ceramic Florist Bucket on Shelf */}
                  <div
                    className="absolute bottom-0 z-20 w-[46%] h-[32%] rounded-t-[4px] rounded-b-2xl border-[2px] border-[#641623] shadow-sm"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #CBE7EF 0px, #CBE7EF 7px, #FBE79C 7px, #FBE79C 14px)',
                    }}
                  />
                </div>

                {/* Mobile Left Trio (kept crisp inside 420px cart) */}
                <div className="flex sm:hidden left-[20%] bottom-[45.3%] w-[20%] h-[25%] absolute items-end justify-center">
                  <img
                    src="/bouquet-cutouts/44296315338815.png"
                    alt="Baby pink crochet rose"
                    width={140}
                    height={190}
                    loading="lazy"
                    decoding="async"
                    className="w-[64%] h-auto -rotate-[14deg] -mr-6 mb-2.5 object-contain"
                  />
                  <img
                    src="/bouquet-cutouts/44296316780607.png"
                    alt="Crimson crochet tulip"
                    width={140}
                    height={190}
                    loading="lazy"
                    decoding="async"
                    className="w-[66%] h-auto rotate-[14deg] -ml-6 mb-2.5 object-contain"
                  />
                  <div
                    className="absolute bottom-0 z-20 w-[50%] h-[32%] rounded-t-[3px] rounded-b-xl border-[1.8px] border-[#641623] shadow-sm"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #CBE7EF 0px, #CBE7EF 5px, #FBE79C 5px, #FBE79C 10px)',
                    }}
                  />
                </div>

                {/* Right Mini Golden Sunflower Pot */}
                <div className="flex right-[20%] bottom-[45.3%] w-[16%] h-[25%] absolute items-end justify-center">
                  <img
                    src="/bouquet-cutouts/44296316387391.png"
                    alt="Golden crochet sunflower"
                    width={160}
                    height={210}
                    loading="lazy"
                    decoding="async"
                    className="w-[95%] h-auto mb-3.5 sm:mb-4 rotate-[6deg] object-contain drop-shadow-[0_4px_8px_rgba(100,22,35,0.14)]"
                  />
                  <div className="absolute bottom-0 z-20 w-[50%] h-[30%] rounded-t-[3px] sm:rounded-t-[4px] rounded-b-xl bg-[#F7C9D4] border-[1.8px] sm:border-[2px] border-[#641623] shadow-sm" />
                </div>

                {/* Star Centerpiece: Live Interactive Wrapped Hero Bouquet sitting cleanly inside Cart Window */}
                <div className="absolute left-[38%] sm:left-[39%] bottom-[45.1%] w-[28%] h-[30%] flex items-end justify-center pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => onEnterBouquetBar('All Flowers')}
                    aria-label="Open The Bouquet Bar to customise this bouquet"
                    className="group relative w-full h-full flex items-end justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#641623] rounded-2xl"
                  >
                    <div className="scale-[0.31] sm:scale-[0.42] lg:scale-[0.45] origin-bottom transition-transform duration-300 group-hover:scale-[0.34] sm:group-hover:scale-[0.45] lg:group-hover:scale-[0.48] pointer-events-none">
                      <BouquetCanvas
                        stems={HERO_BOUQUET_STEMS}
                        selectedStemId={null}
                        wrapping={activeWrapping}
                        ribbon={activeRibbon}
                        note={EMPTY_NOTE}
                        encouragement=""
                        canUndo={false}
                        sparkleTick={0}
                        interactive={false}
                        forceWrapped
                        showcase
                      />
                    </div>
                  </button>
                </div>
              </div>

              {/* Layer 2 (Foreground Frame): Transparent Bespoke Knotsnco Flower Cart */}
              <picture className="relative z-20 block w-full h-full pointer-events-none">
                <source srcSet="/stories/byob-flower-cart.webp" type="image/webp" />
                <img
                  src="/stories/byob-flower-cart.png"
                  alt="Illustrated Knotsnco Flower Market Cart displaying crochet bouquets"
                  width={788}
                  height={824}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-contain select-none"
                />
              </picture>
            </div>

            {/* Interactive Wrap Preview Controls below Cart */}
            <div className="mt-1 sm:mt-2 inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2 rounded-full bg-[#FFFEF8]/95 border border-[#641623]/18 shadow-sm">
              <span className="font-['Fredoka'] text-xs sm:text-[13px] font-semibold text-[#641623]">
                Preview wrap:
              </span>
              <div
                role="group"
                aria-label="Preview wrap paper colour"
                className="flex items-center gap-2"
              >
                {WRAP_PREVIEW_PRESETS.map((preset) => {
                  const isSelected = preset.id === activePreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setActivePresetId(preset.id)}
                      aria-label={preset.label}
                      aria-pressed={isSelected}
                      style={{ backgroundColor: preset.swatch }}
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#641623] ${
                        isSelected
                          ? 'border-[#641623] scale-115 shadow-[0_2px_6px_rgba(100,22,35,0.28)]'
                          : 'border-[#641623]/30 hover:scale-105'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-[11px] font-medium text-[#641623]/70 hidden sm:inline">
                · Stems from ₹200
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Editorial Bottom Strip */}
      <div className="w-full bg-[#E3F2F6]/60 border-t border-[#641623]/12 py-3 sm:py-3.5 px-4 text-center">
        <p className="font-['Fredoka'] text-xs sm:text-sm font-medium text-[#641623]/80 tracking-wide">
          Made by hand. Wrapped forever. &#9825;
        </p>
      </div>
    </section>
  );
};
