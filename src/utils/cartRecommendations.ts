import { ShopProduct } from '../data/allProductsData';
import { CartItemDetails } from '../context/CartContext';
import { formatCategoryDisplayName, getShopifyCollection } from '../data/categories';
import { calculateCartRewards } from '../../shared/rewardTiers';
import { parsePositivePrice } from './priceResolution';

export type CanonicalCollection =
  | 'Bouquets'
  | 'Flowers'
  | 'Plushies'
  | 'Bags'
  | 'Keychains'
  | 'Flower Pots'
  | 'Home Decor'
  | 'Accessories';

const CATEGORY_NORMALIZATION: Record<string, CanonicalCollection> = {
  bouquets: 'Bouquets',
  bouquet: 'Bouquets',
  flowers: 'Flowers',
  flower: 'Flowers',
  fillers: 'Flowers',
  'bouquet stems': 'Flowers',
  plushies: 'Plushies',
  plushie: 'Plushies',
  characters: 'Plushies',
  character: 'Plushies',
  bags: 'Bags',
  bag: 'Bags',
  keychains: 'Keychains',
  keychain: 'Keychains',
  'bag charms': 'Keychains',
  'flower pots': 'Flower Pots',
  'flower pot': 'Flower Pots',
  vases: 'Flower Pots',
  vase: 'Flower Pots',
  'home decor': 'Home Decor',
  'home decor frames': 'Home Decor',
  standees: 'Home Decor',
  'fridge magnets': 'Home Decor',
  accessories: 'Accessories',
  accessory: 'Accessories',
  'hair accessories': 'Accessories',
  earrings: 'Accessories',
  bandanas: 'Accessories',
};

const PAIRING_AFFINITY: Record<CanonicalCollection, CanonicalCollection[]> = {
  Bouquets: ['Keychains', 'Flower Pots', 'Home Decor', 'Accessories', 'Flowers'],
  Flowers: ['Flower Pots', 'Flowers', 'Bouquets', 'Home Decor', 'Keychains'],
  Bags: ['Keychains', 'Accessories', 'Plushies', 'Flowers'],
  Plushies: ['Keychains', 'Flowers', 'Accessories', 'Home Decor'],
  'Flower Pots': ['Flowers', 'Home Decor', 'Flower Pots', 'Keychains'],
  'Home Decor': ['Flower Pots', 'Home Decor', 'Flowers', 'Keychains'],
  Keychains: ['Accessories', 'Bags', 'Plushies', 'Flowers'],
  Accessories: ['Keychains', 'Bags', 'Flowers', 'Plushies'],
};

const PAIR_REASON_LABELS: Partial<Record<`${CanonicalCollection}->${CanonicalCollection}`, string>> = {
  'Bouquets->Keychains': 'Gift Bag Add-On',
  'Bouquets->Flower Pots': 'Keepsake Match',
  'Bouquets->Accessories': 'Sweet Pairing',
  'Flowers->Flower Pots': 'Display It In',
  'Flowers->Bouquets': 'Bundle & Save',
  'Bags->Keychains': 'Style Your Bag',
  'Bags->Accessories': 'Match Your Look',
  'Plushies->Keychains': 'Cute Mini Twin',
  'Plushies->Flowers': 'Sweet Companion',
  'Flower Pots->Flowers': 'Stem Match',
  'Home Decor->Flower Pots': 'Room Aesthetic',
  'Keychains->Accessories': 'Pocket Pick',
  'Accessories->Keychains': 'Bag Charm Pair',
};

const POPULAR_STARTER_HANDLES = new Set([
  'flowers-mini-red-rose-garden-bouquet',
  'plushies-heart-plushie',
  'flowers-lotus-pink',
  'home-decor-photo-frame-pink',
  'bags-blue-daisy-tote',
]);

export interface CartRecommendation {
  product: ShopProduct;
  reason: string;
  unlocksNextTier: boolean;
  collection: CanonicalCollection;
}

