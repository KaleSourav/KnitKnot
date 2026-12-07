import { useEffect, useState } from 'react';

/**
 * Photorealistic Studio Sprite Processor & Colour Grading Engine
 *
 * Slices 2x2 studio photography sheets into individual objects, removes exterior
 * white studio backgrounds and neutral studio drop shadows via edge-seeded BFS
 * flood-fill (preserving interior white petals, bunnies, daisies, and paper
 * receipts), and applies perceptual luminance-preserving cotton-yarn,
 * liquid-satin silk, galvanized-crate, and crinkled-paper recoloring.
 */

import backdropAsset from '../assets/images/studio_room_maroon_butter_1796215640206.jpg';
import cashRegisterAsset from '../assets/images/vintage_register_knotsnco_1795924658919.jpg';
import stemsSheetAAsset from '../assets/images/crochet_stems_sheet_a_1795924661115.jpg';
import stemsSheetBAsset from '../assets/images/crochet_stems_sheet_b_1795924661787.jpg';
import stemsSheetCAsset from '../assets/images/crochet_blooms_colored_sheet_1796214400328.jpg';
import botanicalSheetAAsset from '../assets/images/real_botanical_sheet_a_1796442496232.jpg';
import botanicalSheetBAsset from '../assets/images/real_botanical_sheet_b_1796442498429.jpg';
import botanicalSheetCAsset from '../assets/images/real_botanical_sheet_c_1796442499028.jpg';
import companionsSheetAsset from '../assets/images/crochet_companions_sheet_1795924663910.jpg';
import propsSheetAsset from '../assets/images/bouquet_props_sheet_1795924665805.jpg';
import wrappersSheetAsset from '../assets/images/vibrant_bouquet_wrappers_1795928578695.jpg';
import luxuryWrapSheetAsset from '../assets/images/luxury_boutique_wrap_sheet_1796443726135.jpg';
import shinyPropsSheetAsset from '../assets/images/shiny_ribbons_and_crates_1795928580659.jpg';
import detailedPapersCardsSheetAsset from '../assets/images/detailed_floral_papers_and_cards_1795972772380.jpg';

export const STUDIO_ASSETS = {
  backdrop: backdropAsset,
  cashRegister: cashRegisterAsset,
  stemsSheetA: stemsSheetAAsset,
  stemsSheetB: stemsSheetBAsset,
  stemsSheetC: stemsSheetCAsset,
  botanicalSheetA: botanicalSheetAAsset,
  botanicalSheetB: botanicalSheetBAsset,
  botanicalSheetC: botanicalSheetCAsset,
  companionsSheet: companionsSheetAsset,
  propsSheet: propsSheetAsset,
  wrappersSheet: wrappersSheetAsset,
  luxuryWrapSheet: luxuryWrapSheetAsset,
  shinyPropsSheet: shinyPropsSheetAsset,
  detailedPapersCardsSheet: detailedPapersCardsSheetAsset,
} as const;

export type SheetQuadrant = 'full' | 'tl' | 'tr' | 'bl' | 'br';

export interface SpriteProcessOptions {
  quadrant?: SheetQuadrant;
  maxSize?: number;
  recolorHex?: string;
  recolorStrength?: number; // 0..1
  baseMidL?: number; // reference lightness of source material
  contrastScale?: number;
  preserveGreen?: boolean;
  preserveDarkCenter?: boolean;
  preserveGoldCenter?: boolean;
  preserveWarmBeakAndWhiteBelly?: boolean;
  preserveSilverBucket?: boolean;
  removeInteriorWhite?: boolean;
  removeInteriorWhiteMinY?: number; // normalized 0..1 min Y to keep upper metallic bucket rims intact
  removeInteriorPureWhite?: boolean; // removes tiny trapped pure #FFFFFF loops inside feathery fronds & branching stems
  strictWhiteBg?: boolean; // tight corner-sampled pure-white cutout so white/pastel petals stay 100% crisp
  coneSplit?: 'none' | 'front' | 'open-front';
  tintWhitePomPomsHex?: string;
  vibrancyBoost?: number; // e.g. 1.25 for jewel-bright sunlit yarn/paper colors
  detailSharpen?: number; // 0..1.2 unsharp-mask micro-texture sharpening (yarn stitches, paper fibers, metal grain)
  shadowDeepen?: number; // 0..0.45 deepens shadow crevices for sculptural depth
  highlightLift?: number; // 0..0.3 lifts sunlit ridges & silk sheen
  ombreAccentHex?: string; // optional darker petal-crevice tint for multi-tone realistic flowers
  richnessShift?: number; // negative shifts pastels slightly deeper & richer (-0.04..-0.10)
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHsl(r: number, g: number, b: number): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s, l };
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = Math.round(Math.max(0, Math.min(1, l)) * 255);
    return { r: v, g: v, b: v };
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  return {
    r: Math.round(hue2rgb(hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(hn) * 255),
    b: Math.round(hue2rgb(hn - 1 / 3) * 255),
  };
}

