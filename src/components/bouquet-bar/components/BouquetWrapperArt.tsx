import React, { useMemo } from 'react';
import { NOTE_STYLE_MAP } from '../data/catalog';
import type {
  BouquetNote,
  NoteCardStyle,
  RibbonOption,
  WrappingOption,
} from '../types/bouquet';
import {
  STUDIO_ASSETS,
  useStudioSprite,
  type SpriteProcessOptions,
} from '../utils/studioSprites';

interface WrapperLayerProps {
  wrapping: WrappingOption;
  isWrapped?: boolean;
}

// Deeper, brighter luxury florist wrapper tones so every crinkled fold pops with crisp shadows
const JEWEL_WRAP_COLORS: Record<string, { hex: string; contrast: number; shadow: number; lift: number }> = {
  'wrap-burgundy': { hex: '#7A0A22', contrast: 1.28, shadow: 0.32, lift: 0.14 },
  'wrap-soft-pink': { hex: '#EC5280', contrast: 1.22, shadow: 0.28, lift: 0.16 },
  'wrap-pastel-blue': { hex: '#389DD9', contrast: 1.22, shadow: 0.28, lift: 0.16 },
};

function getWrapperSpriteOpts(
  wrapping: WrappingOption,
  isWrapped: boolean,
  coneSplit: 'none' | 'front' | 'open-front'
): { sheet: string; opts: SpriteProcessOptions } {
  const isYellow = wrapping.id === 'wrap-butter-yellow';
  const isCream = wrapping.id === 'wrap-classic-cream';
  const isFloral =
    wrapping.id === 'wrap-floral-printed' || wrapping.pattern === 'floral';

  // Real Photorealistic Botanical Wildflower Mulberry Paper (open diamond sheet TL -> wide flared ruffled cone TR)
  if (isFloral) {
    return {
      sheet: STUDIO_ASSETS.detailedPapersCardsSheet,
      opts: {
        quadrant: isWrapped ? 'tr' : 'tl',
        maxSize: 580,
        coneSplit,
        vibrancyBoost: 1.28,
        richnessShift: -0.04,
        shadowDeepen: 0.26,
        highlightLift: 0.14,
        detailSharpen: 0.78,
      },
    };
  }

  // Radiant Sunlit Butter Yellow Paper: Open sheet on workbench -> Architectural sculptural matte-satin cone when wrapped
  if (isYellow) {
    if (isWrapped) {
      return {
        sheet: STUDIO_ASSETS.luxuryWrapSheet,
        opts: {
          quadrant: 'tl',
          maxSize: 640,
          coneSplit,
          vibrancyBoost: 1.18,
          richnessShift: -0.02,
          shadowDeepen: 0.18,
          highlightLift: 0.12,
          detailSharpen: 0.32,
        },
      };
    }
    return {
      sheet: STUDIO_ASSETS.wrappersSheet,
      opts: {
        quadrant: 'tl',
        maxSize: 580,
        coneSplit,
        vibrancyBoost: 1.3,
        richnessShift: -0.05,
        shadowDeepen: 0.36,
        highlightLift: 0.16,
        detailSharpen: 0.82,
      },
    };
  }

  // Warm Ivory Cream Artisan Paper
  if (isCream) {
    if (isWrapped) {
      return {
        sheet: STUDIO_ASSETS.luxuryWrapSheet,
        opts: {
          quadrant: 'tr',
          maxSize: 640,
          strictWhiteBg: true,
          coneSplit,
          vibrancyBoost: 1.06,
          richnessShift: -0.01,
          shadowDeepen: 0.14,
          highlightLift: 0.1,
          detailSharpen: 0.28,
        },
      };
    }
    return {
      sheet: STUDIO_ASSETS.wrappersSheet,
      opts: {
        quadrant: 'bl',
        maxSize: 580,
        coneSplit,
        vibrancyBoost: 1.12,
        richnessShift: -0.03,
        shadowDeepen: 0.28,
        highlightLift: 0.14,
        detailSharpen: 0.8,
      },
    };
  }

  // Deep jewel-toned Burgundy, Rose Pink, or Pastel Blue
  const jewel = JEWEL_WRAP_COLORS[wrapping.id];
  if (isWrapped) {
    return {
      sheet: STUDIO_ASSETS.luxuryWrapSheet,
      opts: {
        quadrant: 'tr',
        maxSize: 640,
        strictWhiteBg: true,
        recolorHex: jewel?.hex ?? wrapping.outerColor,
        baseMidL: 0.88,
        contrastScale: jewel?.contrast ?? 1.16,
        vibrancyBoost: 1.18,
        shadowDeepen: 0.16,
        highlightLift: 0.12,
        detailSharpen: 0.28,
        coneSplit,
      },
    };
  }
  return {
    sheet: STUDIO_ASSETS.wrappersSheet,
    opts: {
      quadrant: 'bl',
      maxSize: 580,
      recolorHex: jewel?.hex ?? wrapping.outerColor,
      baseMidL: 0.87,
      contrastScale: jewel?.contrast ?? 1.22,
      vibrancyBoost: 1.24,
      shadowDeepen: jewel?.shadow ?? 0.28,
      highlightLift: jewel?.lift ?? 0.15,
      detailSharpen: 0.78,
      coneSplit,
    },
  };
}

