import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { ALL_PRODUCTS, ProductVariantOption, ShopProduct } from '../data/allProductsData';
import { yarnCategory } from '../utils/routes';
import {
  onlineStoreFetch,
  type LiveShopifyCollectionSummary,
  type StorefrontCollectionNode as RawShopifyProductNode,
} from '../services/shopify';
import {
  BOUQUET_PRODUCT_ID_OVERRIDES,
  compareProductsNewestFirst,
  extractNumericShopifyId,
  mapToMainCategory,
  normalizeCategory,
} from '../data/categories';

// ─── LocalStorage Cache Keys ─────────────────────────────────────────────────

const LS_CATALOG_KEY = 'knotsnco_live_catalog';
const LS_CATALOG_TS_KEY = 'knotsnco_catalog_timestamp';
const LS_CATALOG_SCHEMA_KEY = 'knotsnco_catalog_schema';
const CURRENT_CATALOG_SCHEMA = 'online-store-v5';

// The local snapshot only seeds first paint. A visible tab always checks Shopify.
const CACHE_MAX_AGE_MS = 5 * 60 * 1000;
const CHECK_INTERVAL_MS = 1000;

// ─── Context Interface ───────────────────────────────────────────────────────

interface ProductContextValue {
  products: ShopProduct[];
  totalCount: number;
  collectionsMeta: LiveShopifyCollectionSummary[];
  collectionMembershipLoaded: boolean;
  isSyncing: boolean;
  lastSynced: Date | null;
  refreshProducts: () => Promise<void>;
  fetchSingleProduct: (idOrHandle: string) => Promise<ShopProduct | null>;
  getProduct: (idOrHandle: string) => ShopProduct | undefined;
}

const ProductContext = createContext<ProductContextValue | null>(null);

// ─── GraphQL Query for Catalog Batch ─────────────────────────────────────────

// A tiny change signal, also read with page one so a publication between
// the initial load and the first poll cannot be mistaken for the baseline.
const REVISION_FIELDS = `
  newest: products(first: 2, sortKey: CREATED_AT, reverse: true) {
    nodes { id publishedAt collections(first: 20) { nodes { id } } }
  }
  changed: products(first: 2, sortKey: UPDATED_AT, reverse: true) {
    nodes { id updatedAt }
  }
  collections(first: 20, sortKey: UPDATED_AT, reverse: true) {
    nodes { id updatedAt }
  }
`;
const CHECK_CATALOG = `query CatalogRevision @inContext(country: IN) { ${REVISION_FIELDS} }`;

const PRODUCT_FIELDS = `
  id title handle createdAt publishedAt updatedAt productType description tags
  collections(first: 20) { edges { node { id handle title } } }
  images(first: 10) { edges { node { url altText } } }
  variants(first: 20) {
    edges {
      node {
        id title availableForSale
        price { amount currencyCode }
        compareAtPrice { amount currencyCode }
        image { url altText }
        selectedOptions { name value }
      }
    }
  }
`;

const GET_PRODUCTS_BATCH_QUERY = `
  query GetLiveProducts($cursor: String) @inContext(country: IN) {
    ${REVISION_FIELDS}
    products(first: 150, after: $cursor, sortKey: CREATED_AT, reverse: true) {
      pageInfo { hasNextPage endCursor }
      nodes { ${PRODUCT_FIELDS} }
    }
  }
`;
const GET_SINGLE_PRODUCT_BY_ID_QUERY = `
  query GetSingleProductById($id: ID!) @inContext(country: IN) {
    product(id: $id) { ${PRODUCT_FIELDS} }
  }
`;
const GET_SINGLE_PRODUCT_BY_HANDLE_QUERY = `
  query GetSingleProductByHandle($handle: String!) @inContext(country: IN) {
    product(handle: $handle) { ${PRODUCT_FIELDS} }
  }
`;

interface Revision {
  newest: { nodes: { id: string; publishedAt: string; collections: { nodes: { id: string }[] } }[] };
  changed: { nodes: { id: string; updatedAt: string }[] };
  collections: { nodes: { id: string; updatedAt: string }[] };
}

function revisionKey({ newest, changed, collections }: Revision) {
  return JSON.stringify([newest.nodes, changed.nodes, collections.nodes]);
}

async function readCatalog() {
  const nodes = new Map<string, RawShopifyProductNode>();
  const cursors = new Set<string>();
  let cursor: string | null = null;
  let revision = '';
  do {
    const page: Revision & {
      products: {
        nodes: RawShopifyProductNode[];
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
      };
    } = await onlineStoreFetch(GET_PRODUCTS_BATCH_QUERY, { cursor }, AbortSignal.timeout(12000));
    const current = revisionKey(page);
    if (revision && revision !== current) throw new Error('Catalog changed during pagination');
    revision = current;
    for (const node of page.products.nodes) nodes.set(node.id, node);
    if (!page.products.pageInfo.hasNextPage) break;
    cursor = page.products.pageInfo.endCursor;
    if (!cursor || cursors.has(cursor)) throw new Error('Invalid Shopify pagination');
    cursors.add(cursor);
  } while (cursor);
  return { nodes: Array.from(nodes.values()), revision };
}

