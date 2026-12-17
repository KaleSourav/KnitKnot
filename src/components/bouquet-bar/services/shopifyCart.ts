import { CATALOG_MAP, RIBBON_MAP, WRAPPING_MAP } from '../data/catalog';
import type {
  BouquetState,
  CatalogItem,
  CartBouquetEntry,
  PriceMismatchWarning,
} from '../types/bouquet';
import {
  calculateBouquetReceipt,
  validateBouquetForCheckout,
} from '../utils/bouquetLogic';

export function generateBouquetId(): string {
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `KNC-BQ-${stamp}${random}`;
}

export interface AddBouquetToCartResult {
  ok: boolean;
  entry?: CartBouquetEntry;
  error?: string;
  priceMismatches?: PriceMismatchWarning[];
}

interface ShopifyLineAttribute {
  key: string;
  value: string;
}

export function buildShopifyLineAttributes(
  entry: CartBouquetEntry
): ShopifyLineAttribute[] {
  const attributes: ShopifyLineAttribute[] = [
    { key: '_custom_bouquet_id', value: entry.bouquetId },
    { key: 'Wrapping Paper', value: entry.wrapping.name },
    { key: 'Ribbon', value: entry.ribbon ? entry.ribbon.name : 'No ribbon selected' },
    {
      key: 'Bouquet Summary',
      value: entry.lines.map((l) => `${l.name} x${l.quantity}`).join(', '),
    },
  ];

  if (entry.note.hasContent) {
    attributes.push({ key: 'Note Card', value: entry.note.cardStyleId });
    if (entry.note.inkColor) attributes.push({ key: 'Note Ink', value: entry.note.inkColor });
  }

  if (entry.note.typedMessage.trim()) {
    attributes.push({
      key: 'Personal Note',
      value: entry.note.typedMessage.trim().slice(0, 240),
    });
  }

  if (entry.note.handwritingDataUrl) {
    attributes.push({
      key: 'Handwritten Note Attached',
      value: `Yes (Card style: ${entry.note.cardStyleId})`,
    });
  }

  return attributes;
}

export function buildBouquetEntry(state: BouquetState, catalog: Record<string, CatalogItem>): CartBouquetEntry {
  const validation = validateBouquetForCheckout(state, catalog);
  if (!validation.valid) throw new Error(validation.error);
  const wrapping = WRAPPING_MAP[state.wrappingId];
  // Match the existing complimentary bow shown on the final review screen.
  const ribbon = RIBBON_MAP[state.ribbonId ?? 'ribbon-soft-pink'];
  const receipt = calculateBouquetReceipt(state.stems, catalog, wrapping, ribbon);
  return {
    bouquetId: generateBouquetId(),
    createdAt: new Date().toISOString(),
    lines: receipt.flowerLines.map((line) => ({
      itemId: line.item.id,
      handle: line.item.handle,
      shopifyVariantId: line.item.shopifyVariantId,
      name: line.item.name,
      section: line.item.section,
      colorLabel: line.item.colorLabel,
      unitPrice: line.item.price!,
      quantity: line.quantity,
      lineTotal: line.lineTotal!,
    })),
    wrapping,
    ribbon,
    note: { ...state.note },
    stemsSnapshot: state.stems.map((s) => ({ ...s })),
    totalStems: receipt.totalStemCount,
    flowerCount: receipt.flowerCount,
    grandTotal: receipt.grandTotal!,
  };
}

export function buildShopifyCartLines(entry: CartBouquetEntry) {
  const attributes = buildShopifyLineAttributes(entry);
  return entry.lines.map(line => {
    const item = CATALOG_MAP[line.itemId];
    if (!item || item.shopifyVariantId !== line.shopifyVariantId ||
        (!item.shopifyVariantId && !item.price) || (item.price && item.price !== line.unitPrice)) {
      throw new Error('Invalid Bouquet Bar item');
    }
    return {
      // Local keys are never sent as Shopify merchandise IDs.
      variantId: item.shopifyVariantId ?? 'byob:' + item.id,
      quantity: line.quantity,
      attributes: [
        ...attributes,
        { key: '_byob_item', value: item.id },
        { key: 'Selection', value: item.name },
        { key: 'Bouquet unit price (INR)', value: String(line.unitPrice) },
      ],
    };
  });
}
