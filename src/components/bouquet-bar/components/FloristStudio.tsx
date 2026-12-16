import React, { useId, useMemo, useReducer, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  PenTool,
  X,
} from 'lucide-react';
import {
  CATALOG_MAP,
  CHARACTER_CATALOG,
  FILLER_CATALOG,
  FLOWER_CATALOG,
  NOTE_CARD_STYLES,
  RIBBON_MAP,
  WRAPPING_MAP,
} from '../data/catalog';
import { useStudioDrag } from '../hooks/useStudioDrag';
import {
  addBouquetToCart,
  type AddBouquetToCartResult,
} from '../services/shopifyCart';
import type {
  BouquetNote,
  BouquetState,
  CartBouquetEntry,
  CatalogItem,
  CatalogSection,
  FlowerCategory,
  PriceMismatchWarning,
} from '../types/bouquet';
import {
  bouquetReducer,
  calculateBouquetReceipt,
  createInitialBouquetState,
  getFloristEncouragement,
  validateBouquetForCheckout,
} from '../utils/bouquetLogic';
import { BouquetCanvas } from './BouquetCanvas';
import { BouquetSummary } from './BouquetSummary';
import { PhotorealNoteCardArt, RibbonBowArt } from './BouquetWrapperArt';
import { CashRegister } from './CashRegister';
import { CrochetStemArt } from './CrochetStemArt';
import { FlowerCategoryFilter } from './FlowerCategoryFilter';
import { FlowerProductCard } from './FlowerProductCard';
import { MessageCardEditor } from './MessageCardEditor';
import { PriceReceipt } from './PriceReceipt';
import { RibbonSelector } from './RibbonSelector';
import { WrappingSelector } from './WrappingSelector';

interface FloristStudioProps {
  initialCategory?: 'All Flowers' | FlowerCategory;
  /** Optional catalogue item ids used to pre-seed a starter bouquet in the builder. */
  initialSeedItemIds?: string[];
  cartCount: number;
  onBouquetAddedToCart: (entry: CartBouquetEntry) => void;
  submitBouquetToCart?: (state: BouquetState) => Promise<AddBouquetToCartResult>;
  onOpenCart: () => void;
  onBackHome: () => void;
}

type CounterToolTab = 'ribbon' | 'wrapping' | 'note';

const SIGN_COPY: Record<
  CatalogSection,
  {
    prefix?: string;
    scriptWord: string;
    suffix: string;
    modalTitle: string;
    subtitle: string;
  }
> = {
  flowers: {
    scriptWord: 'the',
    suffix: 'bouquet bar',
    modalTitle: 'The Bouquet Bar',
    subtitle: 'handcrafted crochet blooms',
  },
  fillers: {
    prefix: 'add',
    scriptWord: 'a little',
    suffix: 'extra',
    modalTitle: 'Add a Little Extra',
    subtitle: 'leaves, baby’s breath & sticks',
  },
  characters: {
    prefix: 'cute',
    scriptWord: 'little',
    suffix: 'companions',
    modalTitle: 'Cute Little Companions',
    subtitle: 'handmade crochet friends',
  },
};

/**
 * Oak boutique wall sign — a tactile framed board suspended from a braided yarn
 * cord and brass nail, holding the Knotsnco mascot stamp, brand wordmark logo
 * and signature font pairing. Built entirely from gradients + inline SVG.
 */