export function normalizeToCollection(product: {
  id?: string;
  shopifyId?: string;
  rawCategory?: string;
  category?: string;
  name?: string;
  tags?: string[];
  collectionHandles?: string[];
}): CanonicalCollection {
  const resolved = getShopifyCollection({
    id: product.shopifyId || product.id,
    shopifyId: product.shopifyId || product.id,
    productType: product.rawCategory,
    rawCategory: product.rawCategory,
    category: product.category,
    name: product.name,
    tags: product.tags,
    collectionHandles: product.collectionHandles,
  });
  if (resolved) {
    const display = formatCategoryDisplayName(resolved);
    const mapped = CATEGORY_NORMALIZATION[display.toLowerCase()];
    if (mapped) return mapped;
  }

  const raw = (product.rawCategory || '').trim().toLowerCase();
  if (raw && CATEGORY_NORMALIZATION[raw]) return CATEGORY_NORMALIZATION[raw];

  const cat = (product.category || '').trim().toLowerCase();
  if (cat && CATEGORY_NORMALIZATION[cat]) return CATEGORY_NORMALIZATION[cat];

  const title = (product.name || '').toLowerCase();
  if (title.includes('bouquet')) return 'Bouquets';
  if (title.includes('keychain') || title.includes('charm')) return 'Keychains';
  if (title.includes('pot') || title.includes('vase')) return 'Flower Pots';
  if (title.includes('tote') || title.includes('bag')) return 'Bags';
  if (title.includes('plushie') || title.includes('bunny') || title.includes('kitty')) return 'Plushies';
  if (title.includes('clip') || title.includes('earring') || title.includes('gajra')) return 'Accessories';
  if (title.includes('frame') || title.includes('standee') || title.includes('coaster') || title.includes('magnet')) return 'Home Decor';
  return 'Flowers';
}

function buildProductLookup(catalog: ShopProduct[]) {
  const byVariant = new Map<string, ShopProduct>();
  const byHandle = new Map<string, ShopProduct>();
  for (const p of catalog) {
    if (p.variantId) byVariant.set(p.variantId, p);
    if (p.handle) byHandle.set(p.handle.toLowerCase(), p);
  }
  return { byVariant, byHandle };
}

/**
 * Generates personalized product recommendations based on items currently in cart/checkout,
 * matching categories, occasions, color palette, and next reward tier threshold.
 */
