/**
 * ProductContext — Real-Time Shopify Auto-Sync Provider
 * Automatically syncs live products, prices, images, stock status, and titles from Shopify Storefront API.
 * 
 * Features:
 * - Instant Initial Render: Uses local JSON/localStorage cache so page loads in 0ms.
 * - Background Auto-Sync: Fetches live products from Shopify Storefront API on mount.
 * - Tab-Focus Auto-Sync: Automatically re-checks Shopify whenever the user switches back to this tab.
 * - Periodic Auto-Sync: Polls Shopify every 5 minutes while the page is active.
 * - Real-Time Single Product Query: Queries individual products for instant real-time price & stock updates.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { ALL_PRODUCTS, ProductVariantOption, ShopProduct } from '../data/allProductsData';
import {
  fetchShopifyCollectionMemberIds,
  fetchShopifyCollectionMembershipMap,
  fetchStorefrontCollectionByHandle,
  LiveShopifyCollectionSummary,
  shopifyFetch,
} from '../services/shopify';
import {
  BOUQUET_PRODUCT_ID_OVERRIDES,
  compareProductsNewestFirst,
  extractNumericShopifyId,
  getShopifyHandleForCategory,
  isProductExcludedFromCollection,
  mapToMainCategory,
  normalizeCategory,
  productBelongsToCollection,
} from '../data/categories';

// ─── LocalStorage Cache Keys ─────────────────────────────────────────────────

const LS_CATALOG_KEY = 'knotsnco_live_catalog';
const LS_CATALOG_TS_KEY = 'knotsnco_catalog_timestamp';
const LS_CATALOG_SCHEMA_KEY = 'knotsnco_catalog_schema';
const CURRENT_CATALOG_SCHEMA = '2026-12-11-shopify-collections-v3';

/**
 * Maximum age (ms) for the localStorage catalog cache.
 * After this, the stale cache is ignored on page load and a fresh Shopify
 * fetch begins immediately (the page still renders instantly using allProductsData
 * as a placeholder).  5 minutes balances freshness with API request volume.
 */
const CACHE_MAX_AGE_MS = 5 * 60 * 1000; // 5 minutes
const COLLECTION_CACHE_TTL_MS = 60 * 1000; // 1 minute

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
  fetchCollectionProducts: (
    categoryOrHandle: string,
    options?: { forceRefresh?: boolean }
  ) => Promise<ShopProduct[]>;
  getProduct: (idOrHandle: string) => ShopProduct | undefined;
}

const ProductContext = createContext<ProductContextValue | null>(null);

// ─── GraphQL Query for Catalog Batch ─────────────────────────────────────────

const GET_PRODUCTS_BATCH_QUERY = `
  query GetLiveProducts($cursor: String) {
    products(first: 100, after: $cursor, sortKey: CREATED_AT, reverse: true) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          title
          handle
          createdAt
          publishedAt
          updatedAt
          productType
          description
          tags
          collections(first: 20) {
            edges {
              node {
                id
                handle
                title
              }
            }
          }
          images(first: 10) {
            edges {
              node {
                url
                altText
              }
            }
          }
          variants(first: 20) {
            edges {
              node {
                id
                title
                price {
                  amount
                  currencyCode
                }
                compareAtPrice {
                  amount
                  currencyCode
                }
                availableForSale
                image {
                  url
                  altText
                }
                selectedOptions {
                  name
                  value
                }
              }
            }
          }
        }
      }
    }
  }
`;

const GET_SINGLE_PRODUCT_BY_ID_QUERY = `
  query GetSingleProductById($id: ID!) {
    product(id: $id) {
      id
      title
      handle
      createdAt
      publishedAt
      updatedAt
      productType
      description
      tags
      collections(first: 20) {
        edges {
          node {
            id
            handle
            title
          }
        }
      }
      images(first: 10) {
        edges {
          node {
            url
            altText
          }
        }
      }
      variants(first: 20) {
        edges {
          node {
            id
            title
            price { amount currencyCode }
            compareAtPrice { amount currencyCode }
            availableForSale
            image { url altText }
            selectedOptions { name value }
          }
        }
      }
    }
  }
`;