/**
 * Photorealistic back wrapping paper layer:
 * - Before a ribbon is tied (`isWrapped = false`): wide sunlit open crinkled diamond sheet
 * - After a ribbon is tied (`isWrapped = true`): architectural smooth matte-satin florist cone with crisp diagonal wing folds
 */
export const BouquetWrapperBack: React.FC<WrapperLayerProps> = ({
  wrapping,
  isWrapped = false,
}) => {
  const config = useMemo(
    () => getWrapperSpriteOpts(wrapping, isWrapped, 'none'),
    [wrapping, isWrapped]
  );
  const spriteUrl = useStudioSprite(config.sheet, config.opts);

  if (spriteUrl) {
    return (
      <div className="relative w-full h-full pointer-events-none select-none transition-all duration-300">
        <img
          src={spriteUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`w-full h-full object-contain transition-all duration-300 ${
            isWrapped
              ? wrapping.pattern === 'floral'
                ? 'scale-x-[1.16] scale-y-[1.06] translate-y-[4%] drop-shadow-[0_20px_28px_rgba(44,12,22,0.28)]'
                : 'scale-[1.08] translate-y-[4%] drop-shadow-[0_22px_30px_rgba(44,14,22,0.22)]'
              : 'scale-[1.02] translate-y-[9%] drop-shadow-[0_16px_22px_rgba(32,8,16,0.3)]'
          }`}
        />

        {/* Subtle Inner Bouquet Pocket Shadow (grounds blooms physically inside the paper cone) */}
        <div
          aria-hidden="true"
          className={`absolute left-1/2 -translate-x-1/2 rounded-full pointer-events-none blur-md transition-all duration-300 ${
            isWrapped
              ? 'top-[38%] w-[40%] h-[18%] bg-[#3D1418]/18'
              : 'top-[46%] w-[42%] h-[18%] bg-[#4A1C08]/16'
          }`}
        />
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 360 360"
      className="w-full h-full pointer-events-none select-none overflow-visible"
      aria-hidden="true"
    >
      <path
        d="M180 62 L302 152 L212 318 L148 318 L58 152 Z"
        fill={wrapping.innerColor}
        stroke={wrapping.foldShadow}
        strokeWidth="2"
      />
    </svg>
  );
};

/**
 * Photorealistic front folded crinkled paper collar overlapping lower flower stems:
 * - Open sheet: crisp bottom diamond fold tuck with deep crease shadow
 * - Wrapped cone: deeply creased front wrap collar cradling the blooms + fine stitched hem on Classic Cream
 */
export const BouquetWrapperFront: React.FC<WrapperLayerProps> = ({
  wrapping,
  isWrapped = false,
}) => {
  const config = useMemo(
    () =>
      getWrapperSpriteOpts(wrapping, isWrapped, isWrapped ? 'front' : 'open-front'),
    [wrapping, isWrapped]
  );
  const spriteUrl = useStudioSprite(config.sheet, config.opts);

  if (spriteUrl) {
    return (
      <div className="relative w-full h-full pointer-events-none select-none transition-all duration-300">
        <img
          src={spriteUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`w-full h-full object-contain transition-all duration-300 ${
            isWrapped
              ? wrapping.pattern === 'floral'
                ? 'scale-x-[1.16] scale-y-[1.06] translate-y-[4%] drop-shadow-[0_-5px_8px_rgba(32,8,16,0.22)]'
                : 'scale-[1.08] translate-y-[4%] drop-shadow-[0_-4px_8px_rgba(38,14,18,0.16)]'
              : 'scale-[1.02] translate-y-[9%] drop-shadow-[0_-3px_5px_rgba(32,8,16,0.16)]'
          }`}
        />
        {wrapping.pattern === 'stitch' && isWrapped && (
          <svg
            viewBox="0 0 360 360"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M94 166 Q180 214 266 166"
              fill="none"
              stroke="#7A0A22"
              strokeOpacity="0.62"
              strokeDasharray="6 4"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M100 173 Q180 218 260 173"
              fill="none"
              stroke="#D4A238"
              strokeOpacity="0.55"
              strokeDasharray="2 5"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>
    );
  }

  return null;
};

/**
 * Photorealistic miniature crinkled wrapped cone preview for WrappingSelector.
 */
export const MiniWrappingConeArt: React.FC<{
  wrapping: WrappingOption;
  className?: string;
}> = ({ wrapping, className = 'w-14 h-16' }) => {
  const config = useMemo(
    () => getWrapperSpriteOpts(wrapping, true, 'none'),
    [wrapping]
  );
  const spriteUrl = useStudioSprite(config.sheet, config.opts);

  if (spriteUrl) {
    return (
      <img
        src={spriteUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`${className} object-contain select-none pointer-events-none drop-shadow-[0_7px_10px_rgba(34,10,18,0.34)]`}
      />
    );
  }

  return (
    <div
      className={`${className} rounded-lg border border-[#811B2B]/25`}
      style={{ backgroundColor: wrapping.outerColor }}
    />
  );
};

interface RibbonBowArtProps {
  ribbon: RibbonOption;
  className?: string;
  animateKey?: string;
}

/**
 * Ultra-glossy, deep jewel-bright liquid-satin ribbon bow cutout with razor-sharp
 * silk crease micro-detailing, deep shadowed knot folds, and gleaming specular highlights.
 */
export const RibbonBowArt: React.FC<RibbonBowArtProps> = ({
  ribbon,
  className = 'w-32 h-24',
  animateKey,
}) => {
  const opts = useMemo<SpriteProcessOptions>(() => {
    const baseDetail = {
      maxSize: 440,
      detailSharpen: 0.38,
      shadowDeepen: 0.16,
      highlightLift: 0.16,
    };

    if (ribbon.id === 'ribbon-soft-pink') {
      return {
        ...baseDetail,
        quadrant: 'bl',
        vibrancyBoost: 1.16,
        richnessShift: -0.02,
      };
    }
    if (ribbon.id === 'ribbon-burgundy') {
      return {
        ...baseDetail,
        quadrant: 'br',
        vibrancyBoost: 1.18,
        richnessShift: -0.02,
      };
    }
    if (ribbon.id === 'ribbon-butter-yellow') {
      return {
        ...baseDetail,
        quadrant: 'bl',
        recolorHex: '#F3BE22',
        baseMidL: 0.52,
        contrastScale: 1.02,
        vibrancyBoost: 1.2,
      };
    }
    if (ribbon.id === 'ribbon-pastel-blue') {
      return {
        ...baseDetail,
        quadrant: 'bl',
        recolorHex: '#2898E8',
        baseMidL: 0.52,
        contrastScale: 1.06,
        vibrancyBoost: 1.18,
      };
    }
    if (ribbon.id === 'ribbon-cream') {
      return {
        ...baseDetail,
        quadrant: 'bl',
        recolorHex: '#F5E4C3',
        baseMidL: 0.54,
        contrastScale: 0.72,
        vibrancyBoost: 1.05,
      };
    }
    // Maroon Bow (deep royal velvet crimson-garnet satin)
    return {
      ...baseDetail,
      quadrant: 'br',
      recolorHex: '#7A0A26',
      baseMidL: 0.34,
      contrastScale: 1.12,
      vibrancyBoost: 1.2,
      shadowDeepen: 0.12,
      highlightLift: 0.22,
    };
  }, [ribbon.id]);

  const spriteUrl = useStudioSprite(STUDIO_ASSETS.luxuryWrapSheet, opts);

  if (spriteUrl) {
    return (
      <img
        key={animateKey}
        src={spriteUrl}
        alt={ribbon.name}
        draggable={false}
        className={`${className} object-contain select-none pointer-events-none drop-shadow-[0_12px_16px_rgba(44,10,20,0.30)] ${
          animateKey ? 'animate-ribbon-tie' : ''
        }`}
      />
    );
  }

  return (
    <div
      className={`${className} flex items-center justify-center`}
      role="img"
      aria-label={ribbon.name}
    >
      <span
        className="w-10 h-6 rounded-full opacity-70"
        style={{ backgroundColor: ribbon.color }}
      />
    </div>
  );
};

// Richer, deeper pop-boutique slatted plastic milk crate colours
const VIBRANT_CRATE_MAP: Record<string, string | null> = {
  '#F8D9D8': null, // Native Electric Hot Magenta-Pink
  '#FFF5CC': '#EFE2C2', // Rich Warm Artisan Ivory crate
  '#D9EEF5': '#EB3B08', // Rich Vivid Tangerine-Vermilion crate
  '#F5D76E': '#F5B800', // Deep Golden Sunburst crate
  '#C5E7D4': null, // Native Electric Hot Pink crate
};

/**
 * Photorealistic vibrant pop-coloured slatted plastic florist milk crate
 * holding a gleaming brushed silver galvanized zinc florist bucket inside,
 * enhanced with crisp metal-rib micro-sharpening and rich deep plastic saturation.
 */
export const MiniFloristCrateArt: React.FC<{
  color: string;
  tiltIndex?: number;
  className?: string;
}> = ({ color, tiltIndex, className = 'w-[98px] h-[64px]' }) => {
  const resolvedCrateHex = useMemo(() => {
    if (typeof tiltIndex === 'number') {
      const cycle: (string | null)[] = [null, '#EB3B08', '#EFE2C2', null, '#EB3B08', '#EFE2C2'];
      return cycle[tiltIndex % cycle.length];
    }
    return VIBRANT_CRATE_MAP[color.toUpperCase()] ?? null;
  }, [color, tiltIndex]);

  const opts = useMemo<SpriteProcessOptions>(
    () => ({
      quadrant: 'br',
      maxSize: 380,
      removeInteriorWhite: true,
      removeInteriorWhiteMinY: 0.52,
      preserveSilverBucket: true,
      recolorHex: resolvedCrateHex ?? undefined,
      baseMidL: 0.54,
      contrastScale: resolvedCrateHex === '#EFE2C2' ? 0.62 : 1.06,
      vibrancyBoost: 1.2,
      richnessShift: -0.04,
      shadowDeepen: 0.22,
      highlightLift: 0.14,
      detailSharpen: 0.42,
    }),
    [resolvedCrateHex]
  );

  const spriteUrl = useStudioSprite(STUDIO_ASSETS.shinyPropsSheet, opts);

  if (spriteUrl) {
    return (
      <img
        src={spriteUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`${className} object-contain select-none pointer-events-none drop-shadow-[0_9px_12px_rgba(28,8,14,0.44)]`}
      />
    );
  }

  return (
    <div
      className={`${className} rounded-md border border-[#3B1820]/25 shadow-md`}
      style={{ backgroundColor: resolvedCrateHex ?? '#E51672' }}
    />
  );
};

/**
 * Photorealistic embossed scalloped cotton stationery gift card cutout
 * for the countertop Note Card selector & tucked-in bouquet note preview.
 */
export const PhotorealNoteCardArt: React.FC<{
  style: NoteCardStyle;
  className?: string;
}> = ({ style, className = 'w-full h-full' }) => {
  const opts = useMemo<SpriteProcessOptions>(() => {
    const base = {
      maxSize: 300,
      detailSharpen: 0.72,
      shadowDeepen: 0.2,
      highlightLift: 0.1,
    };

    if (style.id === 'note-pink-scallop') {
      return { ...base, quadrant: 'bl', vibrancyBoost: 1.24, richnessShift: -0.03 };
    }
    if (style.id === 'note-butter-check') {
      return { ...base, quadrant: 'br', vibrancyBoost: 1.26, richnessShift: -0.03 };
    }
    if (style.id === 'note-blue-floral') {
      return {
        ...base,
        quadrant: 'bl',
        recolorHex: '#3A9BD8',
        recolorStrength: 0.85,
        baseMidL: 0.72,
        contrastScale: 1.05,
        vibrancyBoost: 1.2,
      };
    }
    // Burgundy Stitch
    return {
      ...base,
      quadrant: 'br',
      recolorHex: '#8E122D',
      recolorStrength: 0.82,
      baseMidL: 0.76,
      contrastScale: 1.1,
      vibrancyBoost: 1.22,
    };
  }, [style.id]);

  const spriteUrl = useStudioSprite(STUDIO_ASSETS.detailedPapersCardsSheet, opts);

  if (spriteUrl) {
    return (
      <img
        src={spriteUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`${className} object-contain select-none pointer-events-none drop-shadow-[0_7px_12px_rgba(32,10,18,0.34)]`}
      />
    );
  }

  return (
    <div
      className={`${className} rounded-md shadow-md`}
      style={{
        backgroundColor: style.bgColor,
        border: `2.5px ${style.pattern === 'stitch' ? 'dashed' : 'solid'} ${style.borderColor}`,
      }}
    />
  );
};

interface TuckedNoteCardProps {
  note: BouquetNote;
  onClick?: () => void;
  compact?: boolean;
  showcase?: boolean;
}

export const TuckedNoteCard: React.FC<TuckedNoteCardProps> = ({
  note,
  onClick,
  compact = false,
  showcase = false,
}) => {
  const hasMessage = note.typedMessage.trim().length > 0;
  const hasHandwriting = Boolean(note.handwritingDataUrl);
  if (!note.hasContent || (!hasMessage && !hasHandwriting)) return null;
  const style = NOTE_STYLE_MAP[note.cardStyleId] ?? NOTE_STYLE_MAP['note-pink-scallop'];

  const sizeClass = showcase
    ? 'w-[128px] h-[90px] sm:w-[148px] sm:h-[104px]'
    : compact
    ? 'w-22 h-16'
    : 'w-28 h-20';

  const cardInner = (
    <div
      className={`relative w-full h-full rounded-[4px] bg-[#FCF9F3] p-[5px] shadow-[0_10px_22px_rgba(52,16,24,0.22),0_2px_4px_rgba(52,16,24,0.12)] border border-[#E5D8C5]`}
    >
      {/* Crisp Embossed Scalloped Stationery Frame (delicate wavy scalloped border) */}
      <svg
        viewBox="0 0 148 104"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M11 8 Q16 4 21 8 Q26 4 31 8 Q36 4 41 8 Q46 4 51 8 Q56 4 61 8 Q66 4 71 8 Q76 4 81 8 Q86 4 91 8 Q96 4 101 8 Q106 4 111 8 Q116 4 121 8 Q126 4 131 8 Q137 4 140 11 Q144 16 140 21 Q144 26 140 31 Q144 36 140 41 Q144 46 140 51 Q144 56 140 61 Q144 66 140 71 Q144 76 140 81 Q144 86 140 91 Q144 96 137 96 Q132 100 127 96 Q122 100 117 96 Q112 100 107 96 Q102 100 97 96 Q92 100 87 96 Q82 100 77 96 Q72 100 67 96 Q62 100 57 96 Q52 100 47 96 Q42 100 37 96 Q32 100 27 96 Q22 100 17 96 Q11 100 8 93 Q4 88 8 83 Q4 78 8 73 Q4 68 8 63 Q4 58 8 53 Q4 48 8 43 Q4 38 8 33 Q4 28 8 23 Q4 18 8 13 Q6 9 11 8 Z"
          fill="none"
          stroke={style.borderColor}
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.85"
        />
      </svg>

      <div className="relative z-10 w-full h-full px-3 py-2 flex flex-col items-center justify-center overflow-hidden">
        {hasHandwriting ? (
          <img
            src={note.handwritingDataUrl!}
            alt="Handwritten bouquet note"
            className="w-full h-full object-contain"
          />
        ) : null}
        {hasMessage ? (
          <p
            className={`${
              hasHandwriting
                ? 'absolute bottom-1 inset-x-2 bg-[#FCF9F3]/90 text-[10px] leading-tight py-0.5 px-1 truncate'
                : showcase
                ? 'text-lg sm:text-xl leading-tight line-clamp-3'
                : compact
                ? 'text-xs leading-tight line-clamp-3'
                : 'text-sm leading-tight line-clamp-3'
            } text-center font-semibold -rotate-2`}
            style={{ color: style.accentColor, fontFamily: 'var(--font-handwritten)' }}
          >
            {note.typedMessage}
          </p>
        ) : null}
      </div>
    </div>
  );

  if (!onClick) {
    return <div className={`${sizeClass} pointer-events-none select-none`}>{cardInner}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Edit personal bouquet note"
      className={`group relative text-left transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#811B2B] cursor-pointer ${sizeClass}`}
    >
      {cardInner}
    </button>
  );
};
