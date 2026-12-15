import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { FlowerCategory } from '../types/bouquet';

interface BouquetBarSectionProps {
  onEnterBouquetBar: (
    initialCategory?: 'All Flowers' | FlowerCategory,
    seedItemIds?: string[]
  ) => void;
}

export const BouquetBarSection: React.FC<BouquetBarSectionProps> = ({ onEnterBouquetBar }) => {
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
