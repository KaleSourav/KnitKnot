/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MainCategory {
  id: string;
  slug: string;
  name: string;
  count: number;
  tagline: string;
  description: string;
  image: string;
  accentBg: string;
  accentBorder: string;
  badge: string;
  editorialNote: string;
  subcategories: string[];
}

export interface ProductLike {
  id?: string;
  shopifyId?: string;
  handle?: string;
  name?: string;
  title?: string;
  category?: string;
  rawCategory?: string;
  productType?: string;
  tags?: string[];
  createdAt?: string;
  publishedAt?: string;
  collectionHandles?: string[];
  collectionIds?: string[];
  collections?: Array<string | { id?: string; handle?: string; title?: string }>;
}

export interface ShopifyCollectionDefinition {
  key: string;
  slug: string;
  shopifyHandle: string;
  shopifyId: string;
  shopifyTitle: string;
  displayName: string;
  fullDisplayName: string;
  defaultCount: number;
}

/**
 * Authoritative central mapping between storefront categories and actual Shopify collections
 * verified on store 04wv6h-ut.myshopify.com.
 */
export const SHOPIFY_COLLECTION_REGISTRY: ShopifyCollectionDefinition[] = [
  {
    key: 'flowers',
    slug: 'flowers',
    shopifyHandle: 'flowers',
    shopifyId: 'gid://shopify/Collection/303428501567',
    shopifyTitle: 'Flowers',
    displayName: 'Flowers',
    fullDisplayName: 'Flowers',
    defaultCount: 101,
  },
  {
    key: 'bouquets',
    slug: 'bouquets',
    shopifyHandle: 'bouquets',
    shopifyId: 'gid://shopify/Collection/304895131711',
    shopifyTitle: 'Bouquets',
    displayName: 'Bouquets',
    fullDisplayName: 'Bouquets',
    defaultCount: 45,
  },
  {
    key: 'plushies',
    slug: 'plushies',
    shopifyHandle: 'plushies',
    shopifyId: 'gid://shopify/Collection/304894672959',
    shopifyTitle: 'Plushies',
    displayName: 'Plushies',
    fullDisplayName: 'Plushies',
    defaultCount: 15,
  },
  {
    key: 'bags',
    slug: 'bags',
    shopifyHandle: 'bags',
    shopifyId: 'gid://shopify/Collection/303428567103',
    shopifyTitle: 'Bags',
    displayName: 'Bags',
    fullDisplayName: 'Bags',
    defaultCount: 21,
  },
  {
    key: 'keychains',
    slug: 'keychains',
    shopifyHandle: 'keychains-bag-charms',
    shopifyId: 'gid://shopify/Collection/303428403263',
    shopifyTitle: 'Keychains',
    displayName: 'Keychains',
    fullDisplayName: 'Keychains & Bag Charms',
    defaultCount: 40,
  },
  {
    key: 'flower pots',
    slug: 'flower-pots',
    shopifyHandle: 'flower-pots',
    shopifyId: 'gid://shopify/Collection/303428436031',
    shopifyTitle: 'Flower Pots',
    displayName: 'Flower Pots',
    fullDisplayName: 'Flower Pots',
    defaultCount: 9,
  },
  {
    key: 'home decor',
    slug: 'home-decor',
    shopifyHandle: 'home-decor',
    shopifyId: 'gid://shopify/Collection/303428468799',
    shopifyTitle: 'Home Decor',
    displayName: 'Home Decor',
    fullDisplayName: 'Home Decor',
    defaultCount: 33,
  },
  {
    key: 'accessories',
    slug: 'accessories',
    shopifyHandle: 'accessories',
    shopifyId: 'gid://shopify/Collection/303428534335',
    shopifyTitle: 'Accessories',
    displayName: 'Accessories',
    fullDisplayName: 'Accessories',
    defaultCount: 28,
  },
];

const REGISTRY_BY_KEY = new Map(SHOPIFY_COLLECTION_REGISTRY.map((c) => [c.key, c]));
const REGISTRY_BY_HANDLE = new Map(SHOPIFY_COLLECTION_REGISTRY.map((c) => [c.shopifyHandle, c]));