/**
 * Computes the front V-rim cut line (normalized Y 0..1) for the wide fluted
 * wrapped crinkled florist cone so flowers nestle lushly behind the front
 * folded collar and in front of the scalloped flared back collar.
 */
export function getConeFrontRimY(nx: number): number {
  const distFromCenter = Math.min(1, Math.abs(nx - 0.5) * 2.15);
  // Wide flared front V-collar dips gently in the middle (~0.495) and rises along diagonal folded wings (~0.33)
  return 0.495 - distFromCenter * 0.165;
}

/**
 * Computes the subtle bottom-corner fold tuck for the OPEN crinkled diamond
 * paper sheet (used before a ribbon is tied so full stems lie naturally across
 * the open sheet with only the very bottom tip folded over the stem ends).
 */
export function getOpenSheetFrontFoldY(nx: number): number {
  const distFromCenter = Math.min(1, Math.abs(nx - 0.5) * 2.5);
  return 0.78 + distFromCenter * 0.14;
}

const rawImageCache = new Map<string, Promise<HTMLImageElement>>();
const processedSpriteCache = new Map<string, string>();
const inflightSpriteCache = new Map<string, Promise<string>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  const existing = rawImageCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
  rawImageCache.set(src, promise);
  return promise;
}

function buildCacheKey(src: string, opts: SpriteProcessOptions): string {
  return JSON.stringify([
    src,
    opts.quadrant ?? 'full',
    opts.maxSize ?? 340,
    opts.recolorHex ?? '',
    opts.recolorStrength ?? 1,
    opts.baseMidL ?? 0.65,
    opts.contrastScale ?? 0.85,
    opts.preserveGreen ?? false,
    opts.preserveDarkCenter ?? false,
    opts.preserveGoldCenter ?? false,
    opts.preserveWarmBeakAndWhiteBelly ?? false,
    opts.preserveSilverBucket ?? false,
    opts.removeInteriorWhite ?? false,
    opts.removeInteriorWhiteMinY ?? 0,
    opts.removeInteriorPureWhite ?? false,
    opts.strictWhiteBg ?? false,
    opts.coneSplit ?? 'none',
    opts.tintWhitePomPomsHex ?? '',
    opts.vibrancyBoost ?? 1,
    opts.detailSharpen ?? 0,
    opts.shadowDeepen ?? 0,
    opts.highlightLift ?? 0,
    opts.ombreAccentHex ?? '',
    opts.richnessShift ?? 0,
  ]);
}

export function getCachedSpriteSync(
  src: string,
  opts: SpriteProcessOptions = {}
): string | null {
  return processedSpriteCache.get(buildCacheKey(src, opts)) ?? null;
}

/**
 * Extracts and processes a photorealistic transparent PNG sprite from a studio
 * image or 2x2 sprite sheet, caching the resulting data URL in memory.
 */