// Build counts and tabs from exactly the same publication as the product grid.
function collectionSummaries(nodes: RawShopifyProductNode[]) {
  const collections = new Map<string, LiveShopifyCollectionSummary>();
  for (const node of nodes) {
    for (const { node: col } of node.collections?.edges || []) {
      let entry = collections.get(col.id);
      if (!entry) {
        entry = { ...col, numericId: extractNumericShopifyId(col.id), productsCount: 0, productIds: [] };
        collections.set(col.id, entry);
      }
      entry.productIds.push(extractNumericShopifyId(node.id));
      entry.productsCount++;
    }
  }
  return Array.from(collections.values());
}

// ─── Helpers: Transform Shopify Node to ShopProduct ──────────────────────────

function normalizeHandles(handles: string[], productId: string): string[] {
  const numId = extractNumericShopifyId(productId);
  const isProtectedBouquet = Boolean(numId && BOUQUET_PRODUCT_ID_OVERRIDES.has(numId));
  const combined: string[] = [];

  const addHandle = (raw: string) => {
    const clean = String(raw || '').trim().toLowerCase();
    if (!clean) return;
    if (isProtectedBouquet && normalizeCategory(clean) === 'plushies') return;
    if (!combined.includes(clean)) combined.push(clean);
  };

  for (const h of handles) addHandle(h);
  if (isProtectedBouquet && !combined.includes('bouquets')) {
    combined.unshift('bouquets');
  }
  return combined;
}

export function transformShopifyNode(
  node: RawShopifyProductNode,
  existingMap: Map<string, ShopProduct>,
  collectionHandle?: string
): ShopProduct {
  const storefrontCollectionEdges = node.collections?.edges || [];
  const storefrontHandles = storefrontCollectionEdges.map((e) => e.node.handle).filter(Boolean);
  if (collectionHandle) storefrontHandles.push(collectionHandle);
  const collectionIds = storefrontCollectionEdges.map((e) => e.node.id).filter(Boolean);
  const collectionHandles = normalizeHandles(storefrontHandles, node.id);
  const yarn = yarnCategory(collectionHandles);
  // Yarn listings can be published before pricing, photos or inventory are ready.
  // Never reintroduce removed fields from a previous snapshot.
  const existing = yarn ? undefined : existingMap.get(node.id) || existingMap.get(node.handle);
  const variantEdges = node.variants?.edges || [];
  const mappedVariants: ProductVariantOption[] = variantEdges
    .map((edge) => {
      const v = edge.node;
      const amount = parseFloat(v.price?.amount || '0') || 0;
      const vPrice = yarn ? amount : Math.round(amount);
      const compare = v.compareAtPrice ? parseFloat(v.compareAtPrice.amount) : undefined;
      const vCompare = compare && !yarn ? Math.round(compare) : compare;
      return {
        id: v.id,
        title: v.title,
        price: vPrice,
        originalPrice: vCompare && vCompare > vPrice && (!yarn || vPrice > 0) ? vCompare : vPrice,
        availableForSale: yarn ? v.availableForSale === true && vPrice > 0 : v.availableForSale !== false,
        image: v.image?.url || undefined,
        selectedOptions: v.selectedOptions || [],
      };
    })
    .filter((v) => Boolean(v.id));
  const firstVariant =
    variantEdges.find((e) => e.node.availableForSale && parseFloat(e.node.price.amount) > 0)?.node ||
    variantEdges.find((e) => parseFloat(e.node.price.amount) > 0)?.node ||
    variantEdges[0]?.node;

  const imageUrls = (node.images?.edges || [])
    .map((e) => e.node.url)
    .filter(Boolean);
  const mainImage = imageUrls[0] || existing?.image || '';

  const parsedPrice = firstVariant ? parseFloat(firstVariant.price.amount) : NaN;
  const fallbackPrice = yarn ? 0 : existing?.price && existing.price > 0 ? existing.price : 499;
  const price = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : fallbackPrice;
  const compareAt = firstVariant?.compareAtPrice ? parseFloat(firstVariant.compareAtPrice.amount) : null;
  const originalPrice = price > 0 && compareAt && compareAt > price ? compareAt : existing?.originalPrice || null;

  let discount: string | null = null;
  if (originalPrice && originalPrice > price) {
    const pct = Math.round(((originalPrice - price) / originalPrice) * 100);
    discount = `${pct}% OFF`;
  }

  const category = yarn ?? mapToMainCategory(
    node.productType,
    node.title,
    node.tags,
    collectionHandles,
    node.id
  );

  const desc = (node.description || existing?.description || 'Handmade crochet, crafted with love by our artisans in Surat.')
    .replace(/\r?\n|\r/g, ' ')
    .trim();

  return {
    id: node.id,
    shopifyId: node.id,
    variantId: firstVariant?.id || existing?.variantId || undefined,
    variants: mappedVariants.length > 0 ? mappedVariants : existing?.variants,
    handle: node.handle,
    name: node.title,
    subtitle: yarn ?? (node.productType ? `Handmade Crochet ${node.productType}` : (existing?.subtitle || 'Handmade Crochet Creation')),
    category,
    rawCategory: node.productType || '',
    price,
    originalPrice,
    discount,
    badge: existing?.badge || null,
    image: mainImage,
    images: imageUrls.length > 0 ? imageUrls : existing?.images || [mainImage],
    colorSwatches: existing?.colorSwatches || ['#641623', '#FAF4ED'],
    inStock: yarn ? firstVariant?.availableForSale === true && price > 0 : firstVariant?.availableForSale !== false,
    occasions: existing?.occasions || ['Just Because', 'Birthdays', 'Anniversary'],
    color: existing?.color || 'Multi',
    description: desc,
    tags: node.tags || existing?.tags || [],
    createdAt: node.createdAt || existing?.createdAt,
    publishedAt: node.publishedAt || existing?.publishedAt,
    collectionHandles,
    collectionIds,
  };
}