/**
 * Fallback counts for initial 0ms hydration before live Shopify collection counts arrive.
 */
export const SHOPIFY_COLLECTION_COUNTS: Record<string, number> = {
  'flowers': 101,
  'bouquets': 45,
  'keychains': 40,
  'keychains-and-bag-charms': 40,
  'keychains-bag-charms': 40,
  'flower pots': 9,
  'flower-pots': 9,
  'plushies': 15,
  'home decor': 33,
  'home-decor': 33,
  'bags': 21,
  'accessories': 28,
};

/**
 * Narrowly scoped protection for the three Plushie Bouquet SKUs whose titles contain "Plushie":
 * they belong exclusively to Bouquets and must never appear inside Plushies.
 */
export const BOUQUET_PRODUCT_ID_OVERRIDES = new Set<string>([
  '8606379737151', // Hello kitty plushie bouquet
  '8606345560127', // Stitch Plushie Bouquet | Handmade Crochet Gift Bouquet
  '8606306402367', // Snoopy Plushie Bouquet | Handmade Crochet Gift Bouquet
]);

export function extractNumericShopifyId(id?: string): string {
  if (!id) return '';
  const str = String(id).trim();
  const match = str.match(/(\d+)$/);
  return match ? match[1] : str;
}

/**
 * Comparator placing newly added Shopify products at the upper/top side of every category.
 * Uses publication time (including newly released drafts), then creation time, falling back to monotonic Shopify numeric IDs.
 */
export function compareProductsNewestFirst(a: ProductLike, b: ProductLike): number {
  const timeA = Date.parse(a.publishedAt || a.createdAt || '');
  const timeB = Date.parse(b.publishedAt || b.createdAt || '');
  const validA = Number.isFinite(timeA);
  const validB = Number.isFinite(timeB);

  if (validA && validB && timeA !== timeB) {
    return timeB - timeA;
  }
  if (validB && !validA) return 1;
  if (validA && !validB) return -1;

  const numA = Number(extractNumericShopifyId(a.shopifyId || a.id)) || 0;
  const numB = Number(extractNumericShopifyId(b.shopifyId || b.id)) || 0;
  if (numA !== numB) {
    return numB - numA;
  }
  return 0;
}

export function isProductExcludedFromCollection(p: ProductLike, targetCategory: string): boolean {
  const normTarget = normalizeCategory(targetCategory);
  if (normTarget !== 'plushies') return false;
  const numId = extractNumericShopifyId(p.shopifyId || p.id);
  return Boolean(numId && BOUQUET_PRODUCT_ID_OVERRIDES.has(numId));
}

function resolveCollectionKeyFromProductType(rawType?: string): string | null {
  if (!rawType) return null;
  const cleaned = rawType.trim();
  if (!cleaned) return null;
  return normalizeCategory(cleaned);
}

function resolveCollectionKeyFromLegacyTag(rawTag: string): string | null {
  const t = rawTag.toLowerCase().trim();
  if (t === 'knotsnco-collection-flowers' || t === 'flowers') return 'flowers';
  if (t === 'knotsnco-collection-bouquets' || t === 'bouquets') return 'bouquets';
  if (t === 'knotsnco-collection-keychains' || t === 'keychains' || t === 'keychains-bag-charms') return 'keychains';
  if (t === 'knotsnco-collection-flower-pots' || t === 'flower pots' || t === 'flower-pots') return 'flower pots';
  if (t === 'knotsnco-collection-plushies' || t === 'plushies') return 'plushies';
  if (t === 'knotsnco-collection-home-decor' || t === 'home decor' || t === 'home-decor') return 'home decor';
  if (t === 'knotsnco-collection-bags' || t === 'bags') return 'bags';
  if (t === 'knotsnco-collection-accessories' || t === 'accessories') return 'accessories';
  return null;
}