const OakWallSign: React.FC<{
  sign: (typeof SIGN_COPY)[CatalogSection];
  compact?: boolean;
}> = ({ sign, compact = false }) => (
  <div
    aria-hidden="true"
    className={`absolute left-[34.8%] top-[7.8%] w-[30.0%] h-[30.2%] pointer-events-none select-none ${
      compact ? 'px-1.5 pt-1 pb-2 sm:px-2.5 sm:pb-3' : 'px-[1.1%] pt-[0.6%] pb-[1.7%]'
    }`}
  >
    {/* Hanging board assembly, gently tilted for a handmade feel */}
    <div
      className={`relative w-full h-full -rotate-[1.3deg] ${
        compact
          ? 'drop-shadow-[0_7px_9px_rgba(60,34,12,0.34)]'
          : 'drop-shadow-[0_13px_15px_rgba(60,34,12,0.4)]'
      }`}
    >
      {/* Braided yarn cord + brass nail suspending the board above the frame */}
      <svg
        viewBox="0 0 240 30"
        className="absolute bottom-full left-1/2 -translate-x-1/2 mb-[-4px] w-[58%] h-auto overflow-visible"
        aria-hidden="true"
      >
        <path d="M120 6 L16 27" stroke="#641623" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M120 6 L224 27" stroke="#641623" strokeWidth="2.6" strokeLinecap="round" />
        <path
          d="M120 6 L16 27"
          stroke="#C61E3B"
          strokeWidth="1"
          strokeLinecap="round"
          strokeDasharray="2.5 4"
          opacity="0.55"
        />
        <path
          d="M120 6 L224 27"
          stroke="#C61E3B"
          strokeWidth="1"
          strokeLinecap="round"
          strokeDasharray="2.5 4"
          opacity="0.55"
        />
        <circle cx="120" cy="5" r="5" fill="#E7C56B" stroke="#6B4E12" strokeWidth="1.6" />
        <circle cx="118.4" cy="3.5" r="1.4" fill="#FFF6D8" opacity="0.9" />
      </svg>

      {/* Two-tone stained-oak frame with cream bead + brass corner screws */}
      <div className="relative w-full h-full rounded-[14px] p-[2%] bg-[linear-gradient(145deg,#D8A566_0%,#B0733C_44%,#7C4B22_100%)] shadow-[inset_0_1px_0_rgba(255,240,214,0.75),inset_0_-2px_3px_rgba(60,34,12,0.45)]">
        <span className="absolute left-[2.2%] top-[3.2%] w-[7px] h-[7px] rounded-full bg-[#E7C56B] shadow-[inset_0_0_0_1px_rgba(107,78,18,0.7)]" />
        <span className="absolute right-[2.2%] top-[3.2%] w-[7px] h-[7px] rounded-full bg-[#E7C56B] shadow-[inset_0_0_0_1px_rgba(107,78,18,0.7)]" />
        <span className="absolute left-[2.2%] bottom-[3.2%] w-[7px] h-[7px] rounded-full bg-[#E7C56B] shadow-[inset_0_0_0_1px_rgba(107,78,18,0.7)]" />
        <span className="absolute right-[2.2%] bottom-[3.2%] w-[7px] h-[7px] rounded-full bg-[#E7C56B] shadow-[inset_0_0_0_1px_rgba(107,78,18,0.7)]" />

        {/* Cream bead line separating the frame from the poster */}
        <div className="absolute inset-[2%] rounded-[11px] ring-[1.5px] ring-[#F6E3BE]/70 pointer-events-none" />

        {/* Cream poster inlay with a crochet-lace + stitched border */}
        <div className="relative w-full h-full rounded-[9px] bg-[#FFFDF7] p-[5px] shadow-[inset_0_3px_9px_rgba(120,84,42,0.22)]">
          <div className="w-full h-full rounded-[7px] border-2 border-dotted border-[#EBB9C8] p-[2px]">
            <div
              className={`w-full h-full rounded-[6px] border border-dashed border-[#811B2B]/25 flex items-center justify-center ${
                compact ? 'px-2 py-1 gap-2 sm:px-3 sm:gap-3' : 'px-[2.6%] py-[1.2%] gap-[3.5%]'
              }`}
            >
              {/* Left Atelier Sticker: Official Knotsnco Flower Mascot Stamp */}
              <div className="relative shrink-0 flex flex-col items-center -rotate-[5deg]">
                {/* Soft butter-yellow halo stamp backing */}
                <span
                  className={`absolute -inset-1 rounded-full bg-[#FFE24A]/65 blur-[0.5px] border border-[#811B2B]/15`}
                />
                <img
                  src="/favicon.png"
                  alt=""
                  draggable={false}
                  className={`relative rounded-full shadow-[0_3px_8px_rgba(100,22,35,0.22)] ring-2 ring-[#FFFEF8] object-contain ${
                    compact
                      ? 'w-[44px] h-[44px] sm:w-[60px] sm:h-[60px]'
                      : 'w-[clamp(52px,5.5vw,82px)] h-[clamp(52px,5.5vw,82px)]'
                  }`}
                />
                <span
                  className={`relative -mt-1.5 px-1.5 py-[1px] rounded-full bg-[#641623] text-[#FFF8E8] font-ui font-bold tracking-wider uppercase shadow-xs whitespace-nowrap ${
                    compact ? 'text-[6px] sm:text-[7px]' : 'text-[clamp(6.5px,0.58vw,8.5px)]'
                  }`}
                >
                  made w/ love
                </span>
              </div>

              {/* Right Editorial Stack: Knotsnco Logo + Brand Font Title + Subtitle */}
              <div className="flex flex-col items-center justify-center text-center min-w-0">
                <img
                  src="/logo-knotsnco.png"
                  alt=""
                  draggable={false}
                  className={
                    compact
                      ? 'h-[14px] sm:h-[20px] w-auto object-contain drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]'
                      : 'h-[clamp(16px,1.85vw,27px)] w-auto object-contain drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]'
                  }
                />

                {/* Crochet-flower divider */}
                <svg
                  viewBox="0 0 60 12"
                  fill="none"
                  aria-hidden="true"
                  className={
                    compact
                      ? 'h-[7px] sm:h-[9px] w-auto my-0.5 sm:my-1'
                      : 'h-[clamp(8px,0.72vw,11px)] w-auto my-[clamp(3px,0.4vw,6px)]'
                  }
                >
                  <line x1="2" y1="6" x2="19" y2="6" stroke="#641623" strokeWidth="1.1" strokeLinecap="round" opacity="0.32" />
                  <line x1="41" y1="6" x2="58" y2="6" stroke="#641623" strokeWidth="1.1" strokeLinecap="round" opacity="0.32" />
                  <circle cx="30" cy="2.6" r="2.3" fill="#F2A9BE" />
                  <circle cx="33.4" cy="6" r="2.3" fill="#F2A9BE" />
                  <circle cx="30" cy="9.4" r="2.3" fill="#F2A9BE" />
                  <circle cx="26.6" cy="6" r="2.3" fill="#F2A9BE" />
                  <circle cx="30" cy="6" r="1.7" fill="#FFE24A" />
                </svg>

                <p
                  className={`font-ui font-bold text-[#641623] tracking-tight leading-[1.04] whitespace-nowrap ${
                    compact
                      ? 'text-[13px] sm:text-[18px]'
                      : 'text-[clamp(14px,1.62vw,23px)]'
                  }`}
                >
                  {sign.prefix ? <span>{sign.prefix} </span> : null}
                  <span className="relative inline-block mr-1">
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-[10%] h-[38%] bg-[#FFE24A]/75 -rotate-1 rounded-[2px]"
                    />
                    <span className="relative font-handwritten font-normal text-[1.22em] text-[#811B2B] lowercase inline-block -rotate-2">
                      {sign.scriptWord}
                    </span>
                  </span>
                  <span>{sign.suffix}</span>
                </p>

                <span
                  className={`font-ui font-semibold text-[#641623]/80 lowercase tracking-wide whitespace-nowrap ${
                    compact
                      ? 'mt-0.5 text-[7.5px] sm:text-[9.5px]'
                      : 'mt-[clamp(2px,0.3vw,5px)] text-[clamp(8.5px,0.76vw,11.5px)]'
                  }`}
                >
                  {sign.subtitle}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Crochet flower corsage pinned over the bottom of the frame */}
      <svg
        viewBox="0 0 52 46"
        aria-hidden="true"
        className="absolute left-1/2 -translate-x-1/2 -bottom-[11%] w-[12%] h-auto overflow-visible drop-shadow-[0_2px_2px_rgba(60,34,12,0.28)]"
      >
        <path d="M26 30 C18 27 14 19 16 10 C23 13 26 21 26 30 Z" fill="#8FB06B" />
        <path d="M26 30 C34 27 38 19 36 10 C29 13 26 21 26 30 Z" fill="#A6C684" />
        <circle cx="26" cy="20" r="4.4" fill="#F2A9BE" />
        <circle cx="31.2" cy="25" r="4.4" fill="#F7BCCB" />
        <circle cx="26" cy="30" r="4.4" fill="#F2A9BE" />
        <circle cx="20.8" cy="25" r="4.4" fill="#F7BCCB" />
        <circle cx="26" cy="25" r="3.1" fill="#FFE24A" />
        <circle cx="26" cy="25" r="1.3" fill="#E8A100" opacity="0.75" />
      </svg>
    </div>
  </div>
);

/* ---------------------------------------------------------------------------
   Studio decorations — hand-built with CSS gradients + inline SVG only
   (no image assets) to dress the flat cream Bouquet Bar plane.
   --------------------------------------------------------------------------- */

const DoodleSparkle: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M12 1.4c.72 5.2 1.96 7.44 7.16 8.16-5.2.72-6.44 2.96-7.16 8.16-.72-5.2-1.96-7.44-7.16-8.16 5.2-.72 6.44-2.96 7.16-8.16Z" />
    <path
      d="M19.9 14.9c.34 2.1.86 3 2.96 3.36-2.1.34-2.62 1.26-2.96 3.36-.34-2.1-.86-3-2.96-3.36 2.1-.34 2.62-1.26 2.96-3.36Z"
      opacity="0.65"
    />
  </svg>
);

const DoodleSprig: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M7.5 42.5C17 37 31 25.5 40.5 6" />
    <path d="M18.5 30.5C10 31 5.5 26.5 4.5 18c8.5-.5 13 3.5 14 12.5Z" />
    <path d="M28 18.5c.5-8 4.5-12.5 13-13-1 8-5 12.5-13 13Z" />
    <path d="M13 37.5C5 39 .5 35 .5 26.5c8-1.5 12.5 2 12.5 11Z" opacity="0.75" />
  </svg>
);

