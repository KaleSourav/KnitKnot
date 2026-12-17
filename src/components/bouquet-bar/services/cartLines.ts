import type { CartItemDetails } from '../../../context/CartContext';
import { CATALOG_MAP } from '../data/catalog';

export type LineAttribute = { key: string; value: string };
export type BouquetCartLine = { variantId: string; quantity: number; attributes?: LineAttribute[] };
export const CUSTOM_LINES_KEY = 'knotsnco_byob_custom_lines_v1';

// Restore the approved selection after Shopify rehydrates a cart. Never trust
// stored titles or prices, and never apply a bouquet rate to a normal shop line.
export function bouquetCartItem(line: BouquetCartLine, lineId?: string, sellingPrice?: number): CartItemDetails | null {
  const attributes = line.attributes;
  const item = CATALOG_MAP[attributes?.find(a => a.key === '_byob_item')?.value ?? ''];
  const group = attributes?.find(a => a.key === '_custom_bouquet_id')?.value;
  if (!item || !group || !attributes || !Number.isSafeInteger(line.quantity) || line.quantity < 1) return null;
  if (line.variantId !== (item.shopifyVariantId ?? 'byob:' + item.id)) return null;
  const price = item.price ?? sellingPrice;
  if (!price || price <= 0 || !Number.isFinite(price)) return null;
  return {
    lineId: lineId ?? 'byob:' + group + ':' + item.id,
    variantId: line.variantId,
    title: item.name,
    subtitle: 'The Bouquet Bar · ' + group,
    image: item.imageUrl,
    handle: item.handle || undefined,
    price, quantity: line.quantity,
    bouquet: attributes.filter(a => a.key !== 'Bouquet Summary'),
  };
}

export function readCustomLines(): CartItemDetails[] {
  try {
    const lines = JSON.parse(localStorage.getItem(CUSTOM_LINES_KEY) ?? '[]');
    return lines.flatMap((line: CartItemDetails) => {
      if (!line.variantId.startsWith('byob:')) return [];
      return bouquetCartItem({ ...line, attributes: line.bouquet }) ?? [];
    });
  } catch {
    return [];
  }
}

// Keep the drawing once per bouquet, outside Storefront attributes and public
// summaries. It is sent once at checkout even if the first stem was removed.
const drawingKey = (group: string) => 'knotsnco_bouquet_drawing_' + group;
export function storeDrawing(group: string, drawing: string | null) {
  if (drawing) localStorage.setItem(drawingKey(group), drawing);
  else localStorage.removeItem(drawingKey(group));
}

export function drawingGroups(items: CartItemDetails[]) {
  const groups = new Set<string>();
  for (const line of items) {
    const group = line.bouquet?.find(a => a.key === '_custom_bouquet_id')?.value;
    if (group && line.bouquet?.some(a => a.key === 'Handwritten Note Attached')) groups.add(group);
  }
  return groups;
}

export function checkoutDrawings(items: CartItemDetails[]) {
  const drawings: Record<string, string> = Object.create(null);
  for (const group of drawingGroups(items)) {
    const drawing = localStorage.getItem(drawingKey(group));
    if (!drawing) throw new Error('Your handwritten card is missing on this device. Please re-add that bouquet.');
    drawings[group] = drawing;
  }
  return Object.keys(drawings).length ? drawings : undefined;
}
