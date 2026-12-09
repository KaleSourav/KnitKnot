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
      className="bouquet-bar-scope relative w-full flex items-center bg-[#FFF9EB] text-[#3B1820] overflow-hidden py-14 sm:py-20 lg:py-24 border-y border-[#811B2B]/12"
    >
      {/* Right-side Architectural Maroon Checkerboard Accent Field with Crisp Wavy Edge */}
      <div
        aria-hidden="true"
        className="hidden lg:block absolute inset-y-0 right-0 w-[44%] knots-checker-wall"
      >
        {/* Crisp Wavy Cream-to-Checker Edge */}
        <svg
          viewBox="0 0 48 900"
          preserveAspectRatio="none"
          className="absolute inset-y-0 -left-px h-full w-9 text-[#FFF9EB]"
        >
          <path
            d="M0,0 L28,0 C44,75 10,150 28,225 C46,300 10,375 28,450 C46,525 10,600 28,675 C46,750 10,825 28,900 L0,900 Z"
            fill="currentColor"
          />
          <path
            d="M28,0 C44,75 10,150 28,225 C46,300 10,375 28,450 C46,525 10,600 28,675 C46,750 10,825 28,900"
            fill="none"
            stroke="#6B0D22"
            strokeWidth="3"
          />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-t from-[#3B0613]/22 via-transparent to-[#3B0613]/8 pointer-events-none" />
      </div>

      {/* Subtle Warm Sunlit Radial Bloom on Left Studio Field */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-[460px] h-[460px] rounded-full bg-[#FFE98A]/45 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 left-[22%] w-[360px] h-[360px] rounded-full bg-[#F8C2CF]/40 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-2 sm:py-4 lg:py-2">
        <div className="grid lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-center">
          {/* Left Column: Expressive Gen-Z Typography & The Star CTA */}
          <div className="lg:col-span-6 flex flex-col items-start">
            <p className="font-hand text-[22px] sm:text-[28px] text-[#811B2B] leading-none mb-2 sm:mb-3 -rotate-1">
              knotsnco. · the bouquet bar
            </p>

            <h2 className="font-display text-[38px] sm:text-[54px] lg:text-[64px] font-bold text-[#4A0B1B] leading-[0.98] tracking-[-0.025em] text-balance">
              pick stems,
              <br />
              wrap pretty,
              <br />
              <span className="relative inline-block mt-1">
                <span
                  aria-hidden="true"
                  className="absolute -inset-x-2 bottom-1 sm:bottom-1.5 h-[42%] bg-[#FFE24A] -rotate-[1.2deg] rounded-sm"
                />
                <span
                  style={{ fontFamily: 'var(--font-editorial)' }}
                  className="relative italic font-bold text-[#6B0D22]"
                >
                  gift forever.
                </span>
              </span>
            </h2>

            <p className="mt-4 sm:mt-6 text-[14.5px] sm:text-[17px] text-[#5E3841] leading-relaxed max-w-[44ch] pr-2">
              Build a handmade crochet bouquet that never wilts — choose your
              favourite yarn blooms, pick a glossy wrap &amp; satin bow, and
              tuck in a handwritten note.
            </p>

            {/* Primary Dominant Focal CTA */}
            <div className="mt-6 sm:mt-9 flex flex-col items-start gap-3.5 sm:gap-4">
              <button
                type="button"
                onClick={() => onEnterBouquetBar('All Flowers')}
                className="group relative inline-flex items-center gap-3.5 pl-6 sm:pl-8 pr-2.5 sm:pr-3.5 py-2.5 sm:py-3.5 rounded-full bg-[#6B0D22] text-[#FFFEF8] border-2 border-[#360612] shadow-[6px_6px_0_#FFE24A] hover:bg-[#84142E] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[9px_9px_0_#FFE24A] active:translate-x-1 active:translate-y-1 active:shadow-[2px_2px_0_#FFE24A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6B0D22] transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span className="font-display text-[17px] sm:text-[21px] font-bold tracking-[-0.01em]">
                  Let&apos;s Make a Bouquet
                </span>
                <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#FFE24A] text-[#4A0B1B] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-rotate-6">
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.6} />
                </span>
              </button>

              <p className="text-xs sm:text-[13px] font-semibold text-[#704952] tracking-wide text-balance">
                61 crochet blooms · complimentary wrap &amp; satin bow · handmade
              </p>
            </div>
          </div>

          {/* Right Column: Tilted Editorial Polaroid Bouquet Showcase */}
          <div className="lg:col-span-6 flex items-center justify-center lg:justify-end">
            <div className="relative w-full max-w-[330px] sm:max-w-[436px]">
              {/* Back Graphic Butter-Yellow Sticker Card Offset */}
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[28px] bg-[#FFE24A] border-2 border-[#4A0B1B]/22 -rotate-[3.2deg] translate-y-2 shadow-[0_18px_36px_rgba(74,11,27,0.16)]"
              />

              {/* Main Editorial Polaroid Frame */}
              <div className="relative rounded-[28px] bg-[#FFFEF9] border-2 border-[#4A0B1B]/18 p-3.5 sm:p-5 shadow-[0_24px_52px_rgba(59,10,22,0.2)] rotate-[1.4deg] hover:rotate-0 transition-transform duration-300">
                {/* Inner Sunlit Stage Displaying the Real Wrapped Bouquet */}
                <div className="relative rounded-[20px] bg-gradient-to-b from-[#FFF4D1]/70 via-[#FFFDF6] to-[#FDE8EE]/55 border border-[#811B2B]/10 py-2 sm:py-3 flex items-center justify-center overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onEnterBouquetBar('All Flowers')}
                    aria-label="Open The Bouquet Bar to build this bouquet"
                    className="w-full flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#811B2B] rounded-[18px]"
                  >
                    <div className="scale-[0.76] sm:scale-[0.88] -my-8 sm:-my-5 pointer-events-none">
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

                {/* Polaroid Bottom Margin: Handwritten Caption + Interactive Wrap Vibe Switcher */}
                <div className="mt-3 sm:mt-3.5 px-1.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-hand text-[22px] sm:text-[26px] font-bold text-[#6B0D22] leading-none">
                      wrapped with love
                    </p>
                    <p className="text-[11px] font-semibold text-[#704952] mt-1 tabular-nums">
                      Custom stems from ₹200
                    </p>
                  </div>

                  {/* Interactive Wrap Paper Preview Swatches */}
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
                          className={`w-7 h-7 rounded-full border-2 transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B0D22] ${
                            isSelected
                              ? 'border-[#6B0D22] scale-115 shadow-[0_2px_6px_rgba(107,13,34,0.3)]'
                              : 'border-[#6B0D22]/25 hover:scale-105'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
