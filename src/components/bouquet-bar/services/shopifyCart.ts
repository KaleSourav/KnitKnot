import { CATALOG_MAP, RIBBON_MAP, WRAPPING_MAP } from '../data/catalog';
import type {
  BouquetState,
  CatalogItem,
  CartBouquetEntry,
  PriceMismatchWarning,
} from '../types/bouquet';
import {
  calculateBouquetReceipt,
  detectPriceMismatches,
  validateBouquetForCheckout,
} from '../utils/bouquetLogic';

const CART_STORAGE_KEY = 'knotsnco_bouquet_cart_v1';

export function loadCartFromStorage(): CartBouquetEntry[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCartToStorage(entries: CartBouquetEntry[]): void {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Storage quota or private browsing fallback
  }
}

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

export function buildShopifyCartLines(entry: CartBouquetEntry): Array<{
  variantId: string;
  quantity: number;
  attributes: ShopifyLineAttribute[];
}> {
  const attributes = buildShopifyLineAttributes(entry);
  return entry.lines.map((line) => {
    if (!line.shopifyVariantId || CATALOG_MAP[line.itemId]?.shopifyVariantId !== line.shopifyVariantId) {
      throw new Error(`Missing Shopify variant for ${line.name}`);
    }
    return {
      variantId: line.shopifyVariantId,
      quantity: line.quantity,
      attributes,
    };
  });
}

/**
 * Adds a custom bouquet to Shopify Storefront Cart when configured with valid live
 * credentials & variant IDs, and always preserves the itemized bouquet entry in the
 * storefront cart state without faking payments or bypassing checkout.
 */
export async function addBouquetToCart(
  state: BouquetState,
  catalog: Record<string, CatalogItem>
): Promise<AddBouquetToCartResult> {
  const validation = validateBouquetForCheckout(state, catalog);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const entry = buildBouquetEntry(state, catalog);

  // Optional live Shopify Storefront API sync when merchant configures env vars
  const domain = import.meta.env.VITE_SHOPIFY_STORE_DOMAIN as string | undefined;
  const token = import.meta.env.VITE_SHOPIFY_STOREFRONT_TOKEN as string | undefined;
  const apiVersion =
    (import.meta.env.VITE_SHOPIFY_API_VERSION as string | undefined) || '2025-01';

  const allHaveLiveVariants = entry.lines.every((l) => Boolean(l.shopifyVariantId));

  if (domain && token && allHaveLiveVariants) {
    try {
      const attributes = buildShopifyLineAttributes(entry);
      const query = `
        mutation cartCreate($input: CartInput!) {
          cartCreate(input: $input) {
            cart {
              id
              checkoutUrl
              lines(first: 100) {
                edges {
                  node {
                    merchandise {
                      ... on ProductVariant {
                        id
                        price {
                          amount
                        }
                      }
                    }
                  }
                }
              }
            }
            userErrors {
              message
            }
          }
        }
      `;

      const response = await fetch(
        `https://${domain}/api/${apiVersion}/graphql.json`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Storefront-Access-Token': token,
          },
          body: JSON.stringify({
            query,
            variables: {
              input: {
                attributes,
                lines: entry.lines.map((line) => ({
                  merchandiseId: line.shopifyVariantId,
                  quantity: line.quantity,
                  attributes,
                })),
              },
            },
          }),
        }
      );

      if (response.ok) {
        const json = await response.json();
        const cart = json?.data?.cartCreate?.cart;
        if (cart) {
          const livePriceMap: Record<string, number> = {};
          const edges = cart.lines?.edges ?? [];
          for (const edge of edges) {
            const variantId = edge?.node?.merchandise?.id;
            const amount = Number(edge?.node?.merchandise?.price?.amount);
            const matchedLine = entry.lines.find(
              (l) => l.shopifyVariantId === variantId
            );
            if (matchedLine && Number.isFinite(amount)) {
              livePriceMap[matchedLine.itemId] = Math.round(amount);
            }
          }

          const mismatches = detectPriceMismatches(entry.lines, livePriceMap);
          if (mismatches.length > 0) {
            entry.priceMismatches = mismatches;
          }
          if (cart.checkoutUrl) {
            entry.shopifyCartUrl = cart.checkoutUrl;
          }
        }
      }
    } catch {
      // Preserve local cart entry even if Storefront endpoint is unreachable
    }
  }

  return {
    ok: true,
    entry,
    priceMismatches: entry.priceMismatches,
  };
}