function reconcileProductCategories(items: ShopProduct[]): ShopProduct[] {
  const deduped = new Map<string, ShopProduct>();
  for (const item of items) {
    if (!item?.id || deduped.has(item.id)) continue;
    const normalizedHandles = normalizeHandles(item.collectionHandles || [], item.id);
    const resolvedCategory = yarnCategory(normalizedHandles) ?? mapToMainCategory(
      item.rawCategory || '',
      item.name,
      item.tags || [],
      normalizedHandles,
      item.id
    );
    deduped.set(item.id, {
      ...item,
      collectionHandles: normalizedHandles,
      category: resolvedCategory,
    });
  }
  return Array.from(deduped.values()).sort(compareProductsNewestFirst);
}

// ─── Initial Hydration Helper ────────────────────────────────────────────────

/**
 * Returns the best available initial product list for instant render:
 *  1. Valid localStorage cache matching current schema & fresher than CACHE_MAX_AGE_MS → re-normalize & use it.
 *  2. Otherwise fall back to the bundled allProductsData snapshot so the page
 *     is never blank; ProductProvider will immediately fetch live data in the
 *     background and replace it.
 */
function getInitialProducts(): ShopProduct[] {
  if (typeof window === 'undefined') return reconcileProductCategories(ALL_PRODUCTS);
  try {
    const schema = localStorage.getItem(LS_CATALOG_SCHEMA_KEY);
    if (schema !== CURRENT_CATALOG_SCHEMA) {
      localStorage.removeItem(LS_CATALOG_KEY);
      localStorage.removeItem(LS_CATALOG_TS_KEY);
      return reconcileProductCategories(ALL_PRODUCTS);
    }
    const ts = localStorage.getItem(LS_CATALOG_TS_KEY);
    const age = ts ? Date.now() - parseInt(ts, 10) : Infinity;
    if (age < CACHE_MAX_AGE_MS) {
      const cached = localStorage.getItem(LS_CATALOG_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as ShopProduct[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return reconcileProductCategories(parsed);
        }
      }
    }
  } catch {}
  // Cache is stale or missing — fall back to bundled snapshot.
  // ProductProvider fires refreshProducts() immediately on mount.
  return reconcileProductCategories(ALL_PRODUCTS);
}

// ─── Provider Component ──────────────────────────────────────────────────────

