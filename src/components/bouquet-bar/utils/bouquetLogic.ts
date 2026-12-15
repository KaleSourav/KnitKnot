import {
  CATALOG_MAP,
  RIBBON_MAP,
  WRAPPING_MAP,
  WRAPPING_OPTIONS,
} from '../data/catalog';
import type {
  BouquetNote,
  BouquetReceiptData,
  BouquetSnapshot,
  BouquetState,
  CatalogItem,
  PlacedStem,
  PriceMismatchWarning,
  ReceiptLineItem,
  RibbonOption,
  WrappingOption,
} from '../types/bouquet';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `₹${inrFormatter.format(safe)}`;
}

export const INITIAL_NOTE: BouquetNote = {
  cardStyleId: 'note-pink-scallop',
  typedMessage: '',
  handwritingDataUrl: null,
  hasContent: false,
};

export function createInitialBouquetState(seedItemIds: string[] = []): BouquetState {
  // Optional starter bouquet: drop pre-chosen stems into natural florist slots so
  // shoppers can remix a real Knotsnco bouquet inside the builder.
  const stems: PlacedStem[] = [];
  for (const itemId of seedItemIds) {
    const item = CATALOG_MAP[itemId];
    if (!item) continue;
    stems.push(computeNaturalStemPlacement(stems, item));
  }

  return {
    stems,
    wrappingId: WRAPPING_OPTIONS[0].id,
    ribbonId: null,
    note: { ...INITIAL_NOTE },
    selectedStemId: null,
    history: [],
  };
}

export function clampStemTransform(
  x: number,
  y: number,
  rotation: number,
  scale: number
): { x: number; y: number; rotation: number; scale: number } {
  return {
    x: Math.max(-42, Math.min(42, Math.round(x * 10) / 10)),
    y: Math.max(-38, Math.min(26, Math.round(y * 10) / 10)),
    rotation: Math.max(-65, Math.min(65, Math.round(rotation))),
    scale: Math.max(0.7, Math.min(1.45, Math.round(scale * 100) / 100)),
  };
}

// Lush, balanced, editorial hand-tied florist fan radiating organically from the bottom paper fold
const NATURAL_SLOTS: readonly { x: number; y: number; rotation: number; zBias: number; scaleBias: number }[] = [
  { x: -3, y: -9, rotation: -5, zBias: 14, scaleBias: 1.07 },
  { x: 9, y: -12, rotation: 10, zBias: 13, scaleBias: 1.08 },
  { x: -13, y: -5, rotation: -19, zBias: 16, scaleBias: 1.05 },
  { x: -18, y: 2, rotation: -27, zBias: 20, scaleBias: 1.05 },
  { x: 15, y: -1, rotation: 21, zBias: 19, scaleBias: 1.06 },
  { x: -7, y: 2, rotation: -12, zBias: 21, scaleBias: 1.03 },
  { x: 18, y: 4, rotation: 28, zBias: 18, scaleBias: 1.02 },
  { x: 1, y: -16, rotation: 2, zBias: 9, scaleBias: 1.04 },
  { x: 7, y: 4, rotation: 13, zBias: 22, scaleBias: 1.03 },
  { x: -15, y: -11, rotation: -22, zBias: 10, scaleBias: 1.01 },
  { x: 14, y: -10, rotation: 19, zBias: 10, scaleBias: 1.01 },
  { x: 0, y: 5, rotation: 3, zBias: 23, scaleBias: 1.03 },
  { x: -20, y: -4, rotation: -30, zBias: 8, scaleBias: 0.99 },
  { x: 20, y: -5, rotation: 29, zBias: 8, scaleBias: 0.99 },
  { x: -6, y: -15, rotation: -9, zBias: 9, scaleBias: 1.02 },
];