function extractRawCollectionTokens(p: ProductLike): string[] {
  const tokens: string[] = [];
  if (Array.isArray(p.collectionHandles)) {
    for (const h of p.collectionHandles) {
      if (h && typeof h === 'string') tokens.push(h);
    }
  }
  if (Array.isArray(p.collections)) {
    for (const entry of p.collections) {
      if (typeof entry === 'string') {
        tokens.push(entry);
      } else if (entry && typeof entry === 'object') {
        if (entry.handle) tokens.push(entry.handle);
        else if (entry.title) tokens.push(entry.title);
      }
    }
  }
  return tokens;
}

/**
 * Resolves ALL Shopify collection keys a product belongs to using strict authority precedence:
 * 1. Narrow 3-ID Bouquet protection (guarantees Bouquets membership & Plushies exclusion)
 * 2. Authoritative Shopify collection handles attached from Shopify Storefront/Collection APIs
 * 3. Explicit Shopify `productType` / `rawCategory` (never overridden by title keywords)
 * 4. Explicit legacy collection tags (never generic descriptive tags)
 * 5. Previously normalized `category` field
 * 6. Last-resort title fallback (offering-first: `bouquet` evaluated before `plushie`)
 */
export function getProductCollectionKeys(p: ProductLike): string[] {
  const numId = extractNumericShopifyId(p.shopifyId || p.id);
  const isProtectedBouquet = Boolean(numId && BOUQUET_PRODUCT_ID_OVERRIDES.has(numId));

  // 1 & 2. Authoritative Shopify collection membership takes absolute precedence
  const rawHandles = extractRawCollectionTokens(p);
  if (rawHandles.length > 0) {
    const deduped: string[] = [];
    for (const handle of rawHandles) {
      const key = normalizeCategory(handle);
      if (!key) continue;
      if (isProtectedBouquet && key === 'plushies') continue;
      if (!deduped.includes(key)) deduped.push(key);
    }
    if (isProtectedBouquet && !deduped.includes('bouquets')) {
      deduped.unshift('bouquets');
    }
    if (deduped.length > 0) return deduped;
  }

  // Protected Bouquets IDs always resolve to Bouquets even when collection metadata is absent
  if (isProtectedBouquet) {
    return ['bouquets'];
  }

  // 3. Explicit Shopify `productType` (authoritative product classification before tags or title words)
  const typeKey =
    resolveCollectionKeyFromProductType(p.productType) ||
    resolveCollectionKeyFromProductType(p.rawCategory);
  if (typeKey) {
    return [typeKey];
  }

  // 4. Legacy explicit collection tags (never fuzzy descriptive tags like "plushie bouquet")
  const tags = p.tags || [];
  const tagKeys: string[] = [];
  for (const tag of tags) {
    const resolved = resolveCollectionKeyFromLegacyTag(tag);
    if (resolved && !tagKeys.includes(resolved)) {
      tagKeys.push(resolved);
    }
  }
  if (tagKeys.length > 0) {
    // Ensure bouquets wins over plushies if both legacy tags somehow appeared
    if (tagKeys.includes('bouquets') && tagKeys.includes('plushies')) {
      return ['bouquets', ...tagKeys.filter((k) => k !== 'bouquets')];
    }
    return tagKeys;
  }

  // 5. Fallback to existing category property if non-empty
  if (p.category) {
    const catKey = normalizeCategory(p.category);
    if (catKey) return [catKey];
  }

  // 6. Last-resort title fallback (offering type before character/subject words)
  const lowerTitle = (p.name || p.title || '').toLowerCase().trim();
  if (!lowerTitle) return [];

  if (lowerTitle.includes('flower pot') || lowerTitle.includes('planter')) return ['flower pots'];
  if (lowerTitle.includes('bouquet')) return ['bouquets'];
  if (lowerTitle.includes('keychain')) return ['keychains'];
  if (lowerTitle.includes('tote') || lowerTitle.includes('potli') || (lowerTitle.includes('bag') && !lowerTitle.includes('charm'))) {
    return ['bags'];
  }
  if (lowerTitle.includes('standee') || lowerTitle.includes('magnet')) return ['home decor'];
  if (
    lowerTitle.includes('clip') ||
    lowerTitle.includes('bandana') ||
    lowerTitle.includes('earring') ||
    lowerTitle.includes('stud') ||
    lowerTitle.includes('gajra') ||
    lowerTitle.includes('scrunchie')
  ) {
    return ['accessories'];
  }
  if (lowerTitle.includes('plushie') || lowerTitle.includes('duck') || lowerTitle.includes('teddy')) {
    return ['plushies'];
  }
  if (
    lowerTitle.includes('rose') ||
    lowerTitle.includes('tulip') ||
    lowerTitle.includes('sunflower') ||
    lowerTitle.includes('lily') ||
    lowerTitle.includes('daisy')
  ) {
    return ['flowers'];
  }

  return [];
}

