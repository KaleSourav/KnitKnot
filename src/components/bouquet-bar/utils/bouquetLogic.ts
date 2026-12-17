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
  RibbonOption,
  WrappingOption,
} from '../types/bouquet';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

export function formatINR(amount: number | null): string {
  return amount == null || !Number.isFinite(amount) ? 'Price unavailable' : '₹' + inrFormatter.format(amount);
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
  let stems: PlacedStem[] = [];
  for (const itemId of seedItemIds) {
    const item = CATALOG_MAP[itemId];
    if (!item) continue;
    stems = addStem(stems, item);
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
    y: Math.max(-30, Math.min(4, Math.round(y * 10) / 10)),
    rotation: Math.max(-65, Math.min(65, Math.round(rotation))),
    scale: Math.max(0.7, Math.min(1.45, Math.round(scale * 100) / 100)),
  };
}

// Stems are positioned by their flower heads, in percentages of the square stage.
// Keep manual adjustments when the automatic rows reflow after an add or removal.
function layout(count: number) {
  const rows = Math.max(1, Math.ceil(Math.sqrt(count / 3)));
  const columns = Math.max(1, Math.ceil(count / rows));
  const diameter = Math.min(34, 81 / columns, 50 / rows);
  return { rows, diameter };
}

export function bloomDiameter(count: number) {
  return layout(count).diameter;
}

function arrange(stems: PlacedStem[]): PlacedStem[] {
  const { rows, diameter } = layout(stems.length);
  const slots: { x: number; y: number }[] = [];
  let remaining = stems.length;
  for (let row = 0; row < rows; row++) {
    const across = Math.ceil(remaining / (rows - row));
    remaining -= across;
    for (let col = 0; col < across; col++) {
      const x = (col - (across - 1) / 2) * diameter * 0.96;
      const y = -15 + (row - (rows - 1) / 2) * diameter * 0.82 + Math.abs(x) * 0.09;
      slots.push({ x, y });
    }
  }
  // Reserve the nearest place for each hand-positioned flower.
  for (const stem of stems) {
    if (!stem.manual) continue;
    const distance = (s: typeof slots[number]) => Math.hypot(s.x - stem.x, s.y - stem.y);
    slots.sort((a, b) => distance(b) - distance(a));
    slots.pop();
  }
  slots.sort((a, b) => a.y - b.y || a.x - b.x);
  // Reserve outer positions for leafy sprigs. Interleave other fillers with
  // blooms in row order, retaining the original array order for undo/removal.
  const automatic = stems.filter(stem => !stem.manual);
  const blooms = automatic.filter(stem => CATALOG_MAP[stem.itemId].section === 'flowers');
  const accents = automatic.filter(stem => CATALOG_MAP[stem.itemId].section === 'fillers');
  const placements = new Map<string, typeof slots[number] & { zIndex: number }>();
  const fringe = accents.filter(stem => CATALOG_MAP[stem.itemId].fringe);
  const middle = accents.filter(stem => !CATALOG_MAP[stem.itemId].fringe);
  const edges = [...slots].sort((a, b) => Math.abs(b.x) - Math.abs(a.x) || a.y - b.y);
  const outer = new Set(edges.slice(0, fringe.length));
  const innerCount = blooms.length + middle.length;
  const fillerCount = middle.length;
  let i = 0;
  slots.forEach((slot, index) => {
    const isOuter = outer.has(slot);
    const useFiller = !isOuter && Math.round((i + 1) * fillerCount / innerCount) > Math.round(i * fillerCount / innerCount);
    const stem = isOuter ? fringe.shift() : useFiller ? middle.shift() : blooms.shift();
    if (!isOuter) i++;
    if (stem) placements.set(stem.instanceId, { ...slot, zIndex: index + 2 });
  });
  return stems.map(stem => stem.manual ? stem : { ...stem, ...placements.get(stem.instanceId) });
}

function addStem(stems: PlacedStem[], item: CatalogItem, drop?: { x: number; y: number }) {
  return arrange([...stems, {
    instanceId: `stem-${Date.now().toString(36)}-${stems.length}-${Math.random().toString(36).slice(2, 6)}`,
    itemId: item.id,
    ...clampStemTransform(drop?.x ?? 0, drop?.y ?? 0, 0, item.defaultScale),
    zIndex: stems.length + 2,
    manual: Boolean(drop),
  }]);
}

export function calculateBouquetReceipt(
  stems: PlacedStem[],
  catalogMap: Record<string, CatalogItem> = CATALOG_MAP,
  wrapping?: WrappingOption | null,
  ribbon?: RibbonOption | null
): BouquetReceiptData {
  const counts = new Map<string, number>();
  for (const { itemId } of stems) {
    if (!CATALOG_MAP[itemId]) throw new Error('Unrecognised bouquet selection.');
    counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
  }
  const flowerLines = Array.from(counts, ([id, quantity]) => {
    const item = catalogMap[id];
    const lineTotal = item.price == null ? null : Math.round(item.price * 100) * quantity / 100;
    return { item, quantity, lineTotal };
  });
  const flowerSubtotal = flowerLines.some(line => line.lineTotal == null)
    ? null
    : flowerLines.reduce((sum, line) => sum + Math.round(line.lineTotal! * 100), 0) / 100;
  const packagingCost = (wrapping?.price ?? 0) + (ribbon?.price ?? 0);
  return {
    flowerLines, flowerSubtotal, packagingCost,
    grandTotal: flowerSubtotal == null ? null : flowerSubtotal + packagingCost,
    flowerCount: stems.filter(s => CATALOG_MAP[s.itemId].section === 'flowers').length,
    totalStemCount: stems.length,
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

  for (const { itemId } of state.stems) {
    const approved = CATALOG_MAP[itemId];
    const item = catalogMap[itemId];
    if (!approved || !item) return { valid: false, error: 'Unrecognised bouquet selection.' };
    if (approved.shopifyVariantId !== item.shopifyVariantId ||
        (approved.price == null ? !approved.shopifyVariantId : item.price !== approved.price) ||
        !Number.isFinite(item.price) || item.price == null || item.price <= 0) {
      return { valid: false, error: approved.name + ' is preview only. Remove it to continue.' };
    }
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
      const approved = CATALOG_MAP[action.item.id];
      if (!approved) return state;
      return {
        ...state,
        history: pushHistory(state),
        stems: addStem(state.stems, approved, action.dropOverride),
        selectedStemId: null,
      };
    }

    case 'REMOVE_STEM': {
      const exists = state.stems.some((s) => s.instanceId === action.instanceId);
      if (!exists) return state;
      return {
        ...state,
        history: pushHistory(state),
        stems: arrange(state.stems.filter((s) => s.instanceId !== action.instanceId)),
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
        stems: arrange(state.stems.filter((_, idx) => idx !== actualIndex)),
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
        return { ...stem, ...clamped, manual: true };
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
          s.instanceId === action.instanceId ? { ...s, manual: true, zIndex: maxZ + 1 } : s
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
            ? { ...s, manual: true, zIndex: Math.max(1, minZ - 1) }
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