const DoodleBloom: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth={1.7} {...props}>
    {[0, 60, 120, 180, 240, 300].map((angle) => (
      <ellipse
        key={angle}
        cx="20"
        cy="11.6"
        rx="4.5"
        ry="7.4"
        transform={`rotate(${angle} 20 20)`}
      />
    ))}
    <circle cx="20" cy="20" r="3.1" fill="currentColor" stroke="none" opacity="0.5" />
  </svg>
);

const DoodleBow: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    viewBox="0 0 64 44"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M32 14.5C27.4 8.1 20.6 5 15.4 7.4c-5 2.3-5.6 9.4-1.3 14.3C17.8 26.5 25.6 26 32 20" />
    <path d="M32 14.5C36.6 8.1 43.4 5 48.6 7.4c5 2.3 5.6 9.4 1.3 14.3C46.2 26.5 38.4 26 32 20" />
    <circle cx="32" cy="17.4" r="2.7" fill="currentColor" stroke="none" />
    <path d="M29.6 20.4 24.6 34M34.4 20.4l5 13.6" />
  </svg>
);

const DoodleYarn: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    viewBox="0 0 44 44"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.7}
    strokeLinecap="round"
    {...props}
  >
    <circle cx="20" cy="21" r="13.6" />
    <path d="M8.8 13.8C17.6 16.8 28.8 15.6 33.2 11.4" />
    <path d="M7.2 25.4C15.6 21.4 28.4 20 33.6 24.2" />
    <path d="M15.6 34.2C13 26.2 15.8 15.6 23 10.4" />
    <path d="M33.6 24.2c2.6 3 4.4 6 5.4 9.2" />
  </svg>
);

const StudioDecor: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const stripeW = compact ? 46 : 92;
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Soft pastel vertical stripes (kept light so content still leads) */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `repeating-linear-gradient(90deg, rgba(214,231,245,0.42) 0px, rgba(214,231,245,0.42) ${stripeW}px, rgba(255,246,206,0.42) ${stripeW}px, rgba(255,246,206,0.42) ${
            stripeW * 2
          }px)`,
          maskImage:
            'linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, #000 26%, #000 68%, rgba(0,0,0,0.5) 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, #000 26%, #000 68%, rgba(0,0,0,0.5) 100%)',
        }}
      />

      {/* Warm layered colour wash */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 58% 46% at 13% 10%, rgba(242,195,206,0.26) 0%, rgba(242,195,206,0) 62%),' +
            'radial-gradient(ellipse 50% 40% at 89% 15%, rgba(255,226,59,0.16) 0%, rgba(255,226,59,0) 60%),' +
            'radial-gradient(ellipse 68% 48% at 52% 112%, rgba(238,141,165,0.2) 0%, rgba(238,141,165,0) 64%)',
        }}
      />

      {/* Counter-floor grounding shade so the stations below don't float */}
      <div
        className="absolute inset-x-0 bottom-0 h-[26%]"
        style={{
          background:
            'linear-gradient(to top, rgba(74,42,16,0.12) 0%, rgba(74,42,16,0) 100%)',
        }}
      />

      {compact ? (
        <>
          <DoodleSparkle className="absolute left-[7%] top-[5%] w-[18px] text-[#C61E3B] opacity-40" />
          <DoodleSparkle className="absolute right-[11%] top-[4%] w-[13px] text-[#811B2B] opacity-30" />
          <DoodleSprig className="absolute right-[2.5%] top-[10%] w-[44px] h-auto -rotate-[8deg] text-[#811B2B] opacity-[0.18]" />
          <DoodleBloom className="absolute left-[5%] bottom-[23%] w-[38px] h-auto -rotate-[6deg] text-[#811B2B] opacity-[0.18]" />
          <DoodleYarn className="absolute right-[6%] bottom-[25%] w-[40px] h-auto rotate-[8deg] text-[#641623] opacity-[0.16]" />
        </>
      ) : (
        <>
          <DoodleSprig className="absolute left-[2.6%] top-[9.5%] w-[clamp(46px,4.6vw,72px)] h-auto -rotate-[14deg] text-[#811B2B] opacity-[0.22]" />
          <DoodleSparkle className="absolute left-[9.6%] top-[6.2%] w-[clamp(14px,1.35vw,22px)] text-[#C61E3B] opacity-40" />
          <DoodleSparkle className="absolute left-[6.4%] top-[24%] w-[clamp(10px,0.95vw,15px)] text-[#EE8DA5] opacity-60" />

          <DoodleBow className="absolute right-[4.2%] top-[10.5%] w-[clamp(52px,5.4vw,84px)] h-auto rotate-[6deg] text-[#C61E3B] opacity-35" />
          <DoodleSparkle className="absolute right-[13%] top-[7.2%] w-[clamp(13px,1.2vw,19px)] text-[#811B2B] opacity-30" />

          <DoodleYarn className="absolute left-[1.3%] top-[43%] w-[clamp(40px,4vw,64px)] h-auto -rotate-[8deg] text-[#641623] opacity-[0.18]" />
          <DoodleBloom className="absolute right-[1.4%] top-[41%] w-[clamp(36px,3.6vw,58px)] h-auto rotate-[10deg] text-[#811B2B] opacity-[0.2]" />

          <DoodleSparkle className="absolute left-[24%] bottom-[12%] w-[clamp(16px,1.5vw,24px)] text-[#C61E3B] opacity-40" />
          <DoodleSprig className="absolute left-[1%] bottom-[8%] w-[clamp(38px,3.6vw,58px)] h-auto rotate-[190deg] text-[#811B2B] opacity-[0.16]" />
        </>
      )}
    </div>
  );
};

/* ---------------------------------------------------------------------------
   DisplayTable — the polished stained-oak counter the flower crates rest on.
   Layered CSS gradients build a 3D plank (lit top lip, woodgrain fascia and a
   soft floor shadow) so the crates read as sitting on a real shelf.
   --------------------------------------------------------------------------- */