const GET_SINGLE_PRODUCT_BY_HANDLE_QUERY = `
  query GetSingleProductByHandle($handle: String!) {
    product(handle: $handle) {
      id
      title
      handle
      createdAt
      publishedAt
      updatedAt
      productType
      description
      tags
      collections(first: 20) {
        edges {
          node {
            id
            handle
            title
          }
        }
      }
      images(first: 10) {
        edges {
          node {
            url
            altText
          }
        }
      }
      variants(first: 20) {
        edges {
          node {
            id
            title
            price { amount currencyCode }
            compareAtPrice { amount currencyCode }
            availableForSale
            image { url altText }
            selectedOptions { name value }
          }
        }
      }
    }
  }
`;

interface RawShopifyProductNode {
  id: string;
  title: string;
  handle: string;
  createdAt?: string;
  publishedAt?: string;
  updatedAt?: string;
  productType: string;
  description: string;
  tags: string[];
  collections?: {
    edges: Array<{
      node: {
        id: string;
        handle: string;
        title: string;
      };
    }>;
  };
  images: { edges: Array<{ node: { url: string; altText?: string | null } }> };
  variants: {
    edges: Array<{
      node: {
        id: string;
        title: string;
        price: { amount: string; currencyCode: string };
        compareAtPrice?: { amount: string; currencyCode: string } | null;
        availableForSale: boolean;
        image?: { url: string; altText?: string | null } | null;
        selectedOptions?: Array<{ name: string; value: string }>;
      };
    }>;
  };
}

// ─── Helpers: Transform Shopify Node to ShopProduct ──────────────────────────

function mergeCollectionHandles(
  nodeHandles: string[],
  apiHandles: string[] | undefined,
  existingHandles: string[] | undefined,
  productId: string
): string[] {
  const numId = extractNumericShopifyId(productId);
  const isProtectedBouquet = Boolean(numId && BOUQUET_PRODUCT_ID_OVERRIDES.has(numId));
  const combined: string[] = [];

  const addHandle = (raw: string) => {
    const clean = String(raw || '').trim().toLowerCase();
    if (!clean) return;
    if (isProtectedBouquet && normalizeCategory(clean) === 'plushies') return;
    if (!combined.includes(clean)) combined.push(clean);
  };

  for (const h of nodeHandles) addHandle(h);
  for (const h of apiHandles || []) addHandle(h);
  if (combined.length === 0) {
    for (const h of existingHandles || []) addHandle(h);
  }
  if (isProtectedBouquet && !combined.includes('bouquets')) {
    combined.unshift('bouquets');
  }
  return combined;
}

