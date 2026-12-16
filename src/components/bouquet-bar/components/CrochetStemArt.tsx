import React, { useMemo, useState } from 'react';
import type { CatalogItem, StemArtKind } from '../types/bouquet';
import {
  STUDIO_ASSETS,
  useStudioSprite,
  type SpriteProcessOptions,
} from '../utils/studioSprites';

interface CrochetStemArtProps {
  item: CatalogItem;
  className?: string;
  showStem?: boolean;
}

export interface CrochetSpriteMapping {
  sheet: string;
  opts: SpriteProcessOptions;
  scaleClass?: string;
}

export function resolveCrochetSprite(
  item: CatalogItem
): CrochetSpriteMapping | null {
  const k: StemArtKind = item.artKind;
  const p = item.primaryColor;
  const sec = item.secondaryColor;
  const acc = item.accentColor;

  // Shared tactile handmade milk-cotton crochet yarn macro grading
  // Crisp stitch unsharp-mask + sculptural loop crevices + warm hand-dyed vibrancy
  // Matte yarn finish (low sheen) so every crochet stitch stays legible and reads
  // as real hand-crocheted cotton rather than glossy fabric.
  const crochetMacro: SpriteProcessOptions = {
    maxSize: 620,
    strictWhiteBg: true,
    detailSharpen: 0.82,
    shadowDeepen: 0.42,
    highlightLift: 0.03,
    vibrancyBoost: 1.22,
    richnessShift: -0.035,
  };

  // Amigurumi companions & topper sticks grading
  const companionMacro: SpriteProcessOptions = {
    maxSize: 480,
    strictWhiteBg: true,
    detailSharpen: 0.4,
    shadowDeepen: 0.22,
    highlightLift: 0.12,
    vibrancyBoost: 1.16,
    richnessShift: -0.02,
  };

  const pUp = p.toUpperCase();
  const isIvoryWhite =
    pUp === '#FFFEF8' ||
    pUp === '#FFFDF7' ||
    pUp === '#FFFFFF' ||
    pUp === '#FAF6EE' ||
    pUp === '#F8F4E8' ||
    pUp === '#F7F3E8' ||
    pUp === '#F6F3EB' ||
    pUp === '#FAF5EC' ||
    pUp === '#FFF8EE';

  switch (k) {
    // Roses -> Handmade Multi-Layered Spiral Milk-Cotton Crochet Rose (Stems Sheet A TL)
    case 'regular-rose':
    case 'xl-rose':
    case 'thai-rose':
    case 'shaded-rose': {
      const isShaded = k === 'shaded-rose' || k === 'thai-rose';
      const baseHex = isShaded ? sec : p;
      const isNativePink =
        !isShaded &&
        (pUp === '#F6B8C6' || pUp === '#F8B8C8');
      return {
        sheet: STUDIO_ASSETS.stemsSheetA,
        opts: {
          ...crochetMacro,
          quadrant: 'tl',
          preserveGreen: true,
          recolorHex: isNativePink
            ? undefined
            : isIvoryWhite
              ? '#F9F5EB'
              : baseHex,
          ombreAccentHex: isNativePink || isIvoryWhite ? undefined : acc,
          baseMidL: 0.78,
          contrastScale: isIvoryWhite ? 0.52 : 1.04,
          richnessShift: isIvoryWhite ? 0.04 : -0.02,
        },
        scaleClass: k === 'xl-rose' ? 'scale-[1.14]' : '',
      };
    }

    // Dahlia, Carnation, Marigold -> Handmade Ruffled Picot-Edge Crochet Carnation / Dahlia (Crochet Luxe Sheet TL)
    case 'dahlia':
    case 'carnation':
    case 'marigold': {
      return {
        sheet: STUDIO_ASSETS.crochetLuxeSheet,
        opts: {
          ...crochetMacro,
          quadrant: 'tl',
          preserveGreen: true,
          recolorHex: isIvoryWhite ? '#F9F5EB' : p,
          ombreAccentHex: isIvoryWhite ? undefined : acc,
          baseMidL: 0.48,
          contrastScale: isIvoryWhite ? 0.48 : 0.98,
          richnessShift: isIvoryWhite ? 0.05 : -0.01,
        },
        scaleClass: k === 'dahlia' ? 'scale-[1.1]' : '',
      };
    }

    // Sunflowers & Van Gogh -> Handmade Double-Petal Crochet Sunflower with Swirled Cocoa Center (Stems Sheet A TR)
    case 'sunflower':
    case 'xl-sunflower':
    case 'vangogh': {
      const isNativeYellow =
        k !== 'vangogh' &&
        (pUp === '#F4BC2E' ||
          pUp === '#F3B422' ||
          pUp === '#F4C430' ||
          pUp === '#F5C942');
      return {
        sheet: STUDIO_ASSETS.stemsSheetA,
        opts: {
          ...crochetMacro,
          quadrant: 'tr',
          preserveGreen: true,
          preserveDarkCenter: true,
          recolorHex: isNativeYellow ? undefined : p,
          ombreAccentHex: k === 'vangogh' ? acc : undefined,
          baseMidL: 0.6,
          contrastScale: 1.02,
        },
        scaleClass: k === 'xl-sunflower' ? 'scale-[1.14]' : '',
      };
    }

    // Regular Closed Tulip -> Handmade Stuffed Amigurumi Crochet Tulip (Stems Sheet A BL)
    case 'regular-tulip': {
      const isNativeButter =
        pUp === '#F5D76E' || pUp === '#F7DE7E' || pUp === '#F5DC7A';
      return {
        sheet: STUDIO_ASSETS.stemsSheetA,
        opts: {
          ...crochetMacro,
          quadrant: 'bl',
          preserveGreen: true,
          recolorHex: isNativeButter
            ? undefined
            : isIvoryWhite
              ? '#FAF5EB'
              : p,
          ombreAccentHex: isNativeButter || isIvoryWhite ? undefined : acc,
          baseMidL: 0.75,
          contrastScale: isIvoryWhite ? 0.48 : 1.02,
          richnessShift: isIvoryWhite ? 0.04 : -0.02,
        },
      };
    }

    // Open Tulip -> Handmade Wire-Edged Open Blooming Crochet Tulip with Yarn Stamens (Crochet Luxe Sheet TR)
    case 'open-tulip': {
      return {
        sheet: STUDIO_ASSETS.crochetLuxeSheet,
        opts: {
          ...crochetMacro,
          quadrant: 'tr',
          preserveGreen: true,
          preserveGoldCenter: true,
          recolorHex: isIvoryWhite ? '#FAF5EB' : p,
          ombreAccentHex: isIvoryWhite ? undefined : acc,
          baseMidL: 0.72,
          contrastScale: isIvoryWhite ? 0.48 : 1.02,
          richnessShift: isIvoryWhite ? 0.04 : -0.02,
        },
      };
    }

    // Heart Tulip & Heart Stick -> Handmade Plush 3D Crochet Puffy Heart on Yarn Stem (Crochet Sticks Sheet TL)
    case 'heart-tulip':
    case 'heart-stick': {
      const isNativeRed = pUp === '#C42034' || pUp === '#B5172C' || pUp === '#C62839';
      return {
        sheet: STUDIO_ASSETS.crochetSticksSheet,
        opts: {
          ...crochetMacro,
          quadrant: 'tl',
          preserveGreen: true,
          recolorHex: isNativeRed ? undefined : isIvoryWhite ? '#FAF5EB' : p,
          ombreAccentHex: isNativeRed || isIvoryWhite ? undefined : acc,
          baseMidL: 0.36,
          contrastScale: isIvoryWhite ? 0.44 : 0.96,
          richnessShift: isIvoryWhite ? 0.04 : -0.01,
        },
      };
    }

    // Lilies -> Handmade 6-Petal Wire-Shaped Crochet Lily with Golden Yarn Stamens
    case 'rapunzel-lily':
    case 'tiger-lily': {
      if (isIvoryWhite) {
        return {
          sheet: STUDIO_ASSETS.stemsSheetA,
          opts: {
            ...crochetMacro,
            quadrant: 'br',
            preserveGreen: true,
            preserveGoldCenter: true,
            recolorHex: '#FAF6EE',
            baseMidL: 0.88,
            contrastScale: 0.56,
            richnessShift: 0.02,
          },
        };
      }
      return {
        sheet: STUDIO_ASSETS.stemsSheetC,
        opts: {
          ...crochetMacro,
          quadrant: 'bl',
          preserveGreen: true,
          preserveGoldCenter: true,
          recolorHex: p,
          ombreAccentHex: acc,
          baseMidL: 0.66,
          contrastScale: 1.02,
        },
      };
    }

    // Cosmos & Cynthia -> Handmade Scalloped-Petal Crochet Cosmos with Yellow Button Center (Stems Sheet C TL)
    case 'cosmos':
    case 'cynthia': {
      return {
        sheet: STUDIO_ASSETS.stemsSheetC,
        opts: {
          ...crochetMacro,
          quadrant: 'tl',
          preserveGreen: true,
          preserveGoldCenter: true,
          recolorHex: isIvoryWhite ? '#FAF6EE' : p,
          ombreAccentHex: isIvoryWhite ? undefined : acc,
          baseMidL: 0.56,
          contrastScale: isIvoryWhite ? 0.46 : 1.0,
          richnessShift: isIvoryWhite ? 0.04 : -0.02,
        },
      };
    }

    // Daisies -> Handmade Crochet Daisy (White uses Stems Sheet B TL; Colored uses Stems Sheet C TR)
    case 'daisy':
    case 'mini-daisy': {
      if (isIvoryWhite) {
        return {
          sheet: STUDIO_ASSETS.stemsSheetB,
          opts: {
            ...crochetMacro,
            quadrant: 'tl',
            preserveGreen: true,
            preserveGoldCenter: true,
            richnessShift: 0,
          },
          scaleClass: k === 'mini-daisy' ? 'scale-[0.88]' : '',
        };
      }
      return {
        sheet: STUDIO_ASSETS.stemsSheetC,
        opts: {
          ...crochetMacro,
          quadrant: 'tr',
          preserveGreen: true,
          preserveGoldCenter: true,
          recolorHex: p,
          ombreAccentHex: acc,
          baseMidL: 0.62,
          contrastScale: 1.0,
        },
        scaleClass: k === 'mini-daisy' ? 'scale-[0.88]' : '',
      };
    }

    // Lotus & Fairy Lotus -> Handmade Sculpted 3D Layered Crochet Lotus (Stems Sheet B TR)
    case 'lotus':
    case 'fairy-lotus': {
      const isNativePink =
        pUp === '#F7B7C8' || pUp === '#F6AEC2' || pUp === '#F59BB6' || pUp === '#F4A9BD';
      return {
        sheet: STUDIO_ASSETS.stemsSheetB,
        opts: {
          ...crochetMacro,
          quadrant: 'tr',
          preserveGreen: true,
          recolorHex: isNativePink ? undefined : p,
          ombreAccentHex: isNativePink ? undefined : acc,
          baseMidL: 0.78,
          contrastScale: 1.04,
        },
      };
    }

    // Lavender & Lavender Heart Stick -> Handmade Bobble-Stitch Puff Crochet Lavender Spike (Stems Sheet B BL)
    case 'lavender':
    case 'lavender-heart-stick': {
      const isNativeLilac =
        pUp === '#B792DE' ||
        pUp === '#B793E0' ||
        pUp === '#A987CF' ||
        pUp === '#B292D8' ||
        pUp === '#C8AEE2';
      return {
        sheet: STUDIO_ASSETS.stemsSheetB,
        opts: {
          ...crochetMacro,
          quadrant: 'bl',
          preserveGreen: true,
          recolorHex: isNativeLilac
            ? undefined
            : isIvoryWhite
              ? '#FAF6EE'
              : p,
          ombreAccentHex: isNativeLilac || isIvoryWhite ? undefined : acc,
          baseMidL: 0.66,
          contrastScale: isIvoryWhite ? 0.48 : 1.02,
          richnessShift: isIvoryWhite ? 0.04 : -0.02,
        },
      };
    }

    // Cherry Blossom, Jasmine, Dancing Lady & Forget Me Not -> Handmade Multi-Blossom Crochet Sprig (Stems Sheet C BR)
    case 'jasmine':
    case 'cherry-blossom':
    case 'dancing-lady':
    case 'forget-me-not': {
      const isNativePink = k === 'cherry-blossom';
      return {
        sheet: STUDIO_ASSETS.stemsSheetC,
        opts: {
          ...crochetMacro,
          quadrant: 'br',
          preserveGreen: true,
          recolorHex: isNativePink
            ? undefined
            : isIvoryWhite || k === 'jasmine'
              ? '#FAF6EE'
              : p,
          ombreAccentHex:
            isNativePink || isIvoryWhite || k === 'jasmine' ? undefined : acc,
          baseMidL: 0.62,
          contrastScale: isIvoryWhite || k === 'jasmine' ? 0.46 : 1.0,
          richnessShift: isIvoryWhite || k === 'jasmine' ? 0.04 : -0.02,
        },
      };
    }

    // Crochet Foliage Fillers -> Handmade Stitched Eucalyptus & Leaf Sprig (Crochet Luxe Sheet BL)
    case 'regular-leaf':
    case 'round-leaf':
    case 'sage-leaf':
    case 'monster-leaf':
    case 'pod':
    case 'twisted-line': {
      return {
        sheet: STUDIO_ASSETS.crochetLuxeSheet,
        opts: {
          ...crochetMacro,
          quadrant: 'bl',
          strictWhiteBg: false,
          removeInteriorPureWhite: true,
          recolorHex: k === 'sage-leaf' || k === 'round-leaf' ? undefined : p,
          recolorStrength: k === 'sage-leaf' || k === 'round-leaf' ? 0 : 0.42,
          baseMidL: 0.56,
          contrastScale: 1.0,
        },
      };
    }

    // Baby's Breath Fillers -> Handmade Crocheted Puff-Blossom Gypsophila Spray (Crochet Luxe Sheet BR)
    case 'baby-breath':
    case 'baby-breath-pearl': {
      return {
        sheet: STUDIO_ASSETS.crochetLuxeSheet,
        opts: {
          ...crochetMacro,
          quadrant: 'br',
          preserveGreen: true,
          tintWhitePomPomsHex: isIvoryWhite ? undefined : p,
          richnessShift: 0,
        },
      };
    }

    // Handmade Crochet Evil Eye Nazar Stick (Crochet Sticks Sheet TR)
    case 'evil-eye-stick':
      return {
        sheet: STUDIO_ASSETS.crochetSticksSheet,
        opts: { ...companionMacro, quadrant: 'tr' },
      };

    // Handmade Crochet Amigurumi Companions (Companions Sheet + Specialty Sticks Sheet)
    case 'char-chick':
      return {
        sheet: STUDIO_ASSETS.companionsSheet,
        opts: { ...companionMacro, quadrant: 'tl' },
      };
    case 'char-bunny':
      return {
        sheet: STUDIO_ASSETS.companionsSheet,
        opts: { ...companionMacro, quadrant: 'tr' },
      };
    case 'char-penguin': {
      const isBlue = pUp === '#A9D6EC' || pUp === '#93CBE6';
      return {
        sheet: STUDIO_ASSETS.companionsSheet,
        opts: {
          ...companionMacro,
          quadrant: 'bl',
          preserveGreen: true,
          preserveWarmBeakAndWhiteBelly: true,
          recolorHex: isBlue ? undefined : p,
          baseMidL: 0.72,
          contrastScale: 1.04,
        },
      };
    }
    case 'char-honey-bee':
      return {
        sheet: STUDIO_ASSETS.companionsSheet,
        opts: { ...companionMacro, quadrant: 'br' },
      };
    case 'char-birthday-cake':
      return {
        sheet: STUDIO_ASSETS.crochetSticksSheet,
        opts: { ...companionMacro, quadrant: 'bl' },
      };
    case 'char-graduation':
    case 'char-birthday-bear':
      return {
        sheet: STUDIO_ASSETS.crochetSticksSheet,
        opts: { ...companionMacro, quadrant: 'br' },
      };

    // Hello Kitty uses its distinctive bow & whisker yarn-textured character illustration
    default:
      return null;
  }
}