export function ProductProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<ShopProduct[]>(getInitialProducts);
  const [collectionsMeta, setCollectionsMeta] = useState<LiveShopifyCollectionSummary[]>([]);
  const [collectionMembershipLoaded, setCollectionMembershipLoaded] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const ts = localStorage.getItem(LS_CATALOG_TS_KEY);
      return ts ? new Date(parseInt(ts, 10)) : null;
    } catch {
      return null;
    }
  });

  const isSyncingRef = useRef<boolean>(false);
  const revisionRef = useRef('');
  const lastLoad = useRef(0);
  const failures = useRef(0);

  // Map for fast existing product lookup
  const existingMapRef = useRef<Map<string, ShopProduct>>(new Map());
  useEffect(() => {
    const map = new Map<string, ShopProduct>();
    for (const p of products) {
      map.set(p.id, p);
      if (p.shopifyId) map.set(p.shopifyId, p);
      if (p.handle) map.set(p.handle, p);
    }
    existingMapRef.current = map;
  }, [products]);

  const sync = useCallback(async (force: boolean) => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    let loading = false;
    try {
      // Periodically reconcile the full list even if Shopify didn't bump a
      // timestamp (e.g. an old product is removed from an unlisted collection).
      if (!force && revisionRef.current && Date.now() - lastLoad.current < CACHE_MAX_AGE_MS) {
        const check = await onlineStoreFetch<Revision>(CHECK_CATALOG, {}, AbortSignal.timeout(5000));
        if (revisionKey(check) === revisionRef.current) {
          failures.current = 0;
          return;
        }
      }
      loading = true;
      setIsSyncing(true);
      const { nodes, revision } = await readCatalog();
      const next = nodes.map(node => transformShopifyNode(node, existingMapRef.current))
        .sort(compareProductsNewestFirst);
      setProducts(next);
      setCollectionsMeta(collectionSummaries(nodes));
      setCollectionMembershipLoaded(true);
      revisionRef.current = revision;
      lastLoad.current = Date.now();
      failures.current = 0;
      setLastSynced(new Date(lastLoad.current));
      try {
        localStorage.setItem(LS_CATALOG_KEY, JSON.stringify(next));
        localStorage.setItem(LS_CATALOG_TS_KEY, String(lastLoad.current));
        localStorage.setItem(LS_CATALOG_SCHEMA_KEY, CURRENT_CATALOG_SCHEMA);
      } catch {}
    } catch (err) {
      failures.current++;
      if (failures.current === 1) console.warn('[Shopify] Keeping last complete catalog and retrying', err);
    } finally {
      if (loading) setIsSyncing(false);
      isSyncingRef.current = false;
    }
  }, []);

  const refreshProducts = useCallback(() => sync(true), [sync]);

  /**
   * Fetch a single product by ID or handle for real-time single-item freshness.
   */
  const fetchSingleProduct = useCallback(async (idOrHandle: string): Promise<ShopProduct | null> => {
    if (!idOrHandle) return null;
    try {
      const isGid = idOrHandle.startsWith('gid://shopify/Product/');
      const query = isGid ? GET_SINGLE_PRODUCT_BY_ID_QUERY : GET_SINGLE_PRODUCT_BY_HANDLE_QUERY;
      const variables = isGid ? { id: idOrHandle } : { handle: idOrHandle };

      const version = revisionRef.current;
      const data: { product?: RawShopifyProductNode | null } = await onlineStoreFetch(query, variables);
      // A newer catalog may have moved or unpublished the product during this request.
      if (version !== revisionRef.current) return existingMapRef.current.get(idOrHandle) ?? null;
      if (data.product) {
        const updated = transformShopifyNode(data.product, existingMapRef.current);
        // Update product in-memory list
        setProducts((prev) => {
          const rest = prev.filter(p => p.id !== updated.id && p.handle !== updated.handle);
          return [updated, ...rest].sort(compareProductsNewestFirst);
        });
        return updated;
      }
    } catch (err) {
      console.warn(`[Shopify Auto-Sync] Failed single product fetch for ${idOrHandle}:`, err);
    }
    return null;
  }, []);

  /**
   * Fast synchronous lookup from memory
   */
  const getProduct = useCallback((idOrHandle: string): ShopProduct | undefined => {
    if (!idOrHandle) return undefined;
    return (
      products.find(
        (p) =>
          p.id === idOrHandle ||
          p.shopifyId === idOrHandle ||
          p.handle === idOrHandle ||
          (p.handle && p.handle.toLowerCase() === idOrHandle.toLowerCase())
      ) || undefined
    );
  }, [products]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      clearTimeout(timer);
      if (document.hidden || !navigator.onLine) return;
      const started = Date.now();
      await sync(false);
      if (stopped) return;
      clearTimeout(timer);
      const interval = CHECK_INTERVAL_MS * 2 ** Math.min(failures.current, 5);
      timer = setTimeout(check, Math.max(100, interval - (Date.now() - started)));
    };
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
    };
  }, [sync]);

  return (
    <ProductContext.Provider
      value={{
        products,
        totalCount: products.length,
        collectionsMeta,
        collectionMembershipLoaded,
        isSyncing,
        lastSynced,
        refreshProducts,
        fetchSingleProduct,
        getProduct,
      }}
    >
      {children}
    </ProductContext.Provider>
  );
}

export function useProducts(): ProductContextValue {
  const ctx = useContext(ProductContext);
  if (!ctx) throw new Error('useProducts must be used inside <ProductProvider>');
  return ctx;
}