/**
 * Returns the primary canonical collection key for a product.
 */
export function getShopifyCollection(p: ProductLike): string | null {
  const keys = getProductCollectionKeys(p);
  if (keys.length === 0) return null;
  if (keys.length === 1) return keys[0];

  const typeKey =
    resolveCollectionKeyFromProductType(p.productType) ||
    resolveCollectionKeyFromProductType(p.rawCategory);
  if (typeKey && keys.includes(typeKey)) {
    return typeKey;
  }

  return keys[0];
}

/**
 * Checks whether a product belongs to a specific Shopify collection / category slug or name.
 */
export function productBelongsToCollection(p: ProductLike, targetCategory: string): boolean {
  const targetKey = normalizeCategory(targetCategory);
  if (!targetKey || targetKey === 'all') return true;
  if (isProductExcludedFromCollection(p, targetKey)) return false;
  return getProductCollectionKeys(p).includes(targetKey);
}

/**
 * Resolves any category name, slug, or Shopify handle to the exact Shopify collection handle.
 */
export function getShopifyHandleForCategory(categoryOrHandle?: string): string {
  const key = normalizeCategory(categoryOrHandle);
  if (!key || key === 'all') return '';
  const match = REGISTRY_BY_KEY.get(key);
  if (match) return match.shopifyHandle;
  return String(categoryOrHandle || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatCategoryDisplayName(keyOrHandle: string): string {
  const norm = normalizeCategory(keyOrHandle);
  const reg = REGISTRY_BY_KEY.get(norm) || REGISTRY_BY_HANDLE.get(String(keyOrHandle).toLowerCase().trim());
  if (reg) return reg.displayName;
  return norm
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export interface CollectionMetaLike {
  handle: string;
  productIds?: string[];
}

/**
 * Computes consistent per-collection counts across Shop pill bar, Category cards, and Navigation Drawer.
 * When live Shopify `collectionsMeta` is loaded, uses verified collection member IDs intersected
 * with available storefront products so pill counts always match the collection view exactly.
 */
export function computeCategoryCounts(
  products: ProductLike[],
  collectionsMeta: CollectionMetaLike[] = []
): Record<string, number> {
  const deduped: ProductLike[] = [];
  const seenIds = new Set<string>();
  const productByNumId = new Map<string, ProductLike>();

  for (const p of products) {
    const pid = p.shopifyId || p.id || p.handle || p.name || '';
    if (!pid || seenIds.has(pid)) continue;
    seenIds.add(pid);
    deduped.push(p);
    const numId = extractNumericShopifyId(p.shopifyId || p.id);
    if (numId) productByNumId.set(numId, p);
  }

  const counts: Record<string, number> = {};
  const coveredKeys = new Set<string>();

  if (collectionsMeta.length > 0 && productByNumId.size > 0) {
    for (const meta of collectionsMeta) {
      if (!meta.handle || !Array.isArray(meta.productIds)) continue;
      const key = normalizeCategory(meta.handle);
      if (!key) continue;
      coveredKeys.add(key);

      let count = 0;
      const seenMembers = new Set<string>();
      for (const rawId of meta.productIds) {
        const numId = extractNumericShopifyId(rawId);
        if (!numId || seenMembers.has(numId)) continue;
        seenMembers.add(numId);
        const prod = productByNumId.get(numId);
        if (!prod) continue;
        if (isProductExcludedFromCollection(prod, key)) continue;
        count++;
      }

      // Guarantee protected bouquet IDs count toward Bouquets if missing from snapshot
      if (key === 'bouquets') {
        for (const numId of BOUQUET_PRODUCT_ID_OVERRIDES) {
          if (!seenMembers.has(numId) && productByNumId.has(numId)) {
            count++;
          }
        }
      }

      counts[key] = count;
    }
  }

  for (const p of deduped) {
    for (const key of getProductCollectionKeys(p)) {
      if (coveredKeys.has(key)) continue;
      if (isProductExcludedFromCollection(p, key)) continue;
      counts[key] = (counts[key] || 0) + 1;
    }
  }

  return counts;
}

export const MAIN_CATEGORIES: MainCategory[] = [
  {
    id: 'flowers',
    slug: 'flowers',
    name: 'Flowers',
    count: 101,
    tagline: 'Flowers That Never Ghost You 🌸',
    description: 'Handcrafted single roses, pastel tulips, sunny sunflowers, lilies & daisies stitched with love by our Dadis.',
    image: '/products/bouquet.jpg',
    accentBg: '#F5C4D5', // Pastel Pink
    accentBorder: '#811B2B',
    badge: 'Everlasting Blooms',
    editorialNote: 'No wilting, no watering — just pure handmade joy on your table.',
    subcategories: ['Crochet Roses', 'Pastel Tulips', 'Sunflowers', 'Calla Lilies', 'Daisies', 'Fillers & Foliage'],
  },
  {
    id: 'bouquets',
    slug: 'bouquets',
    name: 'Bouquets',
    count: 45,
    tagline: 'Arrangements That Last Forever 💐',
    description: 'Pre-assembled artisanal bouquets wrapped in butter yellow paper and satin ribbons for unforgettable celebrations.',
    image: '/products/bouquet.jpg',
    accentBg: '#FFF2A3', // Soft Butter Yellow
    accentBorder: '#811B2B',
    badge: 'Artisan Bouquets',
    editorialNote: 'Every bouquet is carefully curated, tied by hand, and arrives in pristine presentation boxes.',
    subcategories: ['Grand Bouquets', 'Pastel Mixes', 'Rose Bunches', 'Sunflower Bundles'],
  },
  {
    id: 'flower-pots',
    slug: 'flower-pots',
    name: 'Flower Pots',
    count: 9,
    tagline: 'Cozy Desktop Gardens 🪴',
    description: 'Mini knitted desk planters, fairy-lit lily pots, smiling heart pots & blooming potted plants for your study desk.',
    image: '/products/tulips.jpg',
    accentBg: '#C5E7D4', // Muted Mint
    accentBorder: '#811B2B',
    badge: 'Desktop Companions',
    editorialNote: 'Bring a touch of calm greenery and handmade warmth to your workspace.',
    subcategories: ['Lit Lily Pots', 'Heart Pots', 'Potted Tulips', 'Daisy Planters', 'Ceramic & Knitted Bases'],
  },
  {
    id: 'keychains-and-bag-charms',
    slug: 'keychains-and-bag-charms',
    name: 'Keychains & Bag Charms',
    count: 40,
    tagline: 'Little Friends On The Go 🔑',
    description: 'Amigurumi fruit turtles, cute duckies, puffy floral charms, and lucky evil eyes to carry everywhere.',
    image: '/products/bunny.jpg',
    accentBg: '#F5DD91', // Butter Yellow
    accentBorder: '#811B2B',
    badge: 'Pocket Pals',
    editorialNote: 'Attach them to your tote or backpack for instant dopamine.',
    subcategories: ['Fruit Turtles', 'Amigurumi Animals', 'Puffy Flower Charms', 'Evil Eye Talismans', 'Mini Bouquets'],
  },
  {
    id: 'plushies',
    slug: 'plushies',
    name: 'Plushies',
    count: 15,
    tagline: 'Squishy Amigurumi Buddies 🧸',
    description: 'Chubby crochet animals, huggable teddy bears, sleepy bunnies and playful character plushies.',
    image: '/products/bunny.jpg',
    accentBg: '#E8D5F5', // Soft Lilac
    accentBorder: '#811B2B',
    badge: 'Huggable Friends',
    editorialNote: 'Stuffed with hypoallergenic plush fill and made to be cherished forever.',
    subcategories: ['Teddy Bears', 'Sleepy Bunnies', 'Fruit Pals', 'Desk Plushies'],
  },
  {
    id: 'accessories',
    slug: 'accessories',
    name: 'Accessories',
    count: 28,
    tagline: 'Wearable Handmade Art 🎀',
    description: 'Hand-knitted bandanas, dainty floral earrings, hair scrunchies & clips designed for playful Gen-Z styling.',
    image: '/products/accessories.jpg',
    accentBg: '#F4D2BB', // Soft Peach
    accentBorder: '#811B2B',
    badge: 'Slow Fashion',
    editorialNote: 'Crafted with super-soft combed cotton for everyday comfort and compliments.',
    subcategories: ['Floral Bandanas', 'Crochet Hairclips', 'Statement Earrings', 'Scrunchies'],
  },
  {
    id: 'bags',
    slug: 'bags',
    name: 'Bags',
    count: 21,
    tagline: 'Statement Granny Square Totes 👜',
    description: 'Handcrafted floral tote bags, boho shoulder carryalls, and phone pouches stitched with durable cotton yarn.',
    image: '/products/tote.jpg',
    accentBg: '#BBDDEB', // Powder Blue
    accentBorder: '#811B2B',
    badge: 'Boutique Carryalls',
    editorialNote: 'Sturdy, roomy, and completely unique — turn sidewalks into runways.',
    subcategories: ['Daisy Totes', 'Granny Square Bags', 'Shoulder Pouches', 'Crossbody Slings'],
  },
  {
    id: 'home-decor',
    slug: 'home-decor',
    name: 'Home Decor',
    count: 33,
    tagline: 'Handmade Cozy Corners 🛋️',
    description: 'Cute crochet standees, fridge magnets, amigurumi characters & table centerpieces to brighten your room.',
    image: '/products/utility.jpg',
    accentBg: '#FFF5CC', // Warm Cream
    accentBorder: '#811B2B',
    badge: 'Room Accents',
    editorialNote: 'Add soft textures and handcrafted whimsy to any nook in your home.',
    subcategories: ['Table Standees', 'Cute Fridge Magnets', 'Amigurumi Figures', 'Knitted Vases'],
  },
];

/**
 * Normalizes any category string for consistent matching across UI components.
 */
export function normalizeCategory(cat?: string): string {
  if (!cat) return '';
  const cleaned = cat
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned === 'bouquet' || cleaned === 'bouquets') return 'bouquets';
  if (cleaned === 'flower' || cleaned === 'flowers' || cleaned === 'filler' || cleaned === 'fillers') return 'flowers';
  if (
    cleaned === 'keychain' ||
    cleaned === 'keychains' ||
    cleaned === 'keychains and bag charms' ||
    cleaned === 'keychains bag charms' ||
    cleaned === 'bag charm' ||
    cleaned === 'bag charms' ||
    cleaned === 'charm' ||
    cleaned === 'charms'
  ) {
    return 'keychains';
  }
  if (cleaned === 'bag' || cleaned === 'bags' || cleaned === 'tote' || cleaned === 'totes') return 'bags';
  if (cleaned === 'plushie' || cleaned === 'plushies' || cleaned === 'characters' || cleaned === 'character') return 'plushies';
  if (
    cleaned === 'flower pot' ||
    cleaned === 'flower pots' ||
    cleaned === 'pots' ||
    cleaned === 'pot' ||
    cleaned === 'vase' ||
    cleaned === 'vases'
  ) {
    return 'flower pots';
  }
  if (
    cleaned === 'home decor' ||
    cleaned === 'homedecor' ||
    cleaned === 'decor' ||
    cleaned === 'standee' ||
    cleaned === 'standees' ||
    cleaned === 'fridge magnet' ||
    cleaned === 'fridge magnets' ||
    cleaned === 'magnet'
  ) {
    return 'home decor';
  }
  if (
    cleaned === 'accessory' ||
    cleaned === 'accessories' ||
    cleaned === 'hair accessories' ||
    cleaned === 'hair accessory' ||
    cleaned === 'earring' ||
    cleaned === 'earrings' ||
    cleaned === 'bandana' ||
    cleaned === 'bandanas'
  ) {
    return 'accessories';
  }
  return cleaned;
}

/**
 * Maps any Shopify collection memberships, productType, title, or tags to the primary display category.
 */
export function mapToMainCategory(
  rawCategory: string = '',
  title: string = '',
  tags: string[] = [],
  collectionHandles?: string[],
  id?: string
): string {
  const col = getShopifyCollection({
    id,
    shopifyId: id,
    productType: rawCategory,
    rawCategory,
    title,
    name: title,
    tags,
    collectionHandles,
  });
  if (col) {
    return formatCategoryDisplayName(col);
  }
  return 'Flowers';
}

export function getCategorySlug(categoryName: string): string {
  const norm = normalizeCategory(categoryName);
  const reg = REGISTRY_BY_KEY.get(norm);
  if (reg) return reg.slug;
  return norm.replace(/\s+/g, '-');
}

const FLOWER_FILLER_OR_STICK_KEYWORDS = [
  'leaf',
  'leaves',
  'baby breath',
  "baby's breath",
  'babys breath',
  'dancing lady',
  'filler',
  'foliage',
  'stem filler',
  'decorative stick',
  'heart stick',
  'lavender heart stick',
  'stick',
  'character -',
  'character ',
  'charm',
  'spidey',
  'batman',
  'hello kitty',
  'honey bee',
  'birthday hat bear',
  'bear',
  'rabbit',
  'chick',
  'duck',
  'penguin',
  'eucalyptus',
];

const MAIN_FLOWER_KEYWORDS = [
  'rose',
  'tulip',
  'sunflower',
  'lily',
  'daisy',
  'daisies',
  'orchid',
  'peony',
  'carnation',
  'marigold',
  'lotus',
  'lavender',
  'poppy',
  'hibiscus',
  'hydrangea',
  'gerbera',
  'magnolia',
  'cherry blossom',
];

/**
 * Splits items inside the Flowers collection into Section A (main crochet flowers)
 * and Section B (sticks, leaves, fillers & character stems) purely for storefront
 * visual organization without altering Shopify collection membership or titles.
 */
export function isFlowerFillerOrStick(product: ProductLike): boolean {
  const title = (product.name || product.title || '').toLowerCase().trim();
  const productType = (product.productType || product.rawCategory || '').toLowerCase().trim();
  const tags = Array.isArray(product.tags) ? product.tags.map((t) => String(t).toLowerCase()) : [];

  if (
    tags.some(
      (t) =>
        t.includes('filler') ||
        t.includes('flower-stick') ||
        t.includes('leaf-stick') ||
        t.includes('leaves') ||
        t === 'sticks'
    ) ||
    productType.includes('filler') ||
    productType.includes('leaf') ||
    productType.includes('stick')
  ) {
    return true;
  }

  // Explicitly catch sticks/leaves/character stems even when their title mentions "lavender" or "heart"
  if (FLOWER_FILLER_OR_STICK_KEYWORDS.some((kw) => title.includes(kw))) {
    return true;
  }

  // Pure flower names always belong in Section A
  if (MAIN_FLOWER_KEYWORDS.some((kw) => title.includes(kw))) {
    return false;
  }

  return false;
}

// Backward compatibility alias
export const CATEGORIES_DATA = MAIN_CATEGORIES;