export async function getProcessedSprite(
  src: string,
  opts: SpriteProcessOptions = {}
): Promise<string> {
  const key = buildCacheKey(src, opts);
  const cached = processedSpriteCache.get(key);
  if (cached) return cached;

  const inflight = inflightSpriteCache.get(key);
  if (inflight) return inflight;

  const task = (async () => {
    const img = await loadImage(src);
    const quadrant = opts.quadrant ?? 'full';
    const maxSize = opts.maxSize ?? 340;

    // Determine source crop rect (inset slightly on interior seam edges of 2x2 sheets)
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (quadrant !== 'full') {
      const halfW = img.naturalWidth / 2;
      const halfH = img.naturalHeight / 2;
      const insetX = Math.round(img.naturalWidth * 0.015);
      const insetY = Math.round(img.naturalHeight * 0.015);

      if (quadrant === 'tl') {
        sx = 0;
        sy = 0;
        sw = halfW - insetX;
        sh = halfH - insetY;
      } else if (quadrant === 'tr') {
        sx = halfW + insetX;
        sy = 0;
        sw = halfW - insetX;
        sh = halfH - insetY;
      } else if (quadrant === 'bl') {
        sx = 0;
        sy = halfH + insetY;
        sw = halfW - insetX;
        sh = halfH - insetY;
      } else {
        sx = halfW + insetX;
        sy = halfH + insetY;
        sw = halfW - insetX;
        sh = halfH - insetY;
      }
    }

    const scale = Math.min(1, maxSize / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return src;

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;

    // 1. Corner-sampled edge-seeded BFS flood-fill to detect exterior white studio background
    const totalPixels = w * h;
    const isBg = new Uint8Array(totalPixels);
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let qHead = 0;
    let qTail = 0;

    // Sample true exterior studio backdrop color from the 4 corners
    const cornerIndices = [
      0,
      w - 1,
      (h - 1) * w,
      (h - 1) * w + (w - 1),
    ];
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    for (const ci of cornerIndices) {
      bgR += data[ci * 4];
      bgG += data[ci * 4 + 1];
      bgB += data[ci * 4 + 2];
    }
    bgR = Math.round(bgR / 4);
    bgG = Math.round(bgG / 4);
    bgB = Math.round(bgB / 4);
    const strictWhite = Boolean(opts.strictWhiteBg);

    const isNearStudioWhite = (idx: number): boolean => {
      const off = idx * 4;
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      const diff = maxC - minC;
      if (strictWhite) {
        const distBg = Math.max(
          Math.abs(r - bgR),
          Math.abs(g - bgG),
          Math.abs(b - bgB)
        );
        // Tight seamless-white detection so white/pastel yarn petals, bunny fur & pom-poms stay 100% intact
        return distBg <= 18 && minC >= 232 && diff <= 14;
      }
      // Pure white backdrop + soft neutral light-gray studio ground shadows
      return (minC >= 220 && diff <= 26) || (minC >= 182 && diff <= 14);
    };

    const enqueue = (idx: number) => {
      if (visited[idx]) return;
      visited[idx] = 1;
      if (isNearStudioWhite(idx)) {
        isBg[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    // Seed along all 4 edges of the cropped quadrant
    for (let x = 0; x < w; x++) {
      enqueue(x);
      enqueue((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      enqueue(y * w);
      enqueue(y * w + (w - 1));
    }

    while (qHead < qTail) {
      const curr = queue[qHead++];
      const cx = curr % w;
      const cy = (curr - cx) / w;

      if (cx > 0) enqueue(curr - 1);
      if (cx < w - 1) enqueue(curr + 1);
      if (cy > 0) enqueue(curr - w);
      if (cy < h - 1) enqueue(curr + w);
    }

    // Optional interior pure-white punch-out (for lower plastic milk crate slats & register crank loop)
    if (opts.removeInteriorWhite) {
      const minY = Math.round((opts.removeInteriorWhiteMinY ?? 0) * h);
      for (let y = minY; y < h; y++) {
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          const i = rowOff + x;
          if (isBg[i]) continue;
          const off = i * 4;
          const r = data[off];
          const g = data[off + 1];
          const b = data[off + 2];
          const minC = Math.min(r, g, b);
          const maxC = Math.max(r, g, b);
          if (minC >= 242 && maxC - minC <= 10) {
            isBg[i] = 1;
          }
        }
      }
    }

    // Ultra-tight interior pure-#FFFFFF removal for closed gaps trapped between crossing stems, tendrils & feathery fern leaves
    if (opts.removeInteriorPureWhite) {
      for (let i = 0; i < totalPixels; i++) {
        if (isBg[i]) continue;
        const off = i * 4;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        const distBg = Math.max(
          Math.abs(r - bgR),
          Math.abs(g - bgG),
          Math.abs(b - bgB)
        );
        if (distBg <= 10 && minC >= 246 && maxC - minC <= 8) {
          isBg[i] = 1;
        }
      }
    }

    // Apply transparency to background pixels
    for (let i = 0; i < totalPixels; i++) {
      if (isBg[i]) {
        data[i * 4 + 3] = 0;
      }
    }

    // 2. Gentle 1px edge anti-aliasing & white halo de-fringe (preserves crisp petal borders)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (isBg[idx]) continue;

        const bgNeighbors =
          isBg[idx - 1] + isBg[idx + 1] + isBg[idx - w] + isBg[idx + w];
        if (bgNeighbors === 0) continue;

        const off = idx * 4;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);

        if (minC > 218 && maxC - minC < 26) {
          const factor = Math.max(
            0.22,
            1 - ((minC - 210) / 48) * (0.42 + bgNeighbors * 0.12)
          );
          data[off + 3] = Math.round(data[off + 3] * factor);
        } else if (bgNeighbors >= 2) {
          data[off + 3] = Math.round(data[off + 3] * 0.9);
        }
      }
    }

    // 3. Optional perceptual luminance-preserving recoloring with multi-tone petal shading & jewel vibrancy
    const vibrancy = opts.vibrancyBoost ?? 1;
    const richnessShift = opts.richnessShift ?? 0;
    const ombreAccentHsl = opts.ombreAccentHex
      ? (() => {
          const rgb = hexToRgb(opts.ombreAccentHex);
          return rgbToHsl(rgb.r, rgb.g, rgb.b);
        })()
      : null;

    if (opts.recolorHex) {
      const targetRgb = hexToRgb(opts.recolorHex);
      const targetHsl = rgbToHsl(targetRgb.r, targetRgb.g, targetRgb.b);
      const strength = opts.recolorStrength ?? 1;
      const baseMidL = opts.baseMidL ?? 0.68;
      const contrastScale = opts.contrastScale ?? 0.96;
      const isNeutralTarget = targetHsl.s < 0.14;

      for (let i = 0; i < totalPixels; i++) {
        const off = i * 4;
        if (data[off + 3] === 0) continue;

        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const hsl = rgbToHsl(r, g, b);

        // Preserve brushed metallic silver galvanized tin florist bucket inside crate (with crisp bright specular polish)
        if (opts.preserveSilverBucket && hsl.s < 0.22) {
          const metalL = Math.max(0.14, Math.min(0.96, 0.5 + (hsl.l - 0.5) * 1.18));
          const metal = hslToRgb(hsl.h, hsl.s * 0.85, metalL);
          data[off] = metal.r;
          data[off + 1] = metal.g;
          data[off + 2] = metal.b;
          continue;
        }

        // Preserve natural botanical green stems, feathery cosmos fronds, tendrils & eucalyptus leaves
        if (
          opts.preserveGreen &&
          hsl.h >= 54 &&
          hsl.h <= 172 &&
          hsl.s >= 0.11 &&
          hsl.l > 0.07 &&
          hsl.l < 0.88
        ) {
          const lushLeaf = hslToRgb(
            hsl.h,
            Math.min(1, hsl.s * 1.12),
            Math.max(0.08, Math.min(0.84, hsl.l * 0.96))
          );
          data[off] = lushLeaf.r;
          data[off + 1] = lushLeaf.g;
          data[off + 2] = lushLeaf.b;
          continue;
        }

        // Preserve brown crochet seed center (sunflowers) with rich dark roasted cocoa depth
        if (
          opts.preserveDarkCenter &&
          hsl.h >= 8 &&
          hsl.h <= 46 &&
          hsl.l < 0.42
        ) {
          const richSeed = hslToRgb(hsl.h, Math.min(1, hsl.s * 1.15), Math.max(0.06, hsl.l * 0.88));
          data[off] = richSeed.r;
          data[off + 1] = richSeed.g;
          data[off + 2] = richSeed.b;
          continue;
        }

        // Preserve golden crochet pollen center & stamens (daisies, lilies)
        if (
          opts.preserveGoldCenter &&
          hsl.h >= 30 &&
          hsl.h <= 58 &&
          hsl.s >= 0.36 &&
          hsl.l >= 0.28 &&
          hsl.l <= 0.78
        ) {
          const brightPollen = hslToRgb(hsl.h, Math.min(1, hsl.s * 1.18), Math.max(0.24, hsl.l * 0.96));
          data[off] = brightPollen.r;
          data[off + 1] = brightPollen.g;
          data[off + 2] = brightPollen.b;
          continue;
        }

        // Preserve penguin orange beak, black safety eyes, and white crochet belly
        if (opts.preserveWarmBeakAndWhiteBelly) {
          const isOrangeBeak = hsl.h >= 14 && hsl.h <= 48 && hsl.s >= 0.45;
          const isDarkEye = hsl.l < 0.24;
          const isWhiteBelly = hsl.s < 0.12 && hsl.l > 0.74;
          if (isOrangeBeak || isDarkEye || isWhiteBelly) {
            continue;
          }
        }

        // Preserve blazing specular silk highlights on glossy satin ribbons
        const isSpecularSheen = !opts.preserveGreen && !opts.preserveSilverBucket && hsl.l > 0.86;
        const lDelta = hsl.l - baseMidL;

        // Subtle two-tone ombre shadow blend in deeper petal valleys when ombreAccentHex is supplied
        let useH = targetHsl.h;
        let useS = targetHsl.s;
        const safeRichnessShift =
          targetHsl.l < 0.36 ? Math.max(0, richnessShift) : richnessShift;
        let useBaseL = Math.max(0.18, Math.min(0.92, targetHsl.l + safeRichnessShift));
        if (ombreAccentHsl && lDelta < -0.02 && !isNeutralTarget) {
          const creviceMix = Math.min(0.68, Math.abs(lDelta) * 2.4);
          // Shortest angular hue interpolation
          let dH = ombreAccentHsl.h - targetHsl.h;
          if (dH > 180) dH -= 360;
          if (dH < -180) dH += 360;
          useH = targetHsl.h + dH * creviceMix;
          useS = targetHsl.s * (1 - creviceMix) + Math.max(targetHsl.s, ombreAccentHsl.s) * creviceMix;
          useBaseL = useBaseL * (1 - creviceMix * 0.35) + ombreAccentHsl.l * (creviceMix * 0.35);
        }

        const mappedL = isSpecularSheen
          ? Math.min(0.99, Math.max(useBaseL + 0.3, hsl.l))
          : Math.max(0.08, Math.min(0.97, useBaseL + lDelta * contrastScale));
        const mappedS = isNeutralTarget
          ? Math.min(0.2, targetHsl.s * 1.1)
          : isSpecularSheen
          ? useS * 0.36
          : Math.max(0.08, Math.min(1, useS * (0.88 + 0.28 * hsl.s) * vibrancy));

        const recolored = hslToRgb(useH, mappedS, mappedL);
        data[off] = Math.round(r * (1 - strength) + recolored.r * strength);
        data[off + 1] = Math.round(g * (1 - strength) + recolored.g * strength);
        data[off + 2] = Math.round(b * (1 - strength) + recolored.b * strength);
      }
    } else if (vibrancy !== 1 || richnessShift !== 0) {
      // Jewel-bright sunlit saturation & depth richness boost for un-recolored native photography
      for (let i = 0; i < totalPixels; i++) {
        const off = i * 4;
        if (data[off + 3] === 0) continue;
        const hsl = rgbToHsl(data[off], data[off + 1], data[off + 2]);
        const satFactor = hsl.s > 0.09 ? vibrancy : 1;
        const nextL =
          hsl.l > 0.88
            ? hsl.l
            : Math.max(0.05, Math.min(0.96, hsl.l + richnessShift * (1 - Math.abs(hsl.l - 0.5) * 1.4)));
        const boosted = hslToRgb(hsl.h, Math.min(1, hsl.s * satFactor), nextL);
        data[off] = boosted.r;
        data[off + 1] = boosted.g;
        data[off + 2] = boosted.b;
      }
    }

    // 4. Optional white pom-pom tint (e.g., Baby's Breath pink/blue/lavender on sage stem)
    if (opts.tintWhitePomPomsHex) {
      const targetRgb = hexToRgb(opts.tintWhitePomPomsHex);
      const targetHsl = rgbToHsl(targetRgb.r, targetRgb.g, targetRgb.b);
      for (let i = 0; i < totalPixels; i++) {
        const off = i * 4;
        if (data[off + 3] === 0) continue;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const hsl = rgbToHsl(r, g, b);
        if (hsl.s < 0.14 && hsl.l > 0.72) {
          const mappedL = Math.max(
            0.32,
            Math.min(0.95, targetHsl.l - 0.04 + (hsl.l - 0.86) * 0.85)
          );
          const rec = hslToRgb(targetHsl.h, Math.min(1, targetHsl.s * 1.2), mappedL);
          data[off] = rec.r;
          data[off + 1] = rec.g;
          data[off + 2] = rec.b;
        }
      }
    }

    // 4b. Photographic S-Curve Tonal Grading (darker sculpted shadows + brighter sunlit highlights)
    const rawTargetL = opts.recolorHex
      ? (() => {
          const rgb = hexToRgb(opts.recolorHex);
          return rgbToHsl(rgb.r, rgb.g, rgb.b).l;
        })()
      : 0.5;
    const shadowDeepen =
      rawTargetL < 0.36 ? (opts.shadowDeepen ?? 0) * 0.35 : (opts.shadowDeepen ?? 0);
    const highlightLift =
      rawTargetL < 0.36
        ? Math.max(opts.highlightLift ?? 0, 0.22)
        : (opts.highlightLift ?? 0);
    if (shadowDeepen > 0 || highlightLift > 0) {
      for (let i = 0; i < totalPixels; i++) {
        const off = i * 4;
        if (data[off + 3] === 0) continue;
        for (let c = 0; c < 3; c++) {
          let v = data[off + c] / 255;
          if (v < 0.5) {
            // Smooth shadow deepening curve
            const t = (0.5 - v) * 2; // 0..1
            v = Math.max(0, v - shadowDeepen * 0.24 * t * (1 - t * 0.35));
          } else {
            // Smooth sunlit highlight radiance curve
            const t = (v - 0.5) * 2; // 0..1
            v = Math.min(1, v + highlightLift * 0.22 * t * (1 - t * 0.4));
          }
          data[off + c] = Math.round(v * 255);
        }
      }
    }

    // 4c. High-Definition 3x3 Unsharp-Mask Micro-Detail Sharpening (yarn fibers, paper creases, metal grain)
    const sharpen = opts.detailSharpen ?? 0;
    if (sharpen > 0) {
      const srcCopy = new Uint8ClampedArray(data);
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          const off = idx * 4;
          // Only sharpen fully interior opaque pixels to keep outer alpha edges silky smooth
          if (
            srcCopy[off + 3] < 245 ||
            srcCopy[(idx - 1) * 4 + 3] < 245 ||
            srcCopy[(idx + 1) * 4 + 3] < 245 ||
            srcCopy[(idx - w) * 4 + 3] < 245 ||
            srcCopy[(idx + w) * 4 + 3] < 245
          ) {
            continue;
          }
          for (let c = 0; c < 3; c++) {
            const center = srcCopy[off + c];
            const blur =
              (srcCopy[(idx - 1) * 4 + c] +
                srcCopy[(idx + 1) * 4 + c] +
                srcCopy[(idx - w) * 4 + c] +
                srcCopy[(idx + w) * 4 + c]) *
              0.25;
            const sharpened = center + (center - blur) * sharpen;
            data[off + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
          }
        }
      }
    }

    // 5. Optional wrapper front-flap mask (wrapped cone V-rim OR open sheet bottom tip)
    if (opts.coneSplit === 'front' || opts.coneSplit === 'open-front') {
      const rimFn =
        opts.coneSplit === 'front' ? getConeFrontRimY : getOpenSheetFrontFoldY;
      for (let y = 0; y < h; y++) {
        const ny = y / h;
        for (let x = 0; x < w; x++) {
          const nx = x / w;
          const rimY = rimFn(nx);
          if (ny < rimY - 0.014) {
            data[(y * w + x) * 4 + 3] = 0;
          } else if (ny < rimY) {
            const feather = (ny - (rimY - 0.014)) / 0.014;
            const off = (y * w + x) * 4 + 3;
            data[off] = Math.round(data[off] * feather);
          }
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);

    const dataUrl = canvas.toDataURL('image/png');
    processedSpriteCache.set(key, dataUrl);
    inflightSpriteCache.delete(key);
    return dataUrl;
  })();

  inflightSpriteCache.set(key, task);
  return task;
}

/**
 * React hook-friendly helper to resolve a processed transparent sprite URL.
 */
export function useStudioSprite(
  src: string | null,
  opts: SpriteProcessOptions = {}
): string | null {
  const key = src ? buildCacheKey(src, opts) : '';
  const [url, setUrl] = useState<string | null>(() =>
    src ? processedSpriteCache.get(key) ?? null : null
  );

  useEffect(() => {
    if (!src) {
      setUrl(null);
      return;
    }
    const existing = processedSpriteCache.get(key);
    if (existing) {
      setUrl(existing);
      return;
    }

    let cancelled = false;
    getProcessedSprite(src, opts)
      .then((result) => {
        if (!cancelled) setUrl(result);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return url;
}
