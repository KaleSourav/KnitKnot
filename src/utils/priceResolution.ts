import { ALL_PRODUCTS, ShopProduct } from '../data/allProductsData';
import { FLOWER_STEMS } from '../data/bouquetFlowers';
import { onlineStoreFetch } from '../services/shopify';

const LS_CATALOG_KEY = 'knotsnco_live_catalog';

/**
 * Requests a compact WebP width on Shopify CDN images without altering external URLs.
 */
export function optimizeShopifyImageUrl(url?: string, width = 200): string {
  if (!url) return '';
  if (url.includes('cdn.shopify.com') && !url.includes('&width=')) {
    return `${url}&width=${width}&format=webp`;
  }
  return url;
}

interface CatalogPriceIndex {
  byVariantId: Map<string, number>;
  byProductId: Map<string, number>;
  byHandle: Map<string, number>;
  origByVariantId: Map<string, number>;
  origByProductId: Map<string, number>;
  origByHandle: Map<string, number>;
}

let staticIndexCache: CatalogPriceIndex | null = null;

/**
 * Parses a numeric price value and returns it only when finite and strictly positive (> 0).
 */
export function parsePositivePrice(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^0-9.-]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}

/**
 * Computes cart or checkout subtotal directly from line items using positive unit prices.
 */
export function computeItemsSubtotal(
  items: ReadonlyArray<{ price: unknown; quantity: unknown }>
): number {
  return items.reduce((sum, item) => {
    const unitPrice = parsePositivePrice(item.price);
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    return sum + unitPrice * qty;
  }, 0);
}

function getStaticPriceIndex(): CatalogPriceIndex {
  if (staticIndexCache) return staticIndexCache;

  const byVariantId = new Map<string, number>();
  const byProductId = new Map<string, number>();
  const byHandle = new Map<string, number>();
  const origByVariantId = new Map<string, number>();
  const origByProductId = new Map<string, number>();
  const origByHandle = new Map<string, number>();

  for (const stem of FLOWER_STEMS) {
    const p = parsePositivePrice(stem.price);
    if (p > 0 && stem.variantId) {
      byVariantId.set(stem.variantId, p);
    }
  }

  for (const product of ALL_PRODUCTS) {
    const p = parsePositivePrice(product.price);
    if (p > 0) {
      if (product.variantId) byVariantId.set(product.variantId, p);
      if (product.id) byProductId.set(product.id, p);
      if (product.shopifyId) byProductId.set(product.shopifyId, p);
      if (product.handle) byHandle.set(product.handle.toLowerCase(), p);
    }
    const orig = parsePositivePrice(product.originalPrice);
    if (orig > p) {
      if (product.variantId) origByVariantId.set(product.variantId, orig);
      if (product.id) origByProductId.set(product.id, orig);
      if (product.shopifyId) origByProductId.set(product.shopifyId, orig);
      if (product.handle) origByHandle.set(product.handle.toLowerCase(), orig);
    }
  }

  staticIndexCache = {
    byVariantId,
    byProductId,
    byHandle,
    origByVariantId,
    origByProductId,
    origByHandle,
  };
  return staticIndexCache;
}

/**
 * Resolves compare-at / MRP originalPrice from cached live catalog or static catalog when higher than price.
 */
export function lookupCatalogOriginalPrice(refs: {
  variantId?: string;
  productId?: string;
  handle?: string;
  sellingPrice?: number;
}): number {
  const { variantId, productId, handle, sellingPrice = 0 } = refs;
  const normalizedHandle = handle?.trim().toLowerCase();

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_CATALOG_KEY);
      if (raw) {
        const liveCatalog = JSON.parse(raw) as ShopProduct[];
        if (Array.isArray(liveCatalog)) {
          const match = liveCatalog.find(
            (p) =>
              (variantId && p.variantId === variantId) ||
              (productId && (p.id === productId || p.shopifyId === productId)) ||
              (normalizedHandle && p.handle?.toLowerCase() === normalizedHandle)
          );
          const orig = parsePositivePrice(match?.originalPrice);
          if (orig > sellingPrice) return orig;
        }
      }
    } catch {
      // Ignore malformed cache
    }
  }

  const index = getStaticPriceIndex();
  const staticOrig =
    (variantId && index.origByVariantId.get(variantId)) ||
    (productId && index.origByProductId.get(productId)) ||
    (normalizedHandle && index.origByHandle.get(normalizedHandle)) ||
    0;

  return staticOrig > sellingPrice ? staticOrig : 0;
}

/**
 * Resolves a fallback INR unit price from cached live Shopify catalog first, then static catalog.
 */
export function lookupCatalogPrice(refs: {
  variantId?: string;
  productId?: string;
  handle?: string;
}): number {
  const { variantId, productId, handle } = refs;
  const normalizedHandle = handle?.trim().toLowerCase();

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_CATALOG_KEY);
      if (raw) {
        const liveCatalog = JSON.parse(raw) as ShopProduct[];
        if (Array.isArray(liveCatalog)) {
          const match = liveCatalog.find(
            (p) =>
              (variantId && p.variantId === variantId) ||
              (productId && (p.id === productId || p.shopifyId === productId)) ||
              (normalizedHandle && p.handle?.toLowerCase() === normalizedHandle)
          );
          const livePrice = parsePositivePrice(match?.price);
          if (livePrice > 0) return livePrice;
        }
      }
    } catch {
      // Ignore malformed localStorage cache
    }
  }

  const index = getStaticPriceIndex();
  if (variantId && index.byVariantId.has(variantId)) {
    return index.byVariantId.get(variantId) || 0;
  }
  if (productId && index.byProductId.has(productId)) {
    return index.byProductId.get(productId) || 0;
  }
  if (normalizedHandle && index.byHandle.has(normalizedHandle)) {
    return index.byHandle.get(normalizedHandle) || 0;
  }

  return 0;
}

const GET_VARIANT_PRICE_QUERY = `
  query GetVariantPrice($id: ID!) @inContext(country: IN) {
    node(id: $id) {
      ... on ProductVariant {
        id
        price {
          amount
          currencyCode
        }
      }
    }
  }
`;

/**
 * Queries live Storefront variant price in INR as a last-resort hydration guard for Buy Now / checkout.
 */
export async function fetchVariantPriceFromShopify(variantId: string): Promise<number> {
  if (!variantId) return 0;
  try {
    const data = await onlineStoreFetch<{
      node?: { price?: { amount?: string } } | null;
    }>(GET_VARIANT_PRICE_QUERY, { id: variantId });
    return parsePositivePrice(data.node?.price?.amount);
  } catch {
    return 0;
  }
}