/**
 * Renders the verified Shopify/catalogue product photo if mapped (`item.imageUrl`),
 * otherwise renders an authentic handmade milk-cotton crochet studio cutout with
 * crisp stitched yarn texture, crocheted leaves, and yarn-wrapped wire stems.
 */
export const CrochetStemArt: React.FC<CrochetStemArtProps> = ({
  item,
  className = 'w-full h-full',
  showStem = true,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const spriteConfig = useMemo(() => resolveCrochetSprite(item), [item]);
  const spriteUrl = useStudioSprite(
    !item.imageUrl && spriteConfig ? spriteConfig.sheet : null,
    spriteConfig?.opts
  );

  if (item.imageUrl && !imgFailed) {
    return (
      <img
        src={item.imageUrl}
        alt={item.name}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setImgFailed(true)}
        className={`${className} object-contain select-none pointer-events-none drop-shadow-[0_6px_10px_rgba(32,12,18,0.24)]`}
      />
    );
  }

  if (spriteUrl) {
    return (
      <img
        src={spriteUrl}
        alt={item.name}
        draggable={false}
        className={`${className} ${
          spriteConfig?.scaleClass ?? ''
        } object-contain select-none pointer-events-none drop-shadow-[0_5px_9px_rgba(32,12,18,0.24)]`}
      />
    );
  }

  const uid = item.id.replace(/[^a-zA-Z0-9]/g, '');
  const p = item.primaryColor;
  const s = item.secondaryColor;
  const a = item.accentColor;

  return (
    <svg
      viewBox="0 0 120 185"
      className={`${className} select-none overflow-visible drop-shadow-[0_3px_5px_rgba(59,24,32,0.18)]`}
      role="img"
      aria-label={item.name}
    >
      <defs>
        <radialGradient id={`grad-${uid}`} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor={s} />
          <stop offset="68%" stopColor={p} />
          <stop offset="100%" stopColor={a} stopOpacity="0.92" />
        </radialGradient>
        <linearGradient id={`shaded-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={s} />
          <stop offset="52%" stopColor={p} />
          <stop offset="100%" stopColor={a} />
        </linearGradient>
        <pattern
          id={`yarn-${uid}`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 3 Q3 0.5 6 3 M0 6 Q3 3.5 6 6"
            fill="none"
            stroke="rgba(59,24,32,0.14)"
            strokeWidth="0.9"
          />
        </pattern>
      </defs>

      {/* Crocheted yarn-wrapped wire stem + leaves */}
      {showStem && item.artKind !== 'twisted-line' && (
        <g>
          <path
            d="M60 72 Q58 124 60 178"
            fill="none"
            stroke="#5E8B5B"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <path
            d="M60 72 Q58 124 60 178"
            fill="none"
            stroke="#85B580"
            strokeWidth="2.1"
            strokeDasharray="3 4"
            strokeLinecap="round"
          />
          {item.section !== 'fillers' && (
            <>
              <path
                d="M59 124 C42 117, 34 103, 41 96 C48 92, 57 104, 59 116 Z"
                fill="#6B9E68"
                stroke="#487246"
                strokeWidth="1.2"
              />
              <path
                d="M61 136 C77 128, 86 115, 79 107 C72 103, 63 115, 61 128 Z"
                fill="#79AD75"
                stroke="#487246"
                strokeWidth="1.2"
              />
            </>
          )}
        </g>
      )}

      {/* Flower / Filler / Character Head */}
      {renderHead(item.artKind, p, s, a, uid)}
    </svg>
  );
};

function renderHead(
  kind: CatalogItem['artKind'],
  p: string,
  s: string,
  a: string,
  uid: string
) {
  const grad = `url(#grad-${uid})`;
  const shaded = `url(#shaded-${uid})`;
  const yarn = `url(#yarn-${uid})`;

  switch (kind) {
    case 'regular-rose':
    case 'xl-rose':
    case 'thai-rose':
    case 'shaded-rose': {
      const rScale = kind === 'xl-rose' ? 1.18 : kind === 'thai-rose' ? 1.08 : 1;
      const fillPrimary = kind === 'shaded-rose' ? shaded : grad;
      return (
        <g transform={`translate(60 54) scale(${rScale})`}>
          {/* Outer crocheted rose petals */}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <ellipse
                cx="0"
                cy="-18"
                rx="17"
                ry="14"
                fill={fillPrimary}
                stroke={a}
                strokeWidth="1.4"
              />
              <ellipse cx="0" cy="-18" rx="16" ry="13" fill={yarn} />
            </g>
          ))}
          {/* Mid layered spiral petals */}
          {[30, 102, 174, 246, 318].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <ellipse
                cx="0"
                cy="-11"
                rx="13"
                ry="10.5"
                fill={p}
                stroke={a}
                strokeWidth="1.3"
              />
              <ellipse cx="0" cy="-11" rx="12" ry="9.5" fill={yarn} />
            </g>
          ))}
          {/* Inner swirl */}
          <circle cx="0" cy="0" r="12" fill={s} stroke={a} strokeWidth="1.4" />
          <path
            d="M-6 -2 C-6 -8, 6 -8, 7 -1 C8 6, -4 8, -4 2 C-4 -2, 3 -3, 2 1"
            fill="none"
            stroke={a}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {kind === 'thai-rose' && (
            <circle cx="0" cy="0" r="4" fill={s} stroke={a} strokeWidth="1" />
          )}
        </g>
      );
    }

    case 'sunflower':
    case 'xl-sunflower': {
      const petals = kind === 'xl-sunflower' ? 16 : 12;
      const scale = kind === 'xl-sunflower' ? 1.16 : 1;
      return (
        <g transform={`translate(60 54) scale(${scale})`}>
          {/* Back layer petals for double-layered XL sunflower */}
          {kind === 'xl-sunflower' &&
            Array.from({ length: petals }).map((_, i) => (
              <g
                key={`b-${i}`}
                transform={`rotate(${(360 / petals) * i + 11})`}
              >
                <path
                  d="M0 -14 C7 -24, 6 -36, 0 -41 C-6 -36, -7 -24, 0 -14 Z"
                  fill={s}
                  stroke={a}
                  strokeWidth="1.1"
                />
              </g>
            ))}
          {/* Front crochet petals */}
          {Array.from({ length: petals }).map((_, i) => (
            <g key={`f-${i}`} transform={`rotate(${(360 / petals) * i})`}>
              <path
                d="M0 -12 C7 -22, 6 -33, 0 -37 C-6 -33, -7 -22, 0 -12 Z"
                fill={p}
                stroke={a}
                strokeWidth="1.2"
              />
              <path
                d="M0 -12 C7 -22, 6 -33, 0 -37 C-6 -33, -7 -22, 0 -12 Z"
                fill={yarn}
              />
            </g>
          ))}
          {/* Crocheted brown seed cushion */}
          <circle cx="0" cy="0" r="16.5" fill={a} stroke="#3B1F11" strokeWidth="1.5" />
          <circle
            cx="0"
            cy="0"
            r="12"
            fill="none"
            stroke="rgba(255,245,204,0.3)"
            strokeWidth="1.4"
            strokeDasharray="2.5 2.5"
          />
          <circle
            cx="0"
            cy="0"
            r="6.5"
            fill="none"
            stroke="rgba(255,245,204,0.35)"
            strokeWidth="1.4"
            strokeDasharray="2 2"
          />
        </g>
      );
    }

    case 'regular-tulip':
      return (
        <g transform="translate(60 54)">
          <path
            d="M-19 -20 C-22 6, -12 22, 0 23 C12 22, 22 6, 19 -20 C12 -10, 6 -24, 0 -27 C-6 -24, -12 -10, -19 -20 Z"
            fill={grad}
            stroke={a}
            strokeWidth="1.5"
          />
          <path
            d="M-19 -20 C-22 6, -12 22, 0 23 C12 22, 22 6, 19 -20 C12 -10, 6 -24, 0 -27 C-6 -24, -12 -10, -19 -20 Z"
            fill={yarn}
          />
          <path
            d="M-9 -17 C-10 2, -5 16, 0 22 M9 -17 C10 2, 5 16, 0 22"
            fill="none"
            stroke={a}
            strokeOpacity="0.45"
            strokeWidth="1.4"
          />
        </g>
      );

    case 'open-tulip':
      return (
        <g transform="translate(60 54)">
          <path
            d="M0 22 C-24 16, -34 -4, -22 -24 C-11 -16, -6 -6, 0 12 Z"
            fill={p}
            stroke={a}
            strokeWidth="1.4"
          />
          <path
            d="M0 22 C24 16, 34 -4, 22 -24 C11 -16, 6 -6, 0 12 Z"
            fill={p}
            stroke={a}
            strokeWidth="1.4"
          />
          <path
            d="M-15 -19 C-18 4, -9 21, 0 23 C9 21, 18 4, 15 -19 C6 -29, -6 -29, -15 -19 Z"
            fill={grad}
            stroke={a}
            strokeWidth="1.5"
          />
          <path
            d="M-15 -19 C-18 4, -9 21, 0 23 C9 21, 18 4, 15 -19 C6 -29, -6 -29, -15 -19 Z"
            fill={yarn}
          />
          <circle cx="0" cy="-6" r="4" fill="#F5D76E" stroke={a} strokeWidth="0.9" />
        </g>
      );

    case 'heart-tulip':
      return (
        <g transform="translate(60 54)">
          <path
            d="M0 24 C-26 8, -32 -14, -15 -24 C-6 -29, 0 -20, 0 -14 C0 -20, 6 -29, 15 -24 C32 -14, 26 8, 0 24 Z"
            fill={grad}
            stroke={a}
            strokeWidth="1.6"
          />
          <path
            d="M0 24 C-26 8, -32 -14, -15 -24 C-6 -29, 0 -20, 0 -14 C0 -20, 6 -29, 15 -24 C32 -14, 26 8, 0 24 Z"
            fill={yarn}
          />
          <path
            d="M-10 -12 C-8 -17, -2 -16, 0 -10"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      );

    case 'rapunzel-lily':
    case 'tiger-lily':
      return (
        <g transform="translate(60 52)">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <path
                d="M0 -4 C12 -14, 12 -32, 0 -38 C-12 -32, -12 -14, 0 -4 Z"
                fill={shaded}
                stroke={a}
                strokeWidth="1.2"
              />
              <path
                d="M0 -4 C12 -14, 12 -32, 0 -38 C-12 -32, -12 -14, 0 -4 Z"
                fill={yarn}
              />
              {kind === 'tiger-lily' && (
                <>
                  <circle cx="-2.5" cy="-16" r="1.4" fill={a} />
                  <circle cx="2.5" cy="-21" r="1.4" fill={a} />
                  <circle cx="0" cy="-12" r="1.2" fill={a} />
                </>
              )}
            </g>
          ))}
          {/* Stamens */}
          {[-10, 0, 10].map((ang) => (
            <g key={ang} transform={`rotate(${ang})`}>
              <line x1="0" y1="0" x2="0" y2="-16" stroke="#FCE08B" strokeWidth="1.6" />
              <ellipse cx="0" cy="-17" rx="2.5" ry="1.5" fill={a} />
            </g>
          ))}
          <circle cx="0" cy="0" r="6" fill={s} stroke={a} strokeWidth="1.2" />
        </g>
      );

    case 'cosmos':
    case 'cynthia':
      return (
        <g transform="translate(60 54)">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <path
                d="M-5 -8 L-9 -31 Q0 -36 9 -31 L5 -8 Z"
                fill={grad}
                stroke={a}
                strokeOpacity="0.65"
                strokeWidth="1.1"
              />
              <path d="M-5 -8 L-9 -31 Q0 -36 9 -31 L5 -8 Z" fill={yarn} />
            </g>
          ))}
          <circle cx="0" cy="0" r="10.5" fill={a} stroke="#B87A19" strokeWidth="1.2" />
          <circle cx="-3" cy="-2" r="1.6" fill="#FFF5CC" />
          <circle cx="3" cy="2" r="1.6" fill="#FFF5CC" />
          <circle cx="2" cy="-3" r="1.4" fill="#FFF5CC" />
        </g>
      );

    case 'lotus':
    case 'fairy-lotus':
      return (
        <g transform="translate(60 54)">
          {/* Wide lower lotus petals */}
          {[-54, -28, 0, 28, 54].map((deg) => (
            <g key={`o-${deg}`} transform={`rotate(${deg})`}>
              <path
                d="M0 16 C-13 4, -13 -22, 0 -34 C13 -22, 13 4, 0 16 Z"
                fill={shaded}
                stroke={s === p ? '#C96A8B' : p}
                strokeWidth="1.3"
              />
              <path
                d="M0 16 C-13 4, -13 -22, 0 -34 C13 -22, 13 4, 0 16 Z"
                fill={yarn}
              />
            </g>
          ))}
          {/* Inner cupped petals */}
          {[-24, 0, 24].map((deg) => (
            <g key={`i-${deg}`} transform={`rotate(${deg})`}>
              <path
                d="M0 14 C-10 2, -9 -18, 0 -27 C9 -18, 10 2, 0 14 Z"
                fill={s}
                stroke={p}
                strokeWidth="1.2"
              />
            </g>
          ))}
          <ellipse cx="0" cy="8" rx="12" ry="6" fill={a} stroke="#C79221" strokeWidth="1.1" />
          {kind === 'fairy-lotus' && (
            <>
              <circle cx="-18" cy="-22" r="2.6" fill="#FFF5CC" stroke={a} strokeWidth="0.9" />
              <circle cx="19" cy="-20" r="2.6" fill="#FFF5CC" stroke={a} strokeWidth="0.9" />
              <circle cx="0" cy="-34" r="3" fill="#FFF5CC" stroke={a} strokeWidth="0.9" />
            </>
          )}
        </g>
      );

    case 'vangogh':
      return (
        <g transform="translate(60 54)">
          {Array.from({ length: 14 }).map((_, i) => (
            <g key={i} transform={`rotate(${(360 / 14) * i})`}>
              <path
                d="M0 -12 C7 -21, 9 -32, 2 -36 C-5 -32, -7 -21, 0 -12 Z"
                fill={i % 2 === 0 ? p : s}
                stroke={a}
                strokeWidth="1.2"
              />
            </g>
          ))}
          <circle cx="0" cy="0" r="15" fill={a} stroke="#F5C942" strokeWidth="2" />
          <path
            d="M-8 0 C-8 -7, 8 -7, 8 0 C8 6, -4 6, -4 1"
            fill="none"
            stroke="#F5D76E"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="-5" cy="-6" r="1.8" fill="#FFF5CC" />
          <circle cx="6" cy="5" r="1.8" fill="#FFF5CC" />
        </g>
      );

    case 'carnation':
    case 'marigold':
      return (
        <g transform="translate(60 54)">
          {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <circle
                cx="0"
                cy="-18"
                r="11.5"
                fill={grad}
                stroke={a}
                strokeWidth="1.2"
              />
            </g>
          ))}
          {[18, 78, 138, 198, 258, 318].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <circle cx="0" cy="-10" r="9.5" fill={p} stroke={a} strokeWidth="1.1" />
              <circle cx="0" cy="-10" r="9" fill={yarn} />
            </g>
          ))}
          <circle cx="0" cy="0" r="10" fill={s} stroke={a} strokeWidth="1.2" />
          <circle cx="0" cy="0" r="9.5" fill={yarn} />
        </g>
      );

    case 'daisy':
    case 'mini-daisy': {
      const sc = kind === 'mini-daisy' ? 0.72 : 1;
      return (
        <g transform={`translate(60 54) scale(${sc})`}>
          {Array.from({ length: 12 }).map((_, i) => (
            <g key={i} transform={`rotate(${i * 30})`}>
              <ellipse
                cx="0"
                cy="-22"
                rx="6.2"
                ry="14.5"
                fill={p}
                stroke="#D9CEB8"
                strokeWidth="1.2"
              />
              <ellipse cx="0" cy="-22" rx="5.5" ry="13.5" fill={yarn} />
            </g>
          ))}
          <circle cx="0" cy="0" r="11.5" fill={a} stroke="#C9921D" strokeWidth="1.3" />
          <circle cx="0" cy="0" r="11" fill={yarn} />
        </g>
      );
    }

    case 'dahlia':
      return (
        <g transform="translate(60 54) scale(1.1)">
          {Array.from({ length: 16 }).map((_, i) => (
            <g key={`o-${i}`} transform={`rotate(${(360 / 16) * i})`}>
              <ellipse cx="0" cy="-23" rx="6" ry="13" fill={p} stroke={a} strokeWidth="1.1" />
            </g>
          ))}
          {Array.from({ length: 12 }).map((_, i) => (
            <g key={`m-${i}`} transform={`rotate(${(360 / 12) * i + 15})`}>
              <ellipse cx="0" cy="-14" rx="5.2" ry="10" fill={s} stroke={a} strokeWidth="1.1" />
            </g>
          ))}
          <circle cx="0" cy="0" r="9" fill={a} />
          <circle cx="0" cy="0" r="4.5" fill={s} />
        </g>
      );

    case 'lavender':
      return (
        <g transform="translate(60 56)">
          {[-34, -24, -14, -4, 6].map((y, idx) => (
            <g key={y} transform={`translate(0 ${y})`}>
              <ellipse
                cx={idx % 2 === 0 ? -7 : -6}
                cy="0"
                rx="6.5"
                ry="5"
                fill={p}
                stroke={a}
                strokeWidth="1.1"
              />
              <ellipse
                cx={idx % 2 === 0 ? 7 : 6}
                cy="-2"
                rx="6.5"
                ry="5"
                fill={s}
                stroke={a}
                strokeWidth="1.1"
              />
              <ellipse cx="0" cy="-4" rx="6" ry="5.2" fill={p} stroke={a} strokeWidth="1.1" />
            </g>
          ))}
        </g>
      );

    case 'jasmine':
    case 'cherry-blossom':
      return (
        <g transform="translate(60 56)">
          {[
            { x: 0, y: -20, sc: 0.92 },
            { x: -16, y: 2, sc: 0.85 },
            { x: 16, y: 5, sc: 0.85 },
          ].map((pos, idx) => (
            <g key={idx} transform={`translate(${pos.x} ${pos.y}) scale(${pos.sc})`}>
              {[0, 72, 144, 216, 288].map((deg) => (
                <g key={deg} transform={`rotate(${deg})`}>
                  <ellipse
                    cx="0"
                    cy="-11"
                    rx="6.8"
                    ry="10.5"
                    fill={p}
                    stroke={kind === 'jasmine' ? '#D8CEB8' : a}
                    strokeWidth="1.1"
                  />
                </g>
              ))}
              <circle cx="0" cy="0" r="4.5" fill={a} />
            </g>
          ))}
        </g>
      );

    // FILLERS
    case 'regular-leaf':
    case 'round-leaf':
    case 'sage-leaf':
      return (
        <g transform="translate(60 56)">
          {[
            { x: -12, y: -22, r: -30 },
            { x: 12, y: -14, r: 30 },
            { x: -13, y: 2, r: -35 },
            { x: 13, y: 10, r: 35 },
            { x: 0, y: -32, r: 0 },
          ].map((leaf, i) => (
            <g key={i} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.r})`}>
              {kind === 'round-leaf' ? (
                <circle cx="0" cy="0" r="11" fill={p} stroke={a} strokeWidth="1.3" />
              ) : (
                <path
                  d="M0 -14 C10 -6, 10 8, 0 14 C-10 8, -10 -6, 0 -14 Z"
                  fill={p}
                  stroke={a}
                  strokeWidth="1.3"
                />
              )}
              <line x1="0" y1="-8" x2="0" y2="10" stroke={s} strokeWidth="1.3" />
            </g>
          ))}
        </g>
      );

    case 'monster-leaf':
      return (
        <g transform="translate(60 52)">
          <path
            d="M0 -34 C24 -30, 32 -6, 24 16 C17 28, 7 30, 0 26 C-7 30, -17 28, -24 16 C-32 -6, -24 -30, 0 -34 Z"
            fill={p}
            stroke={a}
            strokeWidth="1.6"
          />
          <path
            d="M0 -34 C24 -30, 32 -6, 24 16 C17 28, 7 30, 0 26 C-7 30, -17 28, -24 16 C-32 -6, -24 -30, 0 -34 Z"
            fill={yarn}
          />
          {/* Cutouts */}
          <ellipse cx="-14" cy="-8" rx="6" ry="3" fill="#FFFEF8" opacity="0.88" />
          <ellipse cx="14" cy="-8" rx="6" ry="3" fill="#FFFEF8" opacity="0.88" />
          <ellipse cx="-13" cy="6" rx="5.5" ry="2.8" fill="#FFFEF8" opacity="0.88" />
          <ellipse cx="13" cy="6" rx="5.5" ry="2.8" fill="#FFFEF8" opacity="0.88" />
          <line x1="0" y1="-26" x2="0" y2="26" stroke={s} strokeWidth="2.2" />
        </g>
      );

    case 'baby-breath':
    case 'baby-breath-pearl':
      return (
        <g transform="translate(60 56)">
          <path
            d="M0 24 L-18 -12 M0 24 L18 -10 M0 24 L0 -26 M0 8 L-24 6 M0 8 L24 4"
            stroke="#6C9A6A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {[
            [-18, -14],
            [-8, -26],
            [6, -28],
            [18, -12],
            [-24, 4],
            [24, 2],
            [0, -10],
            [-12, 2],
            [12, 0],
          ].map(([cx, cy], i) => (
            <g key={i} transform={`translate(${cx} ${cy})`}>
              <circle
                cx="0"
                cy="0"
                r={kind === 'baby-breath-pearl' ? 6.2 : 5.5}
                fill={p}
                stroke={kind === 'baby-breath-pearl' ? a : '#D8CFC0'}
                strokeWidth="1.1"
              />
              {kind === 'baby-breath-pearl' && (
                <circle cx="-1.8" cy="-1.8" r="2" fill="#FFFFFF" opacity="0.85" />
              )}
            </g>
          ))}
        </g>
      );

    case 'heart-stick':
    case 'lavender-heart-stick':
      return (
        <g transform="translate(60 54)">
          {kind === 'lavender-heart-stick' &&
            [-4, 8, 19].map((y) => (
              <g key={y} transform={`translate(0 ${y})`}>
                <ellipse cx="-7" cy="0" rx="5" ry="3.5" fill={s} stroke="#8D66BD" strokeWidth="0.9" />
                <ellipse cx="7" cy="0" rx="5" ry="3.5" fill={s} stroke="#8D66BD" strokeWidth="0.9" />
              </g>
            ))}
          <path
            d="M0 10 C-22 -4, -26 -24, -12 -30 C-4 -33, 0 -25, 0 -20 C0 -25, 4 -33, 12 -30 C26 -24, 22 -4, 0 10 Z"
            fill={grad}
            stroke={a}
            strokeWidth="1.6"
          />
          <path
            d="M0 10 C-22 -4, -26 -24, -12 -30 C-4 -33, 0 -25, 0 -20 C0 -25, 4 -33, 12 -30 C26 -24, 22 -4, 0 10 Z"
            fill={yarn}
          />
        </g>
      );

    case 'evil-eye-stick':
      return (
        <g transform="translate(60 52)">
          <circle cx="0" cy="0" r="24" fill={p} stroke={a} strokeWidth="2" />
          <circle cx="0" cy="0" r="17" fill="#FFFEF8" />
          <circle cx="0" cy="0" r="11" fill={s} />
          <circle cx="0" cy="0" r="5.5" fill={a} />
          <circle cx="-2.2" cy="-2.2" r="2" fill="#FFFFFF" />
        </g>
      );

    case 'dancing-lady':
    case 'forget-me-not':
      return (
        <g transform="translate(60 56)">
          <path d="M0 24 Q-8 0 2 -28" fill="none" stroke="#6B9B68" strokeWidth="2.4" />
          {[
            [-14, -18],
            [12, -24],
            [-15, 2],
            [14, -4],
            [0, -10],
          ].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              {[0, 72, 144, 216, 288].map((deg) => (
                <circle
                  key={deg}
                  cx={Math.cos((deg * Math.PI) / 180) * 6}
                  cy={Math.sin((deg * Math.PI) / 180) * 6}
                  r="4.6"
                  fill={p}
                  stroke={s}
                  strokeWidth="0.9"
                />
              ))}
              <circle cx="0" cy="0" r="3.4" fill={a} />
            </g>
          ))}
        </g>
      );

    case 'twisted-line':
      return (
        <g>
          <path
            d="M60 176 C45 152, 78 134, 58 112 C40 92, 80 74, 56 54 C38 38, 74 22, 60 12"
            fill="none"
            stroke={p}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M60 176 C45 152, 78 134, 58 112 C40 92, 80 74, 56 54 C38 38, 74 22, 60 12"
            fill="none"
            stroke={s}
            strokeWidth="2.2"
            strokeDasharray="4 5"
            strokeLinecap="round"
          />
        </g>
      );

    case 'pod':
      return (
        <g transform="translate(60 52)">
          <path
            d="M0 -24 C16 -14, 18 14, 0 22 C-18 14, -16 -14, 0 -24 Z"
            fill={p}
            stroke={a}
            strokeWidth="1.5"
          />
          <path
            d="M0 -24 C16 -14, 18 14, 0 22 C-18 14, -16 -14, 0 -24 Z"
            fill={yarn}
          />
          <path d="M-8 -18 L0 -30 L8 -18" fill="none" stroke={a} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    // AMIGURUMI CHARACTERS
    case 'char-chick':
      return (
        <g transform="translate(60 54)">
          <circle cx="0" cy="0" r="24" fill={p} stroke="#D8A728" strokeWidth="1.6" />
          <circle cx="0" cy="0" r="23" fill={yarn} />
          <ellipse cx="-22" cy="4" rx="7" ry="10" fill={p} stroke="#D8A728" strokeWidth="1.2" />
          <ellipse cx="22" cy="4" rx="7" ry="10" fill={p} stroke="#D8A728" strokeWidth="1.2" />
          <circle cx="-8" cy="-4" r="3" fill="#2A1A14" />
          <circle cx="8" cy="-4" r="3" fill="#2A1A14" />
          <circle cx="-9" cy="-5" r="1" fill="#FFFFFF" />
          <circle cx="7" cy="-5" r="1" fill="#FFFFFF" />
          <polygon points="-5,2 5,2 0,9" fill={a} />
          <ellipse cx="-13" cy="2" rx="3.5" ry="2" fill="#F4A3B3" opacity="0.7" />
          <ellipse cx="13" cy="2" rx="3.5" ry="2" fill="#F4A3B3" opacity="0.7" />
        </g>
      );

    case 'char-hello-kitty':
      return (
        <g transform="translate(60 54)">
          <polygon points="-22,-10 -24,-28 -8,-20" fill={p} stroke="#D9CEBF" strokeWidth="1.4" />
          <polygon points="22,-10 24,-28 8,-20" fill={p} stroke="#D9CEBF" strokeWidth="1.4" />
          <ellipse cx="0" cy="0" rx="25" ry="21" fill={p} stroke="#D9CEBF" strokeWidth="1.5" />
          <ellipse cx="0" cy="0" rx="24" ry="20" fill={yarn} />
          {/* Signature pink bow */}
          <ellipse cx="12" cy="-18" rx="6" ry="4.5" fill={s} />
          <ellipse cx="22" cy="-14" rx="6" ry="4.5" fill={s} />
          <circle cx="17" cy="-16" r="3.5" fill="#C93F68" />
          <circle cx="-9" cy="0" r="2.6" fill="#2A1A14" />
          <circle cx="9" cy="0" r="2.6" fill="#2A1A14" />
          <ellipse cx="0" cy="5" rx="3.5" ry="2.4" fill={a} />
          <path d="M-28 -2 L-19 0 M-28 4 L-19 4 M28 -2 L19 0 M28 4 L19 4" stroke="#4D3A3C" strokeWidth="1.3" />
        </g>
      );

    case 'char-penguin':
      return (
        <g transform="translate(60 54)">
          <ellipse cx="0" cy="2" rx="23" ry="25" fill={p} stroke="rgba(59,24,32,0.22)" strokeWidth="1.4" />
          <ellipse cx="0" cy="2" rx="22" ry="24" fill={yarn} />
          <ellipse cx="0" cy="7" rx="15" ry="16" fill={s} />
          <ellipse cx="-23" cy="6" rx="6" ry="12" transform="rotate(14 -23 6)" fill={p} />
          <ellipse cx="23" cy="6" rx="6" ry="12" transform="rotate(-14 23 6)" fill={p} />
          <circle cx="-8" cy="-4" r="2.8" fill="#2A1A14" />
          <circle cx="8" cy="-4" r="2.8" fill="#2A1A14" />
          <polygon points="-5,1 5,1 0,7" fill={a} />
          <ellipse cx="-12" cy="1" rx="3" ry="1.8" fill="#F4A3B3" opacity="0.7" />
          <ellipse cx="12" cy="1" rx="3" ry="1.8" fill="#F4A3B3" opacity="0.7" />
        </g>
      );

    case 'char-birthday-cake':
      return (
        <g transform="translate(60 56)">
          <rect x="-22" y="-8" width="44" height="28" rx="6" fill={p} stroke="#D4BC88" strokeWidth="1.5" />
          <path d="M-22 -4 Q-15 6 -8 -2 Q0 7 8 -2 Q15 6 22 -4 L22 -11 Q22 -16 16 -16 L-16 -16 Q-22 -16 -22 -11 Z" fill={s} stroke="#D16D8D" strokeWidth="1.2" />
          <rect x="-3" y="-30" width="6" height="14" rx="2" fill="#D9EEF5" stroke="#7FB1C8" strokeWidth="1" />
          <path d="M0 -39 C4 -35, 4 -31, 0 -30 C-4 -31, -4 -35, 0 -39 Z" fill="#F5A623" />
          <circle cx="-11" cy="-13" r="3" fill={a} />
          <circle cx="11" cy="-13" r="3" fill={a} />
          <circle cx="-7" cy="8" r="2.2" fill="#2A1A14" />
          <circle cx="7" cy="8" r="2.2" fill="#2A1A14" />
          <path d="M-3 11 Q0 14 3 11" fill="none" stroke="#811B2B" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'char-bunny':
      return (
        <g transform="translate(60 58)">
          <ellipse cx="-10" cy="-26" rx="6.5" ry="17" transform="rotate(-10 -10 -26)" fill={p} stroke="#D4C7B0" strokeWidth="1.3" />
          <ellipse cx="-10" cy="-26" rx="3.2" ry="11" transform="rotate(-10 -10 -26)" fill={s} />
          <ellipse cx="10" cy="-26" rx="6.5" ry="17" transform="rotate(10 10 -26)" fill={p} stroke="#D4C7B0" strokeWidth="1.3" />
          <ellipse cx="10" cy="-26" rx="3.2" ry="11" transform="rotate(10 10 -26)" fill={s} />
          <circle cx="0" cy="0" r="21" fill={p} stroke="#D4C7B0" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="20" fill={yarn} />
          <circle cx="-8" cy="-3" r="2.7" fill="#2A1A14" />
          <circle cx="8" cy="-3" r="2.7" fill="#2A1A14" />
          <ellipse cx="0" cy="2" rx="2.6" ry="1.8" fill="#E889A5" />
          <path d="M-4 6 Q0 9 4 6" fill="none" stroke={a} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );

    case 'char-honey-bee':
      return (
        <g transform="translate(60 54)">
          <ellipse cx="-10" cy="-20" rx="9" ry="12" transform="rotate(-25 -10 -20)" fill={a} stroke="#9DC4DB" strokeWidth="1.2" />
          <ellipse cx="10" cy="-20" rx="9" ry="12" transform="rotate(25 10 -20)" fill={a} stroke="#9DC4DB" strokeWidth="1.2" />
          <ellipse cx="0" cy="0" rx="24" ry="19" fill={p} stroke="#B8881C" strokeWidth="1.5" />
          <path d="M-8 -18 L-8 18 M6 -18 L6 18" stroke={s} strokeWidth="5.5" />
          <ellipse cx="0" cy="0" rx="23" ry="18" fill={yarn} />
          <circle cx="-14" cy="-2" r="2.8" fill="#2A1A14" />
          <circle cx="-15" cy="-3" r="1" fill="#FFFFFF" />
          <ellipse cx="-14" cy="4" rx="3" ry="1.8" fill="#F4A3B3" />
        </g>
      );

    case 'char-graduation':
      return (
        <g transform="translate(60 56)">
          <circle cx="-15" cy="-14" r="7" fill={p} stroke="#A87A50" strokeWidth="1.2" />
          <circle cx="15" cy="-14" r="7" fill={p} stroke="#A87A50" strokeWidth="1.2" />
          <circle cx="0" cy="2" r="20" fill={p} stroke="#A87A50" strokeWidth="1.4" />
          <circle cx="0" cy="2" r="19" fill={yarn} />
          {/* Mortarboard graduation cap */}
          <polygon points="0,-29 24,-20 0,-12 -24,-20" fill={s} />
          <line x1="20" y1="-20" x2="22" y2="-6" stroke={a} strokeWidth="2.4" />
          <circle cx="22" cy="-5" r="2.6" fill={a} />
          <circle cx="-7" cy="0" r="2.6" fill="#2A1A14" />
          <circle cx="7" cy="0" r="2.6" fill="#2A1A14" />
          <ellipse cx="0" cy="7" rx="7" ry="5" fill="#F5E4D0" />
          <circle cx="0" cy="5" r="2.2" fill="#4A2E1B" />
        </g>
      );

    case 'char-birthday-bear':
      return (
        <g transform="translate(60 58)">
          <circle cx="-15" cy="-12" r="7.5" fill={p} stroke="#9B6E47" strokeWidth="1.2" />
          <circle cx="15" cy="-12" r="7.5" fill={p} stroke="#9B6E47" strokeWidth="1.2" />
          <circle cx="0" cy="2" r="20" fill={p} stroke="#9B6E47" strokeWidth="1.4" />
          <circle cx="0" cy="2" r="19" fill={yarn} />
          {/* Birthday party hat */}
          <polygon points="0,-36 12,-14 -12,-14" fill={s} stroke="#540E1A" strokeWidth="1.2" />
          <circle cx="0" cy="-36" r="4" fill={a} />
          <circle cx="-3" cy="-22" r="2" fill={a} />
          <circle cx="4" cy="-18" r="2" fill="#F8D9D8" />
          <circle cx="-7" cy="0" r="2.6" fill="#2A1A14" />
          <circle cx="7" cy="0" r="2.6" fill="#2A1A14" />
          <ellipse cx="0" cy="7" rx="7" ry="5" fill="#F7E8D4" />
          <circle cx="0" cy="5" r="2.2" fill="#4A2E1B" />
        </g>
      );
  }
}