const DisplayTable: React.FC<{ className?: string; compact?: boolean }> = ({
  className = '',
  compact = false,
}) => (
  <div
    aria-hidden="true"
    className={`absolute inset-x-0 z-0 pointer-events-none ${className}`}
  >
    {/* Lit top lip of the plank */}
    <div
      className={`relative rounded-[5px] bg-gradient-to-b from-[#FFF9EC] via-[#F3E2C4] to-[#E1C79B] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(150,110,60,0.30),0_2px_4px_rgba(120,84,42,0.24)] ${
        compact ? 'h-[9px]' : 'h-[11px]'
      }`}
    />

    {/* Front fascia with stained-oak woodgrain + maroon stitch inlay */}
    <div
      className={`relative overflow-hidden rounded-b-[10px] bg-gradient-to-b from-[#E8D0A8] via-[#D7BA8B] to-[#BF9D6C] shadow-[inset_0_1px_0_rgba(255,246,224,0.55),0_22px_30px_-14px_rgba(74,42,16,0.5)] ${
        compact ? 'h-[28px]' : 'h-[38px]'
      }`}
    >
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(120,84,42,0.16) 0px, rgba(120,84,42,0.16) 1.5px, rgba(120,84,42,0) 1.5px, rgba(120,84,42,0) 15px)',
        }}
      />
      <div className="absolute inset-x-0 top-0 h-[2px] bg-[#811B2B]/22" />
      <div className="absolute inset-x-0 bottom-0 h-[7px] bg-gradient-to-t from-[rgba(74,42,16,0.3)] to-transparent" />
    </div>

    {/* Soft contact shadow cast on the floor beneath the plank */}
    <div className="-mt-[3px] mx-auto h-[18px] w-[97%] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(74,42,16,0.3)_0%,rgba(74,42,16,0)_72%)] blur-[2px]" />
  </div>
);

const COUNTER_STICKER_COPY: Record<CounterToolTab, { line1: string; line2: string }> = {
  ribbon: { line1: 'The finishing', line2: 'touch.' },
  wrapping: { line1: 'Let’s dress', line2: 'it up!' },
  note: { line1: 'Make it', line2: 'personal.' },
};

