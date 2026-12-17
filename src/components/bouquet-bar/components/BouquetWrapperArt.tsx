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

// Keep the original open-paper workbench. The finished wrap is drawn twice
// from the same cutout so the front fold covers the gathered stems exactly.
function getOpenPaper(wrapping: WrappingOption, front: boolean) {
  const yellow = wrapping.id === 'wrap-butter-yellow';
  const opts: SpriteProcessOptions = {
    quadrant: yellow ? 'tl' : 'bl',
    maxSize: 580,
    coneSplit: front ? 'open-front' : 'none',
    recolorHex: yellow || wrapping.pattern === 'stitch' ? undefined : wrapping.outerColor,
    baseMidL: 0.87,
    contrastScale: 1.05,
    detailSharpen: 0.45,
  };
  return { sheet: STUDIO_ASSETS.wrappersSheet, opts };
}

const FoldedWrap: React.FC<{ wrapping: WrappingOption; front?: boolean }> = ({ wrapping, front }) => (
  <img
    alt=""
    draggable={false}
    src={`/bouquet-trims/${wrapping.id}.webp`}
    className={`w-full h-full object-contain pointer-events-none select-none ${front ? '' : 'drop-shadow-[0_9px_9px_rgba(55,23,13,0.22)]'}`}
    style={{ clipPath: front ? 'polygon(0 12%, 26% 33%, 50% 56%, 74% 33%, 100% 12%, 100% 100%, 0 100%)' : undefined }}
  />
);

const PaperLayer: React.FC<WrapperLayerProps & { front?: boolean }> = ({ wrapping, isWrapped, front = false }) => {
  const { sheet, opts } = getOpenPaper(wrapping, front);
  const botanical = wrapping.pattern === 'floral';
  const openPaper = useStudioSprite(isWrapped || botanical ? null : sheet, opts);
  if (isWrapped) return <FoldedWrap wrapping={wrapping} front={front} />;
  if (botanical) {
    return front ? null : (
      <img src="/bouquet-trims/wrap-floral-printed-open.webp" alt="" draggable={false}
        className="w-full h-full object-contain pointer-events-none select-none drop-shadow-xl" />
    );
  }
  if (!openPaper) return null;
  return (
    <img
      src={openPaper}
      alt=""
      draggable={false}
      className={`w-full h-full object-contain pointer-events-none select-none ${front ? 'drop-shadow-sm' : 'drop-shadow-xl'}`}
    />
  );
};

export const BouquetWrapperBack: React.FC<WrapperLayerProps> = props => <PaperLayer {...props} />;
export const BouquetWrapperFront: React.FC<WrapperLayerProps> = props => <PaperLayer {...props} front />;

export const MiniWrappingConeArt: React.FC<{
  wrapping: WrappingOption;
  className?: string;
}> = ({ wrapping, className = 'w-14 h-16' }) => (
  <span className={className}><FoldedWrap wrapping={wrapping} /></span>
);

export const RibbonBowArt: React.FC<{
  ribbon: RibbonOption;
  className?: string;
  animateKey?: string;
}> = ({ ribbon, className = 'w-32 h-24', animateKey }) => (
  <img
    key={animateKey}
    src={`/bouquet-trims/${ribbon.id}.webp`}
    alt={ribbon.name}
    draggable={false}
    className={`${className} object-contain select-none pointer-events-none drop-shadow-[0_3px_3px_rgba(44,10,20,0.3)] ${animateKey ? 'animate-ribbon-tie' : ''}`}
  />
);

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
            style={{ color: note.inkColor ?? style.accentColor, fontFamily: 'var(--font-handwritten)' }}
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
