import { ShopProduct } from '../data/allProductsData';

const COLOR_PHRASES = [
  'baby pink',
  'hot pink',
  'dusty pink',
  'makeup - pink',
  'makeup pink',
  'shaded pink',
  'butter yellow',
  'soft yellow',
  'mustard yellow',
  'lemon yellow',
  'sky blue',
  'light blue',
  'dark blue',
  'navy blue',
  'royal blue',
  'off white',
  'off-white',
  'warm white',
  'purple - shaded',
  'purple shaded',
  'purple & green',
  'pink & white',
  'maroon',
  'burgundy',
  'crimson',
  'red',
  'pink',
  'blush',
  'peach',
  'lavender',
  'lilac',
  'purple',
  'violet',
  'blue',
  'yellow',
  'green',
  'white',
  'cream',
  'brown',
  'black',
  'orange',
  'grey',
  'gray',
  'multicolor',
  'multi',
  'regular',
];

const COLOR_HEX_MAP: Record<string, string> = {
  'baby pink': '#FBCFE8',
  'makeup - pink': '#F4A6B8',
  'makeup pink': '#F4A6B8',
  'shaded pink': '#F9A8D4',
  'hot pink': '#EC4899',
  'dusty pink': '#E5989B',
  pink: '#F472B6',
  'pink & white': '#F9A8D4',
  blush: '#FCA5A5',
  peach: '#FDBA74',
  maroon: '#641623',
  burgundy: '#7F1D2E',
  crimson: '#991B1B',
  red: '#DC2626',
  'butter yellow': '#FDE68A',
  'soft yellow': '#FEF08A',
  'lemon yellow': '#FEF08A',
  'mustard yellow': '#D97706',
  yellow: '#F7BE44',
  regular: '#F7BE44',
  lavender: '#C4B5FD',
  lilac: '#D8B4FE',
  'purple - shaded': '#9333EA',
  'purple shaded': '#9333EA',
  'purple & green': '#8B5CF6',
  purple: '#9333EA',
  violet: '#7C3AED',
  'sky blue': '#7DD3FC',
  'light blue': '#93C5FD',
  'dark blue': '#1D4ED8',
  'navy blue': '#1E3A8A',
  'royal blue': '#2563EB',
  blue: '#3B82F6',
  'off white': '#FAF7F0',
  'off-white': '#FAF7F0',
  'warm white': '#FFFBEB',
  white: '#FFFFFF',
  cream: '#FBF8CF',
  brown: '#78350F',
  green: '#22C55E',
  orange: '#F97316',
  black: '#1F2937',
  grey: '#9CA3AF',
  gray: '#9CA3AF',
  multicolor: '#F7BE44',
  multi: '#F7BE44',
};

export function resolveColorHex(label?: string | null, fallbackHex?: string): string {
  const key = (label || '').trim().toLowerCase();
  if (key && COLOR_HEX_MAP[key]) {
    return COLOR_HEX_MAP[key];
  }
  for (const [k, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (key.includes(k)) return hex;
  }
  return fallbackHex || '#641623';
}

export function extractBaseAndColor(name: string): { baseName: string; colorLabel: string | null } {
  const s = (name || '').trim();
  const parenMatch = s.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    const base = parenMatch[1].trim();
    const inner = parenMatch[2].trim();
    const lowerInner = inner.toLowerCase();
    if (COLOR_PHRASES.some((cw) => lowerInner.includes(cw))) {
      return { baseName: base, colorLabel: inner };
    }
  }

  const lower = s.toLowerCase();
  const sortedPhrases = [...COLOR_PHRASES].sort((a, b) => b.length - a.length);
  for (const cw of sortedPhrases) {
    if (lower.startsWith(`${cw} `)) {
      const rest = s.slice(cw.length).trim();
      if (rest.length >= 4) {
        return { baseName: rest, colorLabel: s.slice(0, cw.length).trim() };
      }
    }
  }

  return { baseName: s, colorLabel: null };
}

export interface ColorSiblingOption {
  label: string;
  hex: string;
  product: ShopProduct;
  isCurrent: boolean;
}

/**
 * Finds sibling color products sharing the same item design & category (e.g., Octopus Keychain
 * Pink / Blue / Yellow, or Maroon / Pink / Yellow Puffy Flower Charm).
 */
export function getColorSiblings(
  current: ShopProduct,
  allProducts: ShopProduct[]
): ColorSiblingOption[] {
  const currentInfo = extractBaseAndColor(current.name);
  if (!currentInfo.colorLabel) return [];

  const targetBase = currentInfo.baseName.toLowerCase();
  const targetCat = (current.rawCategory || current.category || '').trim().toLowerCase();

  const matches: ColorSiblingOption[] = [];
  const seenLabels = new Set<string>();

  for (const candidate of allProducts) {
    const candCat = (candidate.rawCategory || candidate.category || '').trim().toLowerCase();
    if (targetCat && candCat && candCat !== targetCat) continue;

    const info = extractBaseAndColor(candidate.name);
    if (!info.colorLabel) continue;
    if (info.baseName.toLowerCase() !== targetBase) continue;

    const labelKey = info.colorLabel.toLowerCase();
    if (seenLabels.has(labelKey)) continue;
    seenLabels.add(labelKey);

    matches.push({
      label: info.colorLabel,
      hex: resolveColorHex(info.colorLabel, candidate.colorSwatches?.[0]),
      product: candidate,
      isCurrent: candidate.id === current.id || candidate.handle === current.handle,
    });
  }

  return matches.length > 1 ? matches : [];
}