const CloudStandeeSign: React.FC<{
  line1: string;
  line2: string;
  compact?: boolean;
}> = ({ line1, line2, compact = false }) => {
  const uid = useId();
  const cardGradId = `cloudStandeeCard-${uid}`;
  const footGradId = `standeeFootGloss-${uid}`;

  return (
    <div className="relative mb-0.5 -rotate-[2.6deg] select-none pointer-events-none">
      <div
        className={`relative flex items-center justify-center ${
          compact
            ? 'w-[122px] h-[56px] sm:w-[138px] sm:h-[64px]'
            : 'w-[150px] h-[70px] xl:w-[166px] xl:h-[78px]'
        }`}
      >
        <svg
          viewBox="0 0 220 108"
          className="absolute inset-0 w-full h-full overflow-visible drop-shadow-[0_9px_14px_rgba(30,6,14,0.44)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={cardGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFEF9" />
              <stop offset="68%" stopColor="#FBF3E4" />
              <stop offset="100%" stopColor="#EFE1CA" />
            </linearGradient>
            <linearGradient id={footGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FF6B35" />
              <stop offset="52%" stopColor="#E6390F" />
              <stop offset="100%" stopColor="#9B180B" />
            </linearGradient>
          </defs>
          <ellipse cx="53" cy="103" rx="14" ry="3.5" fill="rgba(42,8,18,0.28)" />
          <ellipse cx="167" cy="103" rx="14" ry="3.5" fill="rgba(42,8,18,0.28)" />
          <path
            d="M52 84 C47 93, 39 99, 44 103 C50 107, 62 103, 64 94 L66 84 Z"
            fill={`url(#${footGradId})`}
            stroke="#8F160A"
            strokeWidth="2"
          />
          <path
            d="M51 92 C48 96, 46 99, 49 100"
            fill="none"
            stroke="rgba(255,235,215,0.65)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M168 84 C173 93, 181 99, 176 103 C170 107, 158 103, 156 94 L154 84 Z"
            fill={`url(#${footGradId})`}
            stroke="#8F160A"
            strokeWidth="2"
          />
          <path
            d="M169 92 C172 96, 174 99, 171 100"
            fill="none"
            stroke="rgba(255,235,215,0.65)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M28 27 C34 13, 56 11, 70 17 C82 7, 108 6, 122 15 C138 7, 166 10, 176 22 C194 21, 208 35, 204 51 C212 67, 198 87, 178 86 C166 97, 140 97, 126 89 C110 98, 84 97, 72 88 C54 95, 28 89, 22 73 C8 65, 8 39, 28 27 Z"
            fill="#DFCBB0"
          />
          <path
            d="M28 24 C34 10, 56 8, 70 14 C82 4, 108 3, 122 12 C138 4, 166 7, 176 19 C194 18, 208 32, 204 48 C212 64, 198 84, 178 83 C166 94, 140 94, 126 86 C110 95, 84 94, 72 85 C54 92, 28 86, 22 70 C8 62, 8 36, 28 24 Z"
            fill={`url(#${cardGradId})`}
            stroke="#E2D2BC"
            strokeWidth="2.2"
          />
        </svg>
        <p
          className={`relative z-10 -mt-1.5 font-script font-bold leading-[1.02] text-[#8B0822] drop-shadow-[0_1px_0_rgba(255,255,255,0.8)] tracking-tight text-center ${
            compact
              ? 'text-[12.5px] sm:text-[14px]'
              : 'text-[clamp(14px,1.25vw,18px)]'
          }`}
        >
          {line1}
          <br />
          {line2}
        </p>
      </div>
    </div>
  );
};

export const FloristStudio: React.FC<FloristStudioProps> = ({
  initialCategory = 'All Flowers',
  initialSeedItemIds,
  cartCount,
  onBouquetAddedToCart,
  submitBouquetToCart,
  onOpenCart,
  onBackHome,
}) => {
  const [state, dispatch] = useReducer(
    bouquetReducer,
    initialSeedItemIds,
    (seed) => createInitialBouquetState(seed ?? [])
  );

  // Shelf & Filter State
  const [activeSection, setActiveSection] = useState<CatalogSection>('flowers');
  const [activeCategory, setActiveCategory] = useState<'All Flowers' | FlowerCategory>(
    initialCategory
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [allCatalogModalOpen, setAllCatalogModalOpen] = useState(false);

  // Studio Counter UI State
  const [counterTab, setCounterTab] = useState<CounterToolTab>('ribbon');
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [sparkleTick, setSparkleTick] = useState(0);

  // Final Full-Screen Summary & Cart Addition State
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [addedEntry, setAddedEntry] = useState<CartBouquetEntry | null>(null);
  const [priceMismatches, setPriceMismatches] = useState<PriceMismatchWarning[]>([]);
  const [cartError, setCartError] = useState<string | null>(null);

  const desktopShelfRef = useRef<HTMLDivElement | null>(null);
  const mobileShelfRef = useRef<HTMLDivElement | null>(null);

  const wrapping = WRAPPING_MAP[state.wrappingId];
  const ribbon = state.ribbonId ? RIBBON_MAP[state.ribbonId] ?? null : null;

  const receipt = useMemo(
    () => calculateBouquetReceipt(state.stems, CATALOG_MAP, wrapping, ribbon),
    [state.stems, wrapping, ribbon]
  );

  const itemCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const stem of state.stems) {
      counts[stem.itemId] = (counts[stem.itemId] ?? 0) + 1;
    }
    return counts;
  }, [state.stems]);

  const filteredShelfItems = useMemo(() => {
    const baseList =
      activeSection === 'flowers'
        ? FLOWER_CATALOG
        : activeSection === 'fillers'
        ? FILLER_CATALOG
        : CHARACTER_CATALOG;

    const byCategory =
      activeSection === 'flowers' && activeCategory !== 'All Flowers'
        ? baseList.filter((item) => item.category === activeCategory)
        : baseList;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return byCategory;
    return byCategory.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.colorLabel.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [activeSection, activeCategory, searchQuery]);

  const encouragement = getFloristEncouragement(
    receipt.flowerCount,
    receipt.totalStemCount,
    Boolean(ribbon),
    state.note.hasContent
  );

  const scrollShelfTrack = (
    ref: React.RefObject<HTMLDivElement | null>,
    direction: 'left' | 'right'
  ) => {
    const el = ref.current;
    if (!el) return;
    const distance = Math.max(240, el.clientWidth * 0.72);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const handleAddItem = (item: CatalogItem, dropOverride?: { x: number; y: number }) => {
    setValidationError(null);
    dispatch({ type: 'ADD_STEM', item, dropOverride });
    setSparkleTick((t) => t + 1);
  };

  const handleDecrementItem = (itemId: string) => {
    dispatch({ type: 'REMOVE_LAST_BY_ITEM', itemId });
  };

  const handleDropCatalogItem = (
    itemId: string,
    dropCoords: { x: number; y: number }
  ) => {
    const item = CATALOG_MAP[itemId];
    if (!item) return;
    handleAddItem(item, dropCoords);
  };

  // Unified Pointer + Touch Drag-and-Drop Engine (works seamlessly on Mobile Touch AND Desktop Mouse)
  const { activeDrag, startPointerDrag, shouldSuppressClick } = useStudioDrag({
    onDropItem: (item, coords) => handleAddItem(item, coords),
    onDropRibbon: (ribbonId) => dispatch({ type: 'SET_RIBBON', ribbonId }),
  });

  const handleOpenSummary = () => {
    const check = validateBouquetForCheckout(state);
    if (!check.valid) {
      setValidationError(check.error ?? 'Please select at least one flower.');
      return;
    }
    setValidationError(null);
    setAddedEntry(null);
    setCartError(null);
    setPriceMismatches([]);
    setSummaryOpen(true);
  };

  const handleConfirmAddToCart = async () => {
    setIsAddingToCart(true);
    setCartError(null);
    try {
      const submitter = submitBouquetToCart ?? addBouquetToCart;
      const result = await submitter(state);
      if (!result.ok || !result.entry) {
        setCartError(result.error ?? 'Could not add bouquet to cart.');
        return;
      }

      setAddedEntry(result.entry);
      setPriceMismatches(result.priceMismatches ?? []);
      onBouquetAddedToCart(result.entry);
    } catch (err) {
      setCartError(
        err instanceof Error ? err.message : 'Could not add bouquet to cart.'
      );
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleStartAgain = () => {
    dispatch({ type: 'RESET' });
    setSummaryOpen(false);
    setAddedEntry(null);
    setValidationError(null);
  };

  const handleSaveNote = (note: BouquetNote) => {
    dispatch({ type: 'SET_NOTE', note });
  };

  const handleQuickSelectCardStyle = (styleId: string) => {
    if (!state.note.hasContent) {
      dispatch({
        type: 'SET_NOTE',
        note: { ...state.note, cardStyleId: styleId },
      });
    }
    setNoteModalOpen(true);
  };

  const signCopy = SIGN_COPY[activeSection];
  const stickerCopy = COUNTER_STICKER_COPY[counterTab];

  const bouquetCanvasSharedProps = {
    stems: state.stems,
    selectedStemId: state.selectedStemId,
    wrapping,
    ribbon,
    note: state.note,
    encouragement,
    canUndo: state.history.length > 0,
    sparkleTick,
    studioCounter: true,
    externalDragOver: Boolean(activeDrag?.overBouquet),
    onSelectStem: (id: string | null) =>
      dispatch({ type: 'SELECT_STEM', instanceId: id }),
    onMoveStem: (id: string, x: number, y: number, recordHistory: boolean) =>
      dispatch({
        type: 'UPDATE_STEM',
        instanceId: id,
        patch: { x, y },
        recordHistory,
      }),
    onRotateStem: (id: string, delta: number) => {
      const target = state.stems.find((s) => s.instanceId === id);
      if (!target) return;
      dispatch({
        type: 'UPDATE_STEM',
        instanceId: id,
        patch: { rotation: target.rotation + delta },
        recordHistory: true,
      });
    },
    onScaleStem: (id: string, delta: number) => {
      const target = state.stems.find((s) => s.instanceId === id);
      if (!target) return;
      dispatch({
        type: 'UPDATE_STEM',
        instanceId: id,
        patch: { scale: target.scale + delta },
        recordHistory: true,
      });
    },
    onBringForward: (id: string) =>
      dispatch({ type: 'BRING_FORWARD', instanceId: id }),
    onSendBackward: (id: string) =>
      dispatch({ type: 'SEND_BACKWARD', instanceId: id }),
    onRemoveStem: (id: string) =>
      dispatch({ type: 'REMOVE_STEM', instanceId: id }),
    onDropCatalogItem: handleDropCatalogItem,
    onDropRibbon: (ribbonId: string) =>
      dispatch({ type: 'SET_RIBBON', ribbonId }),
    onUndo: () => dispatch({ type: 'UNDO' }),
    onReset: () => dispatch({ type: 'RESET' }),
    onEditNote: () => setNoteModalOpen(true),
  };

  const renderFinishingTouchContent = (compact = false) => (
    <>
      <div
        className={`w-full flex flex-col items-center justify-end ${
          compact ? 'min-h-[118px]' : 'min-h-[78px] xl:min-h-[86px]'
        }`}
      >
        {counterTab === 'ribbon' && (
          <RibbonSelector
            selectedRibbonId={state.ribbonId}
            onSelect={(id) => dispatch({ type: 'SET_RIBBON', ribbonId: id })}
            studioCounter
            onPointerDragStart={(e, r) =>
              startPointerDrag(e, { kind: 'ribbon', ribbon: r }, { allowHorizontalScroll: false })
            }
            shouldSuppressClick={shouldSuppressClick}
          />
        )}

        {counterTab === 'wrapping' && (
          <WrappingSelector
            selectedWrappingId={state.wrappingId}
            onSelect={(id) =>
              dispatch({ type: 'SET_WRAPPING', wrappingId: id })
            }
            studioCounter
          />
        )}

        {counterTab === 'note' && (
          <div className="w-full flex flex-col items-center">
            <div
              className={`w-full ${
                compact
                  ? 'grid grid-cols-2 gap-1.5'
                  : 'flex items-end justify-center gap-1.5'
              }`}
            >
              {NOTE_CARD_STYLES.map((style, idx) => {
                const active =
                  state.note.cardStyleId === style.id && state.note.hasContent;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => handleQuickSelectCardStyle(style.id)}
                    className={`group flex flex-col items-center cursor-pointer transition-transform hover:-translate-y-1 flex-1 min-w-0 ${
                      idx % 2 === 0 ? '-rotate-[2.4deg]' : 'rotate-[2.2deg]'
                    }`}
                  >
                    <div
                      className={`w-full ${
                        compact ? 'h-[40px]' : 'h-[50px] xl:h-[58px]'
                      } flex items-center justify-center rounded-md transition-transform group-hover:scale-105 ${
                        active ? 'drop-shadow-[0_0_8px_rgba(255,226,59,0.9)]' : ''
                      }`}
                    >
                      <PhotorealNoteCardArt style={style} className="w-full h-full" />
                    </div>
                    <span className="mt-0.5 text-[9px] xl:text-[9.5px] font-ui font-bold text-[#3D121D] truncate max-w-full">
                      {style.name}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setNoteModalOpen(true)}
              className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#320D17] hover:bg-[#8B0822] text-[#FFFEF8] font-script font-semibold text-[10px] sm:text-[10.5px] shadow-[0_4px_10px_rgba(32,8,16,0.3)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <PenTool className="w-3 h-3" />
              <span>
                {state.note.hasContent ? 'Edit Personal Note' : 'Write a Note'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Quiet Authentic Studio Counter Links */}
      <div
        role="tablist"
        aria-label="Finishing touches"
        className="mt-1.5 flex items-center justify-center gap-2.5 sm:gap-3.5 text-[11px] sm:text-[11.5px]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={counterTab === 'ribbon'}
          onClick={() => setCounterTab('ribbon')}
          className={`cursor-pointer transition-colors whitespace-nowrap ${
            counterTab === 'ribbon'
              ? 'font-bold text-[#811B2B] underline decoration-[#811B2B] underline-offset-4'
              : 'font-medium text-[#5E2A36] hover:text-[#811B2B] underline decoration-[#5E2A36]/40 underline-offset-4'
          }`}
        >
          Ribbon
        </button>
        <span className="text-[#811B2B]/35">·</span>
        <button
          type="button"
          role="tab"
          aria-selected={counterTab === 'wrapping'}
          onClick={() => setCounterTab('wrapping')}
          className={`cursor-pointer transition-colors whitespace-nowrap ${
            counterTab === 'wrapping'
              ? 'font-bold text-[#811B2B] underline decoration-[#811B2B] underline-offset-4'
              : 'font-medium text-[#5E2A36] hover:text-[#811B2B] underline decoration-[#5E2A36]/40 underline-offset-4'
          }`}
        >
          Wrap
        </button>
        <span className="text-[#811B2B]/35">·</span>
        <button
          type="button"
          role="tab"
          aria-selected={counterTab === 'note'}
          onClick={() => setCounterTab('note')}
          className={`cursor-pointer transition-colors whitespace-nowrap ${
            counterTab === 'note'
              ? 'font-bold text-[#811B2B] underline decoration-[#811B2B] underline-offset-4'
              : 'font-medium text-[#5E2A36] hover:text-[#811B2B] underline decoration-[#5E2A36]/40 underline-offset-4'
          }`}
        >
          Note Card
        </button>
      </div>
    </>
  );

  return (
    <div className="bouquet-bar-scope min-h-screen flex flex-col bg-[#FBF2E4] overflow-x-clip">
      {/* Compact Studio Category, Section & Search Bar */}
      <FlowerCategoryFilter
        activeSection={activeSection}
        onSectionChange={(sec) => {
          setActiveSection(sec);
          setSearchQuery('');
          desktopShelfRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
          mobileShelfRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
        }}
        activeCategory={activeCategory}
        onCategoryChange={(cat) => {
          setActiveCategory(cat);
          desktopShelfRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
          mobileShelfRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sectionCounts={{
          flowers: receipt.flowerCount,
          fillers: receipt.fillerCount,
          characters: receipt.characterCount,
        }}
        cartCount={cartCount}
        onOpenCart={onOpenCart}
        onBackHome={onBackHome}
      />

      {/* =====================================================================
          DESKTOP FLAT CREAM BOUQUET BAR STAGE (lg+)
         ===================================================================== */}
      <section
        aria-label="Knotsnco Virtual Florist Studio"
        className="hidden lg:block relative flex-1 bg-[#FBF2E4] w-full min-h-0"
      >
        <div className="absolute inset-0 overflow-hidden bg-[#FBF2E4]">
          {/* 1. Hand-built studio decorations (gradients + SVG doodles, no photos) */}
          <StudioDecor />

          {/* 2. Framed Wooden Oak Wall Sign Typography */}
          <OakWallSign sign={signCopy} />

          {/* 3. Top-Right Floating "View All" Boutique Pill */}
          <div className="absolute top-[2.8%] right-[2.2%] z-30 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAllCatalogModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFFEF8]/96 hover:bg-[#FFF5CC] text-[#2E131A] border border-[#811B2B]/20 shadow-[0_6px_16px_rgba(38,14,20,0.24)] text-xs font-script font-semibold transition-all cursor-pointer whitespace-nowrap"
            >
              <Grid2x2 className="w-3.5 h-3.5 text-[#C61E3B]" />
              <span>View All ({filteredShelfItems.length})</span>
            </button>
          </div>

          {/* 4. Flower Crates Row Spanning the Full Screen Width on a Display Table */}
          <div
            aria-label="Florist flower display shelf"
            className="absolute inset-x-0 top-[34.6%] xl:top-[35.2%] z-20"
          >
            {/* Attractive display table the flower crates rest on */}
            <DisplayTable className="top-[136px] xl:top-[150px]" />

            {filteredShelfItems.length === 0 ? (
              <div className="mx-auto max-w-sm bg-[#FFFEF8]/96 rounded-xl border border-[#811B2B]/20 px-5 py-4 text-center shadow-lg mt-8">
                <p className="font-script font-bold text-sm text-[#811B2B]">
                  No matching crochet stems found
                </p>
                <p className="text-xs text-[#6E3440] mt-1">
                  Try clearing your search or choosing another flower category.
                </p>
              </div>
            ) : (
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => scrollShelfTrack(desktopShelfRef, 'left')}
                  aria-label="Scroll shelf left"
                  className="absolute left-2 top-[34%] z-30 w-9 h-9 rounded-full bg-[#FFFEF8]/95 hover:bg-[#FFE23B] border border-[#811B2B]/25 text-[#811B2B] flex items-center justify-center shadow-[0_6px_14px_rgba(30,12,16,0.28)] cursor-pointer transition-transform hover:scale-105"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div
                  ref={desktopShelfRef}
                  data-testid="flower-shelf-track"
                  className="w-full flex items-start gap-3 xl:gap-4 overflow-x-auto no-scrollbar scroll-smooth px-3 lg:px-4 pb-3 pt-1"
                >
                  {filteredShelfItems.map((item, idx) => (
                    <FlowerProductCard
                      key={item.id}
                      item={item}
                      quantity={itemCounts[item.id] ?? 0}
                      onAdd={(it) => handleAddItem(it)}
                      onDecrement={handleDecrementItem}
                      studioShelf
                      tiltIndex={idx}
                      onPointerDragStart={(e, it) =>
                        startPointerDrag(e, { kind: 'item', item: it })
                      }
                      shouldSuppressClick={shouldSuppressClick}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => scrollShelfTrack(desktopShelfRef, 'right')}
                  aria-label="Scroll shelf right"
                  className="absolute right-2 top-[34%] z-30 w-9 h-9 rounded-full bg-[#FFFEF8]/95 hover:bg-[#FFE23B] border border-[#811B2B]/25 text-[#811B2B] flex items-center justify-center shadow-[0_6px_14px_rgba(30,12,16,0.28)] cursor-pointer transition-transform hover:scale-105"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          {/* 5. LEFT COUNTER STATION: Photorealistic 3D Vintage Cash Register */}
          <div className="absolute left-[4.2%] bottom-[2.2%] w-[19.8%] z-30">
            <CashRegister
              total={receipt.grandTotal}
              stemCount={receipt.totalStemCount}
              flowerCount={receipt.flowerCount}
              validationError={validationError}
              receiptOpen={receiptOpen}
              onToggleReceipt={() => setReceiptOpen((prev) => !prev)}
              onSendBouquet={handleOpenSummary}
              onQuickWrap={() => setCounterTab('wrapping')}
            />
          </div>

          {/* Floating Vintage Itemized Receipt Popover */}
          {receiptOpen && (
            <div className="absolute left-[25.5%] bottom-[5%] z-45 w-[320px] xl:w-[340px] shadow-[0_24px_60px_rgba(24,8,12,0.45)] rounded-2xl">
              <div className="flex justify-between items-center bg-[#FFF5CC] px-3.5 py-2 rounded-t-2xl border-x border-t border-[#811B2B]/25">
                <span className="text-[11px] font-script font-bold text-[#811B2B]">
                  Knotsnco Bouquet Receipt
                </span>
                <button
                  type="button"
                  onClick={() => setReceiptOpen(false)}
                  className="text-[11px] font-script font-bold text-[#811B2B] hover:underline cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="-mt-1 max-h-[430px] overflow-y-auto">
                <PriceReceipt
                  receipt={receipt}
                  wrapping={wrapping}
                  ribbon={ribbon}
                  hasNote={state.note.hasContent}
                  onAdd={(item) => handleAddItem(item)}
                  onDecrement={handleDecrementItem}
                  onReset={() => dispatch({ type: 'RESET' })}
                />
              </div>
            </div>
          )}

          {/* 6. CENTER COUNTER STATION: Live Photorealistic Crochet Bouquet */}
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[0.6%] w-[33%] z-30 flex flex-col items-center">
            <BouquetCanvas {...bouquetCanvasSharedProps} />
          </div>

          {/* 7. RIGHT COUNTER STATION: Wavy Cloud Standee + Countertop Props */}
          <div className="absolute right-[4.4%] bottom-[1.2%] w-[31.2%] z-30 flex flex-col items-center">
            <CloudStandeeSign
              line1={stickerCopy.line1}
              line2={stickerCopy.line2}
            />
            {renderFinishingTouchContent(false)}
          </div>
        </div>
      </section>

      {/* =====================================================================
          MOBILE FLAT CREAM BOUQUET BAR STAGE (< lg)
          Oak wooden sign board, flower shelf with milk crates & pinned paper
          price tags, live bouquet canvas, 3D Vintage Cash Register, Cloud
          Standee & Satin Ribbons + smooth touch drag-and-drop!
         ===================================================================== */}
      <section
        aria-label="Mobile Knotsnco Virtual Florist Studio"
        className="lg:hidden flex flex-col flex-1 w-full bg-[#FBF2E4]"
      >
        {/* Upper Studio Area (Oak Sign Board + Flower Shelf + Live Bouquet) */}
        <div className="relative w-full h-[468px] sm:h-[540px] overflow-hidden shrink-0">
          {/* Hand-built studio decorations (gradients + SVG doodles, no photos) */}
          <StudioDecor compact />

          {/* Centered Oak Frame Typography Board */}
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 aspect-[16/9] h-full pointer-events-none select-none">
            {/* Framed Wooden Oak Wall Sign Typography — Pixel-Locked Inside the Real Oak Frame */}
            <OakWallSign sign={signCopy} compact />
          </div>

          {/* Top-Right Floating "View All" Boutique Pill */}
          <div className="absolute top-2 right-2 z-30">
            <button
              type="button"
              onClick={() => setAllCatalogModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFEF8]/96 hover:bg-[#FFF5CC] text-[#2E131A] border border-[#811B2B]/20 shadow-[0_5px_14px_rgba(38,14,20,0.24)] text-[11px] font-script font-semibold cursor-pointer whitespace-nowrap"
            >
              <Grid2x2 className="w-3 h-3 text-[#C61E3B]" />
              <span>View All ({filteredShelfItems.length})</span>
            </button>
          </div>

          {/* Flower Crates Spanning the Full Width on a Display Table */}
          <div
            aria-label="Florist flower display shelf"
            className="absolute inset-x-0 top-[28.8%] sm:top-[31.2%] z-20"
          >
            {/* Attractive display table the flower crates rest on */}
            <DisplayTable compact className="top-[108px] sm:top-[120px]" />

            {filteredShelfItems.length === 0 ? (
              <div className="mx-4 bg-[#FFFEF8]/96 rounded-xl border border-[#811B2B]/20 px-4 py-3 text-center shadow-lg mt-4">
                <p className="font-script font-bold text-xs text-[#811B2B]">
                  No matching crochet stems found
                </p>
                <p className="text-[11px] text-[#6E3440] mt-0.5">
                  Try clearing your search or choosing another category.
                </p>
              </div>
            ) : (
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => scrollShelfTrack(mobileShelfRef, 'left')}
                  aria-label="Scroll shelf left"
                  className="absolute left-1 top-[29%] z-30 w-7 h-7 rounded-full bg-[#FFFEF8]/95 hover:bg-[#FFE23B] border border-[#811B2B]/25 text-[#811B2B] flex items-center justify-center shadow-[0_4px_10px_rgba(30,12,16,0.28)] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div
                  ref={mobileShelfRef}
                  data-testid="mobile-flower-shelf-track"
                  className="w-full flex items-start gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar scroll-smooth px-4 sm:px-5 pb-2 pt-1"
                >
                  {filteredShelfItems.map((item, idx) => (
                    <FlowerProductCard
                      key={item.id}
                      item={item}
                      quantity={itemCounts[item.id] ?? 0}
                      onAdd={(it) => handleAddItem(it)}
                      onDecrement={handleDecrementItem}
                      studioShelf
                      tiltIndex={idx}
                      onPointerDragStart={(e, it) =>
                        startPointerDrag(e, { kind: 'item', item: it })
                      }
                      shouldSuppressClick={shouldSuppressClick}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => scrollShelfTrack(mobileShelfRef, 'right')}
                  aria-label="Scroll shelf right"
                  className="absolute right-1 top-[29%] z-30 w-7 h-7 rounded-full bg-[#FFFEF8]/95 hover:bg-[#FFE23B] border border-[#811B2B]/25 text-[#811B2B] flex items-center justify-center shadow-[0_4px_10px_rgba(30,12,16,0.28)] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* CENTER WORKBENCH BOUQUET: Resting Over the Lower Butter-Yellow Zellige Tiles & Sunlit Pink Counter (Drag flowers straight down into it!) */}
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[2px] z-30 flex flex-col items-center">
            <BouquetCanvas {...bouquetCanvasSharedProps} />
          </div>
        </div>

        {/* Mobile Counter Station: Left = 3D Vintage Cash Register · Right = Wavy Cloud Standee & Satin Ribbons/Wraps/Notes */}
        <div className="relative z-20 flex-1 px-2.5 sm:px-5 pt-0.5 pb-3 bg-[#FBF2E4]">
          <div className="max-w-xl mx-auto grid grid-cols-12 gap-2 sm:gap-4 items-end">
            {/* LEFT COUNTER STATION: Photorealistic 3D Vintage Cash Register */}
            <div className="col-span-5 flex flex-col items-center">
              <div className="w-full max-w-[148px] sm:max-w-[190px]">
                <CashRegister
                  total={receipt.grandTotal}
                  stemCount={receipt.totalStemCount}
                  flowerCount={receipt.flowerCount}
                  validationError={validationError}
                  receiptOpen={receiptOpen}
                  onToggleReceipt={() => setReceiptOpen((prev) => !prev)}
                  onSendBouquet={handleOpenSummary}
                  onQuickWrap={() => setCounterTab('wrapping')}
                />
              </div>
            </div>

            {/* RIGHT COUNTER STATION: Wavy Scalloped Cloud Standee + Satin Ribbons / Wraps / Note Cards */}
            <div className="col-span-7 flex flex-col items-center">
              <CloudStandeeSign
                line1={stickerCopy.line1}
                line2={stickerCopy.line2}
                compact
              />
              {renderFinishingTouchContent(true)}
            </div>
          </div>
        </div>

        {/* Mobile Vintage Receipt Overlay Sheet (opened from 3D Cash Register's paper roll) */}
        {receiptOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Knotsnco Bouquet Receipt"
            className="fixed inset-0 z-[95] bg-[#2C141A]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
            onClick={() => setReceiptOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="flex justify-between items-center bg-[#FFF5CC] px-4 py-2.5 border-x border-t border-[#811B2B]/25 rounded-t-2xl">
                <span className="text-xs font-script font-bold text-[#811B2B]">
                  Knotsnco Bouquet Receipt
                </span>
                <button
                  type="button"
                  onClick={() => setReceiptOpen(false)}
                  aria-label="Close receipt"
                  className="text-xs font-script font-bold text-[#811B2B] hover:underline cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="-mt-1 max-h-[70vh] overflow-y-auto">
                <PriceReceipt
                  receipt={receipt}
                  wrapping={wrapping}
                  ribbon={ribbon}
                  hasNote={state.note.hasContent}
                  onAdd={(item) => handleAddItem(item)}
                  onDecrement={handleDecrementItem}
                  onReset={() => dispatch({ type: 'RESET' })}
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Live Floating Photorealistic Drag Ghost (Follows Touch Finger or Mouse Cursor Smoothly at 60fps) */}
      {activeDrag && (
        <div
          aria-hidden="true"
          data-testid="studio-drag-ghost"
          className="fixed left-0 top-0 z-[130] pointer-events-none select-none will-change-transform"
          style={{
            transform: `translate3d(${activeDrag.clientX}px, ${activeDrag.clientY}px, 0) translate(-50%, -62%) scale(${
              activeDrag.overBouquet ? 1.14 : 1.02
            }) rotate(${activeDrag.overBouquet ? -4 : 6}deg)`,
          }}
        >
          {activeDrag.payload.kind === 'item' ? (
            <div className="w-[104px] h-[136px] drop-shadow-[0_14px_24px_rgba(45,8,18,0.42)]">
              <CrochetStemArt item={activeDrag.payload.item} />
            </div>
          ) : (
            <div className="w-[96px] h-[84px] drop-shadow-[0_14px_22px_rgba(45,8,18,0.42)]">
              <RibbonBowArt
                ribbon={activeDrag.payload.ribbon}
                className="w-full h-full"
              />
            </div>
          )}
        </div>
      )}

      {/* "View All" Complete Catalogue Overlay Sheet (Shared Desktop & Mobile) */}
      {allCatalogModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Browse all handmade crochet designs"
          className="fixed inset-0 z-[100] bg-[#2C141A]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setAllCatalogModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[84vh] bg-[#FFFEF8] rounded-3xl border-2 border-[#811B2B]/25 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-[#FFF5CC] border-b border-[#811B2B]/15">
              <div>
                <h2 className="font-script text-lg sm:text-xl font-bold text-[#811B2B]">
                  {signCopy.modalTitle} ({filteredShelfItems.length})
                </h2>
                <p className="text-xs text-[#6E3440]">
                  Tap any crochet stem to add it directly to your bouquet
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAllCatalogModalOpen(false)}
                aria-label="Close all designs view"
                className="w-9 h-9 rounded-full bg-[#FFFEF8] border border-[#811B2B]/20 text-[#811B2B] hover:bg-[#F8D9D8] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5 sm:gap-4 justify-items-center">
              {filteredShelfItems.map((item) => (
                <FlowerProductCard
                  key={item.id}
                  item={item}
                  quantity={itemCounts[item.id] ?? 0}
                  onAdd={(it) => handleAddItem(it)}
                  onDecrement={handleDecrementItem}
                  compact
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Handwritten & Typed Note Card Modal */}
      <MessageCardEditor
        isOpen={noteModalOpen}
        initialNote={state.note}
        onSave={handleSaveNote}
        onClose={() => setNoteModalOpen(false)}
      />

      {/* Full-Screen Final Bouquet Preview ("Look What You Created!") */}
      {summaryOpen && (
        <BouquetSummary
          stems={state.stems}
          wrapping={wrapping}
          ribbon={ribbon}
          note={state.note}
          receipt={receipt}
          isAdding={isAddingToCart}
          addedEntry={addedEntry}
          priceMismatches={priceMismatches}
          errorMessage={cartError}
          onAddToCart={handleConfirmAddToCart}
          onEditBouquet={() => setSummaryOpen(false)}
          onStartAgain={handleStartAgain}
          onOpenCart={() => {
            setSummaryOpen(false);
            onOpenCart();
          }}
          onContinueShopping={() => {
            setSummaryOpen(false);
            onBackHome();
          }}
        />
      )}
    </div>
  );
};