export function computeNaturalStemPlacement(
  existingStems: PlacedStem[],
  item: CatalogItem,
  dropOverride?: { x: number; y: number }
): PlacedStem {
  const index = existingStems.length;
  const slot = NATURAL_SLOTS[index % NATURAL_SLOTS.length];
  const cycle = Math.floor(index / NATURAL_SLOTS.length);

  // Subtle deterministic organic variation per cycle so no two blooms sit identically
  const jitterX = cycle === 0 ? 0 : ((index * 7) % 11) - 5;
  const jitterY = cycle === 0 ? 0 : ((index * 5) % 9) - 4;
  const jitterRot = cycle === 0 ? 0 : ((index * 11) % 13) - 6;

  // Fillers tuck slightly wider & behind; characters perch clearly in front-center
  let x = dropOverride ? dropOverride.x : slot.x + jitterX;
  let y = dropOverride ? dropOverride.y : slot.y + jitterY;
  let rotation = slot.rotation + jitterRot;
  let zIndex = slot.zBias + index;
  let baseScale = (item.defaultScale ?? 1) * slot.scaleBias;

  if (!dropOverride && item.section === 'fillers') {
    x = slot.x * 1.16 + (index % 2 === 0 ? -4 : 4);
    y = slot.y - 3;
    rotation = slot.rotation * 1.14;
    zIndex = Math.max(2, slot.zBias - 6 + cycle);
    baseScale = (item.defaultScale ?? 1) * 1.06;
  } else if (!dropOverride && item.section === 'characters') {
    const charIndex = existingStems.filter(
      (s) => CATALOG_MAP[s.itemId]?.section === 'characters'
    ).length;
    x = charIndex === 0 ? -1 : charIndex % 2 === 1 ? -12 : 11;
    y = 0 + (charIndex % 2) * 3;
    rotation = charIndex === 0 ? 3 : charIndex % 2 === 1 ? -8 : 7;
    zIndex = 34 + index;
    baseScale = (item.defaultScale ?? 1) * 1.08;
  }

  const clamped = clampStemTransform(x, y, rotation, baseScale);
  return {
    instanceId: `stem-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    itemId: item.id,
    x: clamped.x,
    y: clamped.y,
    rotation: clamped.rotation,
    scale: clamped.scale,
    zIndex,
  };
}

export function calculateBouquetReceipt(
  stems: PlacedStem[],
  catalogMap: Record<string, CatalogItem> = CATALOG_MAP,
  wrapping?: WrappingOption | null,
  ribbon?: RibbonOption | null
): BouquetReceiptData {
  const counts = new Map<string, number>();
  for (const stem of stems) {
    if (!catalogMap[stem.itemId]) continue;
    counts.set(stem.itemId, (counts.get(stem.itemId) ?? 0) + 1);
  }

  const flowerLines: ReceiptLineItem[] = [];
  const fillerLines: ReceiptLineItem[] = [];
  const characterLines: ReceiptLineItem[] = [];

  let flowerSubtotal = 0;
  let fillerSubtotal = 0;
  let characterSubtotal = 0;
  let flowerCount = 0;
  let fillerCount = 0;
  let characterCount = 0;

  for (const [itemId, quantity] of counts.entries()) {
    const item = catalogMap[itemId];
    const lineTotal = item.price * quantity;
    const entry: ReceiptLineItem = { item, quantity, lineTotal };

    if (item.section === 'flowers') {
      flowerLines.push(entry);
      flowerSubtotal += lineTotal;
      flowerCount += quantity;
    } else if (item.section === 'fillers') {
      fillerLines.push(entry);
      fillerSubtotal += lineTotal;
      fillerCount += quantity;
    } else {
      characterLines.push(entry);
      characterSubtotal += lineTotal;
      characterCount += quantity;
    }
  }

  const packagingCost = (wrapping?.price ?? 0) + (ribbon?.price ?? 0);
  const grandTotal =
    flowerSubtotal + fillerSubtotal + characterSubtotal + packagingCost;

  return {
    flowerLines,
    fillerLines,
    characterLines,
    flowerSubtotal,
    fillerSubtotal,
    characterSubtotal,
    packagingCost,
    grandTotal,
    flowerCount,
    fillerCount,
    characterCount,
    totalStemCount: flowerCount + fillerCount + characterCount,
  };
}

export interface BouquetValidationResult {
  valid: boolean;
  error?: string;
}

export function validateBouquetForCheckout(
  state: Pick<BouquetState, 'stems' | 'wrappingId'>,
  catalogMap: Record<string, CatalogItem> = CATALOG_MAP
): BouquetValidationResult {
  if (state.stems.length === 0) {
    return {
      valid: false,
      error: 'Pick at least one crochet flower from the shelf to start your bouquet.',
    };
  }

  const hasFlower = state.stems.some(
    (s) => catalogMap[s.itemId]?.section === 'flowers'
  );
  if (!hasFlower) {
    return {
      valid: false,
      error: 'Add at least one crochet flower alongside your extras to complete your bouquet.',
    };
  }

  if (!WRAPPING_MAP[state.wrappingId]) {
    return {
      valid: false,
      error: 'Please select a wrapping paper style for your bouquet.',
    };
  }

  return { valid: true };
}

export function detectPriceMismatches(
  lines: { itemId: string; name: string; unitPrice: number }[],
  shopifyPricesByItemId: Record<string, number>
): PriceMismatchWarning[] {
  const warnings: PriceMismatchWarning[] = [];
  for (const line of lines) {
    const livePrice = shopifyPricesByItemId[line.itemId];
    if (typeof livePrice === 'number' && livePrice !== line.unitPrice) {
      warnings.push({
        itemId: line.itemId,
        itemName: line.name,
        cataloguePrice: line.unitPrice,
        shopifyPrice: livePrice,
      });
    }
  }
  return warnings;
}

export function getFloristEncouragement(
  flowerCount: number,
  totalStemCount: number,
  hasRibbon: boolean,
  hasNote: boolean
): string {
  if (totalStemCount === 0) {
    return 'Pick your flowers from the shelf. We’ll wrap them when you choose a ribbon.';
  }
  if (flowerCount === 0) {
    return 'Lovely extras! Now pick at least one crochet flower for the centerpiece.';
  }
  if (flowerCount < 3) {
    return 'One more bloom? Drag any flower to arrange it just how you like.';
  }
  if (!hasRibbon) {
    return 'Your bouquet is looking lovely! Time to wrap it up with a ribbon.';
  }
  if (!hasNote) {
    return 'A little note makes it personal — or press SEND MY BOUQUET when ready.';
  }
  return 'Your little masterpiece is ready.';
}

export type BouquetAction =
  | { type: 'ADD_STEM'; item: CatalogItem; dropOverride?: { x: number; y: number } }
  | { type: 'REMOVE_STEM'; instanceId: string }
  | { type: 'REMOVE_LAST_BY_ITEM'; itemId: string }
  | { type: 'SELECT_STEM'; instanceId: string | null }
  | {
      type: 'UPDATE_STEM';
      instanceId: string;
      patch: Partial<Pick<PlacedStem, 'x' | 'y' | 'rotation' | 'scale'>>;
      recordHistory?: boolean;
    }
  | { type: 'BRING_FORWARD'; instanceId: string }
  | { type: 'SEND_BACKWARD'; instanceId: string }
  | { type: 'SET_WRAPPING'; wrappingId: string }
  | { type: 'SET_RIBBON'; ribbonId: string | null }
  | { type: 'SET_NOTE'; note: BouquetNote }
  | { type: 'UNDO' }
  | { type: 'RESET' };

function takeSnapshot(state: BouquetState): BouquetSnapshot {
  return {
    stems: state.stems.map((s) => ({ ...s })),
    wrappingId: state.wrappingId,
    ribbonId: state.ribbonId,
    note: { ...state.note },
  };
}

function pushHistory(state: BouquetState): BouquetSnapshot[] {
  const next = [...state.history, takeSnapshot(state)];
  return next.length > 40 ? next.slice(next.length - 40) : next;
}

export function bouquetReducer(state: BouquetState, action: BouquetAction): BouquetState {
  switch (action.type) {
    case 'ADD_STEM': {
      const placed = computeNaturalStemPlacement(
        state.stems,
        action.item,
        action.dropOverride
      );
      return {
        ...state,
        history: pushHistory(state),
        stems: [...state.stems, placed],
        selectedStemId: null,
      };
    }

    case 'REMOVE_STEM': {
      const exists = state.stems.some((s) => s.instanceId === action.instanceId);
      if (!exists) return state;
      return {
        ...state,
        history: pushHistory(state),
        stems: state.stems.filter((s) => s.instanceId !== action.instanceId),
        selectedStemId:
          state.selectedStemId === action.instanceId ? null : state.selectedStemId,
      };
    }

    case 'REMOVE_LAST_BY_ITEM': {
      const lastIndex = [...state.stems]
        .reverse()
        .findIndex((s) => s.itemId === action.itemId);
      if (lastIndex === -1) return state;
      const actualIndex = state.stems.length - 1 - lastIndex;
      const removed = state.stems[actualIndex];
      return {
        ...state,
        history: pushHistory(state),
        stems: state.stems.filter((_, idx) => idx !== actualIndex),
        selectedStemId:
          state.selectedStemId === removed.instanceId ? null : state.selectedStemId,
      };
    }

    case 'SELECT_STEM': {
      return { ...state, selectedStemId: action.instanceId };
    }

    case 'UPDATE_STEM': {
      const nextStems = state.stems.map((stem) => {
        if (stem.instanceId !== action.instanceId) return stem;
        const clamped = clampStemTransform(
          action.patch.x ?? stem.x,
          action.patch.y ?? stem.y,
          action.patch.rotation ?? stem.rotation,
          action.patch.scale ?? stem.scale
        );
        return { ...stem, ...clamped };
      });
      return {
        ...state,
        history: action.recordHistory ? pushHistory(state) : state.history,
        stems: nextStems,
      };
    }

    case 'BRING_FORWARD': {
      const maxZ = state.stems.reduce((acc, s) => Math.max(acc, s.zIndex), 10);
      return {
        ...state,
        history: pushHistory(state),
        stems: state.stems.map((s) =>
          s.instanceId === action.instanceId ? { ...s, zIndex: maxZ + 1 } : s
        ),
      };
    }

    case 'SEND_BACKWARD': {
      const minZ = state.stems.reduce((acc, s) => Math.min(acc, s.zIndex), 10);
      return {
        ...state,
        history: pushHistory(state),
        stems: state.stems.map((s) =>
          s.instanceId === action.instanceId
            ? { ...s, zIndex: Math.max(1, minZ - 1) }
            : s
        ),
      };
    }

    case 'SET_WRAPPING': {
      if (!WRAPPING_MAP[action.wrappingId] || state.wrappingId === action.wrappingId) {
        return state;
      }
      return {
        ...state,
        history: pushHistory(state),
        wrappingId: action.wrappingId,
      };
    }

    case 'SET_RIBBON': {
      if (action.ribbonId && !RIBBON_MAP[action.ribbonId]) return state;
      if (state.ribbonId === action.ribbonId) return state;
      return {
        ...state,
        history: pushHistory(state),
        ribbonId: action.ribbonId,
      };
    }

    case 'SET_NOTE': {
      return {
        ...state,
        history: pushHistory(state),
        note: { ...action.note },
      };
    }

    case 'UNDO': {
      if (state.history.length === 0) return state;
      const previous = state.history[state.history.length - 1];
      return {
        ...previous,
        selectedStemId: null,
        history: state.history.slice(0, -1),
      };
    }

    case 'RESET': {
      if (
        state.stems.length === 0 &&
        !state.ribbonId &&
        !state.note.hasContent &&
        state.wrappingId === WRAPPING_OPTIONS[0].id
      ) {
        return state;
      }
      return {
        ...createInitialBouquetState(),
        history: pushHistory(state),
      };
    }

    default:
      return state;
  }
}