function transformShopifyNode(
  node: RawShopifyProductNode,
  existingMap: Map<string, ShopProduct>,
  collectionHandlesByProductId?: Record<string, string[]>
): ShopProduct {
  const existing = existingMap.get(node.id) || existingMap.get(node.handle);
  const variantEdges = node.variants?.edges || [];
  const mappedVariants: ProductVariantOption[] = variantEdges
    .map((edge) => {
      const v = edge.node;
      const vPrice = Math.round(parseFloat(v.price?.amount || '0')) || 0;
      const vCompare = v.compareAtPrice
        ? Math.round(parseFloat(v.compareAtPrice.amount))
        : undefined;
      return {
        id: v.id,
        title: v.title,
        price: vPrice,
        originalPrice: vCompare && vCompare > vPrice ? vCompare : vPrice,
        availableForSale: v.availableForSale !== false,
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
  const price =
    Number.isFinite(parsedPrice) && parsedPrice > 0
      ? parsedPrice
      : existing?.price && existing.price > 0
      ? existing.price
      : 499;
  const compareAt = firstVariant?.compareAtPrice ? parseFloat(firstVariant.compareAtPrice.amount) : null;
  const originalPrice = compareAt && compareAt > price ? compareAt : existing?.originalPrice || null;

  let discount: string | null = null;
  if (originalPrice && originalPrice > price) {
    const pct = Math.round(((originalPrice - price) / originalPrice) * 100);
    discount = `${pct}% OFF`;
  }

  const storefrontCollectionEdges = node.collections?.edges || [];
  const storefrontHandles = storefrontCollectionEdges.map((e) => e.node.handle).filter(Boolean);
  const storefrontCollectionIds = storefrontCollectionEdges.map((e) => e.node.id).filter(Boolean);
  const numericId = extractNumericShopifyId(node.id);
  const apiHandles = numericId ? collectionHandlesByProductId?.[numericId] : undefined;
  const collectionHandles = mergeCollectionHandles(
    storefrontHandles,
    apiHandles,
    existing?.collectionHandles,
    node.id
  );
  const collectionIds =
    storefrontCollectionIds.length > 0 ? storefrontCollectionIds : existing?.collectionIds;

  const category = mapToMainCategory(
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
    subtitle: node.productType ? `Handmade Crochet ${node.productType}` : (existing?.subtitle || 'Handmade Crochet Creation'),
    category,
    rawCategory: node.productType || existing?.rawCategory || '',
    price,
    originalPrice,
    discount,
    badge: existing?.badge || null,
    image: mainImage,
    images: imageUrls.length > 0 ? imageUrls : existing?.images || [mainImage],
    colorSwatches: existing?.colorSwatches || ['#641623', '#FAF4ED'],
    inStock: firstVariant ? firstVariant.availableForSale !== false : true,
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
    const normalizedHandles = mergeCollectionHandles(
      [],
      undefined,
      item.collectionHandles,
      item.id
    );
    const resolvedCategory = mapToMainCategory(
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
  const productsRef = useRef<ShopProduct[]>(products);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  const productCollectionsMapRef = useRef<Record<string, string[]>>({});
  const collectionCacheRef = useRef<
    Map<string, { items: ShopProduct[]; expiresAt: number }>
  >(new Map());
  const inFlightCollectionsRef = useRef<Map<string, Promise<ShopProduct[]>>>(new Map());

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

  /**
   * Fetches all live products from Shopify Storefront API plus authoritative
   * Shopify collection membership and updates state immutably.
   */
  const refreshProducts = useCallback(async () => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    setIsSyncing(true);

    try {
      const fetchStorefrontProducts = async () => {
        let hasNext = true;
        let cursor: string | null = null;
        const nodeMap = new Map<string, RawShopifyProductNode>();

        while (hasNext && nodeMap.size < 500) {
          const data: {
            products?: {
              pageInfo: { hasNextPage: boolean; endCursor: string | null };
              edges: Array<{ node: RawShopifyProductNode }>;
            };
          } = await shopifyFetch(GET_PRODUCTS_BATCH_QUERY, { cursor });

          const edges = data.products?.edges || [];
          for (const e of edges) {
            if (e.node?.id && !nodeMap.has(e.node.id)) {
              nodeMap.set(e.node.id, e.node);
            }
          }

          hasNext = data.products?.pageInfo?.hasNextPage || false;
          cursor = data.products?.pageInfo?.endCursor || null;
          if (!cursor) break;
        }
        return Array.from(nodeMap.values());
      };

      const [storefrontRes, membershipRes] = await Promise.allSettled([
        fetchStorefrontProducts(),
        fetchShopifyCollectionMembershipMap(false),
      ]);

      const membership =
        membershipRes.status === 'fulfilled' ? membershipRes.value : null;

      if (membership) {
        productCollectionsMapRef.current = membership.productCollectionsById;
        setCollectionsMeta(membership.collections);
        setCollectionMembershipLoaded(true);
        collectionCacheRef.current.clear();
      }

      const allNodes = storefrontRes.status === 'fulfilled' ? storefrontRes.value : [];

      if (allNodes.length > 0) {
        const transformed = reconcileProductCategories(
          allNodes.map((node) =>
            transformShopifyNode(
              node,
              existingMapRef.current,
              productCollectionsMapRef.current
            )
          )
        );

        setProducts(transformed);
        const now = new Date();
        setLastSynced(now);

        try {
          localStorage.setItem(LS_CATALOG_KEY, JSON.stringify(transformed));
          localStorage.setItem(LS_CATALOG_TS_KEY, String(now.getTime()));
          localStorage.setItem(LS_CATALOG_SCHEMA_KEY, CURRENT_CATALOG_SCHEMA);
          // Remove any stale version-lock key left from previous deployments
          localStorage.removeItem('knotsnco_catalog_version');
        } catch {}

        console.log(`[Shopify Auto-Sync] Successfully synchronized ${transformed.length} live products.`);
      } else if (membership) {
        // Even if Storefront batch didn't run or returned empty, reconcile collection membership onto current list
        setProducts((prev) =>
          reconcileProductCategories(
            prev.map((p) => {
              const numId = extractNumericShopifyId(p.shopifyId || p.id);
              const apiHandles = numId ? membership.productCollectionsById[numId] : undefined;
              const merged = mergeCollectionHandles(
                [],
                apiHandles,
                p.collectionHandles,
                p.id
              );
              return { ...p, collectionHandles: merged };
            })
          )
        );
      }
    } catch (err) {
      console.warn('[Shopify Auto-Sync] Could not reach Shopify Storefront API, using cached catalog:', err);
    } finally {
      setIsSyncing(false);
      isSyncingRef.current = false;
    }
  }, []);

  /**
   * Resolves a specific Shopify collection by handle (`2026-10` Storefront `collection(handle: ...)`
   * with paginated products connection, reconciling live Shopify membership when Headless collection
   * publishing is inactive). Caches per handle briefly and deduplicates by Shopify ID.
   */
  const fetchCollectionProducts = useCallback(
    async (
      categoryOrHandle: string,
      options: { forceRefresh?: boolean } = {}
    ): Promise<ShopProduct[]> => {
      const handle = getShopifyHandleForCategory(categoryOrHandle);
      if (!handle) return productsRef.current;

      const now = Date.now();
      const cached = collectionCacheRef.current.get(handle);
      if (!options.forceRefresh && cached && cached.expiresAt > now) {
        return cached.items;
      }

      const existingFlight = inFlightCollectionsRef.current.get(handle);
      if (!options.forceRefresh && existingFlight) {
        return existingFlight;
      }

      const task = (async () => {
        let resolvedItems: ShopProduct[] = [];

        // 1. Primary path: Shopify Storefront API 2026-10 `collection(handle: ...)` query
        try {
          const sfCol = await fetchStorefrontCollectionByHandle(handle);
          if (sfCol && sfCol.nodes.length > 0) {
            const byId = new Map<string, ShopProduct>();
            for (const node of sfCol.nodes) {
              if (isProductExcludedFromCollection({ id: node.id }, handle)) continue;
              const nodeHandles = [
                ...(node.collections?.edges || []).map((e) => e.node.handle),
                handle,
              ];
              const transformed = transformShopifyNode(
                node,
                existingMapRef.current,
                {
                  ...productCollectionsMapRef.current,
                  [extractNumericShopifyId(node.id)]: nodeHandles,
                }
              );
              if (!byId.has(transformed.id)) {
                byId.set(transformed.id, transformed);
              }
            }
            resolvedItems = reconcileProductCategories(Array.from(byId.values()));
          }
        } catch (err) {
          console.warn(`[Shopify Collection Query] Storefront lookup skipped for "${handle}":`, err);
        }

        // 2. Fallback/reconciliation via Shopify Online Store collection endpoint `/api/shopify/collections/:handle`
        if (resolvedItems.length === 0) {
          const memberNumIds = await fetchShopifyCollectionMemberIds(
            handle,
            Boolean(options.forceRefresh)
          );
          if (memberNumIds && memberNumIds.size > 0) {
            const byId = new Map<string, ShopProduct>();
            for (const item of productsRef.current) {
              const numId = extractNumericShopifyId(item.shopifyId || item.id);
              if (!numId || !memberNumIds.has(numId)) continue;
              if (isProductExcludedFromCollection(item, handle)) continue;
              const nextHandles = mergeCollectionHandles(
                [handle],
                item.collectionHandles,
                undefined,
                item.id
              );
              const updatedItem: ShopProduct = {
                ...item,
                collectionHandles: nextHandles,
                category: mapToMainCategory(
                  item.rawCategory || '',
                  item.name,
                  item.tags || [],
                  nextHandles,
                  item.id
                ),
              };
              if (!byId.has(updatedItem.id)) {
                byId.set(updatedItem.id, updatedItem);
              }
            }
            resolvedItems = Array.from(byId.values());
          }
        }

        // 3. Final fallback from reconciled in-memory catalog (never cross-polluting categories)
        if (resolvedItems.length === 0) {
          resolvedItems = productsRef.current.filter((p) =>
            productBelongsToCollection(p, categoryOrHandle)
          );
        }

        resolvedItems = reconcileProductCategories(resolvedItems);

        collectionCacheRef.current.set(handle, {
          items: resolvedItems,
          expiresAt: Date.now() + COLLECTION_CACHE_TTL_MS,
        });

        // Immutably enrich global products state & collectionsMeta with freshly resolved collection membership
        if (resolvedItems.length > 0) {
          const resolvedIds = resolvedItems
            .map((p) => extractNumericShopifyId(p.shopifyId || p.id))
            .filter(Boolean);
          setCollectionsMeta((prev) => {
            const idx = prev.findIndex((c) => c.handle === handle);
            if (idx === -1) {
              return [
                ...prev,
                {
                  id: handle,
                  numericId: handle,
                  handle,
                  title: categoryOrHandle,
                  productsCount: resolvedIds.length,
                  productIds: resolvedIds,
                },
              ];
            }
            const existing = prev[idx];
            if (existing.productIds.join(',') === resolvedIds.join(',')) {
              return prev;
            }
            const next = [...prev];
            next[idx] = {
              ...existing,
              productsCount: resolvedIds.length,
              productIds: resolvedIds,
            };
            return next;
          });

          const resolvedById = new Map(resolvedItems.map((p) => [p.id, p]));
          setProducts((prev) => {
            let changed = false;
            const next = prev.map((existing) => {
              const updated = resolvedById.get(existing.id);
              if (!updated) return existing;
              const prevHandles = (existing.collectionHandles || []).join(',');
              const nextHandles = (updated.collectionHandles || []).join(',');
              if (prevHandles === nextHandles && existing.category === updated.category) {
                return existing;
              }
              changed = true;
              return updated;
            });
            return changed ? next : prev;
          });
        }

        return resolvedItems;
      })().finally(() => {
        inFlightCollectionsRef.current.delete(handle);
      });

      inFlightCollectionsRef.current.set(handle, task);
      return task;
    },
    []
  );

  /**
   * Fetch a single product by ID or handle for real-time single-item freshness.
   */
  const fetchSingleProduct = useCallback(async (idOrHandle: string): Promise<ShopProduct | null> => {
    if (!idOrHandle) return null;
    try {
      const isGid = idOrHandle.startsWith('gid://shopify/Product/');
      const query = isGid ? GET_SINGLE_PRODUCT_BY_ID_QUERY : GET_SINGLE_PRODUCT_BY_HANDLE_QUERY;
      const variables = isGid ? { id: idOrHandle } : { handle: idOrHandle };

      const data: { product?: RawShopifyProductNode | null } = await shopifyFetch(query, variables);
      if (data.product) {
        const updated = transformShopifyNode(
          data.product,
          existingMapRef.current,
          productCollectionsMapRef.current
        );
        // Update product in-memory list
        setProducts((prev) => {
          const idx = prev.findIndex((p) => p.id === updated.id || p.handle === updated.handle);
          if (idx !== -1) {
            const next = [...prev];
            next[idx] = updated;
            return next;
          }
          return [updated, ...prev];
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

  // Initial auto-sync on mount
  useEffect(() => {
    refreshProducts();
  }, [refreshProducts]);

  // Tab focus / visibility change auto-sync (fires when merchant returns from Shopify Admin)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        // Automatically check for fresh updates from Shopify
        refreshProducts();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, [refreshProducts]);

  // Periodic auto-sync: every 5 minutes (aligns with CACHE_MAX_AGE_MS)
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshProducts();
      }
    }, CACHE_MAX_AGE_MS);

    return () => clearInterval(interval);
  }, [refreshProducts]);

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
        fetchCollectionProducts,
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

