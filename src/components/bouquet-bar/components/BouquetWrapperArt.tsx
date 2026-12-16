import React, { useId, useMemo } from 'react';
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

// Warm artisanal willow tones for the slim twisted twine band on each basket
const BASKET_TWINE_MAP: Record<string, string> = {
  '#F8D9D8': '#E08CA0',
  '#FFF5CC': '#E7B93F',
  '#D9EEF5': '#6FB4D6',
  '#F5D76E': '#E0A22E',
  '#C5E7D4': '#7FBE97',
};

/**
 * Hand-woven willow florist basket — a warm, artisanal rattan vessel with a
 * braided rolled rim and a slim coloured twine band. Drawn entirely in SVG so
 * it stays crisp at any size and needs no photo asset.
 */
export const MiniWovenBasketArt: React.FC<{
  color: string;
  tiltIndex?: number;
  className?: string;
}> = ({ color, className = 'w-[98px] h-[64px]' }) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const accent = BASKET_TWINE_MAP[color.toUpperCase()] ?? '#E0A22E';

  // Tapered woven body silhouette + the stacked horizontal wicker coils
  const bodyPath =
    'M15 31 L117 31 L109.5 79 Q108.8 83 104.5 83 L25.5 83 Q21.2 83 20.5 79 Z';
  const coils = [31, 38.5, 46, 53.5, 61, 68.5, 76];

  return (
    <svg
      viewBox="0 0 132 88"
      className={`${className} select-none pointer-events-none drop-shadow-[0_10px_13px_rgba(30,14,6,0.4)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`basket-body-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E7BB74" />
          <stop offset="50%" stopColor="#C48C46" />
          <stop offset="100%" stopColor="#8B5A24" />
        </linearGradient>
        <linearGradient id={`basket-coil-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F2D190" />
          <stop offset="52%" stopColor="#C9903F" />
          <stop offset="100%" stopColor="#96601F" />
        </linearGradient>
        {/* Soft cylindrical volume: lit left flank, shaded right flank */}
        <linearGradient id={`basket-vol-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFF4DE" stopOpacity="0.32" />
          <stop offset="38%" stopColor="#FFF4DE" stopOpacity="0" />
          <stop offset="100%" stopColor="#3C200A" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={`basket-rim-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F6D89C" />
          <stop offset="50%" stopColor="#CE9550" />
          <stop offset="100%" stopColor="#7E4E1F" />
        </linearGradient>
        <clipPath id={`basket-clip-${uid}`}>
          <path d={bodyPath} />
        </clipPath>
      </defs>

      {/* Stacked woven coils */}
      <g clipPath={`url(#basket-clip-${uid})`}>
        <rect x="-6" y="0" width="144" height="88" fill={`url(#basket-body-${uid})`} />
        {coils.map((y, i) => (
          <g key={`coil-${i}`}>
            <rect x="-6" y={y} width="144" height="8.4" rx="4.2" fill={`url(#basket-coil-${uid})`} />
            <rect x="-6" y={y + 0.9} width="144" height="2.2" rx="1.1" fill="#FFF0D2" opacity="0.38" />
            <rect x="-6" y={y + 7.4} width="144" height="1.5" fill="#6B3D15" opacity="0.32" />
          </g>
        ))}
        <rect x="-6" y="0" width="144" height="88" fill={`url(#basket-vol-${uid})`} />
        <rect x="0" y="70" width="132" height="18" fill="#5A3313" opacity="0.18" />
      </g>

      {/* Slim coloured twisted twine band */}
      <path d="M18 44 Q66 49.5 114 44" fill="none" stroke={accent} strokeWidth="3.4" strokeLinecap="round" opacity="0.9" />
      <path
        d="M18 44 Q66 49.5 114 44"
        fill="none"
        stroke="#FFFDF6"
        strokeWidth="1.1"
        strokeLinecap="round"
        opacity="0.42"
        strokeDasharray="3 4"
      />

      {/* Little tied twine bow on the band */}
      <g>
        <path d="M66 46.8 Q54 38.6 50.6 46.8 Q54 55 66 46.8 Z" fill={accent} />
        <path d="M66 46.8 Q78 38.6 81.4 46.8 Q78 55 66 46.8 Z" fill={accent} />
        <path d="M66 46.8 Q54 38.6 50.6 46.8" fill="none" stroke="#7E4E1F" strokeOpacity="0.32" strokeWidth="0.9" />
        <path d="M66 46.8 Q78 38.6 81.4 46.8" fill="none" stroke="#7E4E1F" strokeOpacity="0.32" strokeWidth="0.9" />
        <circle cx="66" cy="46.8" r="2.8" fill={accent} stroke="#7E4E1F" strokeOpacity="0.45" strokeWidth="0.8" />
      </g>

      {/* Inner rim shade so the stems read as sitting down inside the basket */}
      <path d="M20 32 Q66 39.5 112 32 L112 37 Q66 44.5 20 37 Z" fill="#43260F" opacity="0.26" />

      {/* Braided rolled rim */}
      <rect x="8" y="20" width="116" height="12" rx="6" fill={`url(#basket-rim-${uid})`} />
      <path
        d="M13 26 Q19 21 25 26 T37 26 T49 26 T61 26 T73 26 T85 26 T97 26 T109 26 T119 26"
        fill="none"
        stroke="#FBE3B4"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.75"
      />
      <path
        d="M13 26 Q19 31 25 26 T37 26 T49 26 T61 26 T73 26 T85 26 T97 26 T109 26 T119 26"
        fill="none"
        stroke="#7E4E1F"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.5"
      />
    </svg>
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