export function getCartRecommendations(
  cartItems: CartItemDetails[],
  catalog: ShopProduct[],
  currentSubtotal: number,
  options?: { maxResults?: number; maxPrice?: number }
): CartRecommendation[] {
  const maxResults = options?.maxResults ?? 6;
  const maxPrice = options?.maxPrice ?? Infinity;

  const { byVariant, byHandle } = buildProductLookup(catalog);
  const cartVariantIds = new Set(cartItems.map((it) => it.variantId));
  const cartHandles = new Set(cartItems.map((it) => it.handle?.toLowerCase()).filter(Boolean));

  const matchedCartProducts: ShopProduct[] = [];
  for (const it of cartItems) {
    const match =
      byVariant.get(it.variantId) ||
      (it.handle ? byHandle.get(it.handle.toLowerCase()) : undefined);
    if (match) matchedCartProducts.push(match);
  }

  const cartCollections = matchedCartProducts.map(normalizeToCollection);
  const cartColors = new Set(matchedCartProducts.map((p) => p.color).filter(Boolean));
  const cartOccasions = new Set(matchedCartProducts.flatMap((p) => p.occasions || []));

  const rewards = calculateCartRewards(currentSubtotal);

  const candidates = catalog.filter(
    (p) =>
      p.inStock &&
      Boolean(p.variantId) &&
      parsePositivePrice(p.price) > 0 &&
      p.price <= maxPrice &&
      Boolean(p.image) &&
      !cartVariantIds.has(p.variantId!) &&
      !(p.handle && cartHandles.has(p.handle.toLowerCase()))
  );

  const scored: Array<{
    product: ShopProduct;
    score: number;
    reason: string;
    unlocksNextTier: boolean;
    collection: CanonicalCollection;
  }> = candidates.map((product) => {
    const candCol = normalizeToCollection(product);
    let score = 0;
    let bestSourceCol: CanonicalCollection | null = null;
    let bestPairRank = Infinity;

    for (const srcCol of cartCollections) {
      const prefs = PAIRING_AFFINITY[srcCol] || [];
      const rank = prefs.indexOf(candCol);
      if (rank !== -1 && rank < bestPairRank) {
        bestPairRank = rank;
        bestSourceCol = srcCol;
      }
    }

    if (cartCollections.length === 0) {
      if (product.handle && POPULAR_STARTER_HANDLES.has(product.handle.toLowerCase())) {
        score += 45;
      }
      if (product.price <= 750) score += 18;
    } else if (bestPairRank !== Infinity) {
      score += Math.max(24, 54 - bestPairRank * 9);
    } else if (cartCollections.includes(candCol)) {
      score += 16;
    }

    if (cartColors.has(product.color)) {
      score += 14;
    } else if (['White', 'Soft Yellow', 'Pastel Lilac', 'Multi'].includes(product.color)) {
      score += 5;
    }

    const sharedOccasion = (product.occasions || []).some((occ) => cartOccasions.has(occ));
    if (sharedOccasion) score += 10;

    const unlocksDiscountTier =
      rewards.nextTier !== null && product.price >= rewards.amountToNextTier;
    const unlocksFreeDelivery =
      !rewards.freeShippingUnlocked && product.price >= rewards.amountToFreeShipping;
    const unlocksNextTier = unlocksDiscountTier || unlocksFreeDelivery;

    if (rewards.amountToNextTier > 0 || !rewards.freeShippingUnlocked) {
      if (unlocksDiscountTier && product.price <= rewards.amountToNextTier + 400) {
        score += 36;
      } else if (unlocksFreeDelivery && product.price <= rewards.amountToFreeShipping + 350) {
        score += 30;
      } else if (product.price <= 550) {
        score += 18;
      }
    } else if (product.price <= 650) {
      score += 12;
    }

    if (product.badge) score += 6;

    let reason = 'You May Also Pick';
    if (unlocksDiscountTier && rewards.nextTier) {
      reason = `Unlocks ${rewards.nextTier.label}`;
    } else if (unlocksFreeDelivery) {
      reason = 'Unlocks Free Delivery';
    } else if (bestSourceCol && PAIR_REASON_LABELS[`${bestSourceCol}->${candCol}`]) {
      reason = PAIR_REASON_LABELS[`${bestSourceCol}->${candCol}`]!;
    } else if (cartColors.has(product.color)) {
      reason = `${product.color} Match`;
    } else if (sharedOccasion) {
      reason = 'Great Gift Pair';
    } else if (cartCollections.length === 0 && product.badge) {
      reason = product.badge;
    }

    return { product, score, reason, unlocksNextTier, collection: candCol };
  });

  scored.sort((a, b) => b.score - a.score || a.product.price - b.product.price);

  // Pick diverse top items (at most 2 per category when enough variety exists)
  const picked: CartRecommendation[] = [];
  const colCounts = new Map<CanonicalCollection, number>();

  for (const entry of scored) {
    if (picked.length >= maxResults) break;
    const count = colCounts.get(entry.collection) || 0;
    if (count >= 2 && scored.length > maxResults * 2) continue;
    colCounts.set(entry.collection, count + 1);
    picked.push({
      product: entry.product,
      reason: entry.reason,
      unlocksNextTier: entry.unlocksNextTier,
      collection: entry.collection,
    });
  }

  return picked;
}

/**
 * Returns top complementary Shop category shortcuts for the cart's "Add more products" shelf.
 */
export function getSuggestedBrowseCategories(
  cartItems: CartItemDetails[],
  catalog: ShopProduct[]
): Array<{ categoryId: CanonicalCollection; label: string }> {
  const { byVariant, byHandle } = buildProductLookup(catalog);
  const srcCols: CanonicalCollection[] = [];

  for (const it of cartItems) {
    const match =
      byVariant.get(it.variantId) ||
      (it.handle ? byHandle.get(it.handle.toLowerCase()) : undefined);
    if (match) srcCols.push(normalizeToCollection(match));
  }

  const ordered: CanonicalCollection[] = [];
  for (const src of srcCols) {
    for (const pair of PAIRING_AFFINITY[src] || []) {
      if (!ordered.includes(pair)) ordered.push(pair);
    }
  }

  const fallbackOrder: CanonicalCollection[] = [
    'Keychains',
    'Flowers',
    'Flower Pots',
    'Accessories',
    'Plushies',
    'Bouquets',
  ];
  for (const col of fallbackOrder) {
    if (!ordered.includes(col)) ordered.push(col);
  }

  return ordered.slice(0, 4).map((categoryId) => ({
    categoryId,
    label: categoryId,
  }));
}
