import { ALL_PRODUCTS } from '../../src/data/allProductsData';
import {
  extractNumericShopifyId,
  formatCategoryDisplayName,
  getShopifyHandleForCategory,
  isProductExcludedFromCollection,
  normalizeCategory,
  SHOPIFY_COLLECTION_REGISTRY,
} from '../../src/data/categories';

export interface LiveShopifyCollectionSummary {
  id: string;
  numericId: string;
  handle: string;
  title: string;
  productsCount: number;
  updatedAt?: string;
  productIds: string[];
}

export interface ShopifyCollectionMembershipSnapshot {
  collections: LiveShopifyCollectionSummary[];
  collectionsByHandle: Record<string, LiveShopifyCollectionSummary>;
  productCollectionsById: Record<string, string[]>;
  fetchedAt: string;
  source?: 'live-shopify' | 'partial-fallback' | 'snapshot-fallback';
}

const COLLECTION_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SAFE_HANDLE_RE = /^[a-z0-9-]+$/i;

let cachedSnapshot: { data: ShopifyCollectionMembershipSnapshot; expiresAt: number } | null = null;
let inFlightAllPromise: Promise<ShopifyCollectionMembershipSnapshot> | null = null;
const cachedByHandle = new Map<string, { data: LiveShopifyCollectionSummary; expiresAt: number }>();
const inFlightByHandle = new Map<string, Promise<LiveShopifyCollectionSummary | null>>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function buildSnapshotFallbackFromCatalog(): ShopifyCollectionMembershipSnapshot {
  const byHandle = new Map<string, { id: string; handle: string; title: string; ids: Set<string> }>();
  for (const reg of SHOPIFY_COLLECTION_REGISTRY) {
    byHandle.set(reg.shopifyHandle, {
      id: reg.shopifyId,
      handle: reg.shopifyHandle,
      title: reg.shopifyTitle,
      ids: new Set<string>(),
    });
  }

  for (const prod of ALL_PRODUCTS) {
    const numId = extractNumericShopifyId(prod.shopifyId || prod.id);
    if (!numId) continue;
    const rawHandles = prod.collectionHandles || [];
    for (const h of rawHandles) {
      const clean = h.trim().toLowerCase();
      if (!clean || isProductExcludedFromCollection(prod, clean)) continue;
      if (!byHandle.has(clean)) {
        byHandle.set(clean, {
          id: `gid://shopify/Collection/${clean}`,
          handle: clean,
          title: formatCategoryDisplayName(clean),
          ids: new Set<string>(),
        });
      }
      byHandle.get(clean)!.ids.add(numId);
    }
  }

  const summaries: LiveShopifyCollectionSummary[] = [];
  const collectionsByHandle: Record<string, LiveShopifyCollectionSummary> = {};
  const productCollectionsById: Record<string, string[]> = {};

  for (const entry of byHandle.values()) {
    const productIds = Array.from(entry.ids);
    const summary: LiveShopifyCollectionSummary = {
      id: entry.id,
      numericId: extractNumericShopifyId(entry.id) || entry.handle,
      handle: entry.handle,
      title: entry.title,
      productsCount: productIds.length,
      productIds,
    };
    summaries.push(summary);
    collectionsByHandle[entry.handle] = summary;
    for (const pid of productIds) {
      if (!productCollectionsById[pid]) productCollectionsById[pid] = [];
      if (!productCollectionsById[pid].includes(entry.handle)) {
        productCollectionsById[pid].push(entry.handle);
      }
    }
  }

  return {
    collections: summaries,
    collectionsByHandle,
    productCollectionsById,
    fetchedAt: new Date().toISOString(),
    source: 'snapshot-fallback',
  };
}

function getStoreDomain(): string {
  return (
    process.env.SHOPIFY_STORE_DOMAIN ||
    process.env.VITE_SHOPIFY_STORE_DOMAIN ||
    '04wv6h-ut.myshopify.com'
  )
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}

export function clearShopifyCollectionsCache(): void {
  cachedSnapshot = null;
  inFlightAllPromise = null;
  cachedByHandle.clear();
  inFlightByHandle.clear();
}

interface RawCollectionMeta {
  id: number | string;
  handle: string;
  title: string;
  updated_at?: string;
  products_count?: number;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 9000,
  maxRetries = 2
): Promise<T> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      const rawText = await res.text();
      if (res.status === 429 || rawText.includes('local_rate_limited')) {
        lastError = new Error(`Shopify rate limited request for ${url}`);
        if (attempt < maxRetries) {
          await sleep(1100 * (attempt + 1));
          continue;
        }
        throw lastError;
      }
      if (!res.ok) {
        throw new Error(`Shopify collection fetch HTTP ${res.status} for ${url}`);
      }
      return JSON.parse(rawText) as T;
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxRetries && (err?.message?.includes('rate') || err?.name === 'AbortError')) {
        await sleep(350 * (attempt + 1));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error(`Failed fetching ${url}`);
}

async function fetchCollectionProductIds(
  storeDomain: string,
  handle: string
): Promise<{
  productIds: string[];
  products: Array<Record<string, unknown>>;
}> {
  if (!SAFE_HANDLE_RE.test(handle)) {
    throw new Error(`Invalid Shopify collection handle: ${handle}`);
  }

  const seenIds = new Set<string>();
  const productIds: string[] = [];
  const products: Array<Record<string, unknown>> = [];
  let page = 1;

  while (page <= 10) {
    const url = `https://${storeDomain}/collections/${encodeURIComponent(handle)}/products.json?limit=250&page=${page}&sort_by=created-descending`;
    const payload = await fetchJsonWithTimeout<{ products?: Array<Record<string, unknown>> }>(url);
    const batch = Array.isArray(payload.products) ? payload.products : [];
    for (const item of batch) {
      const numericId = item.id !== undefined && item.id !== null ? String(item.id) : '';
      if (!numericId || seenIds.has(numericId)) continue;
      seenIds.add(numericId);
      productIds.push(numericId);
      products.push(item);
    }
    if (batch.length < 250) break;
    page++;
  }

  return { productIds, products };
}

async function fetchAllCollectionsFromShopify(): Promise<{
  snapshot: ShopifyCollectionMembershipSnapshot;
  partial: boolean;
}> {
  const storeDomain = getStoreDomain();
  const rawCollections: RawCollectionMeta[] = [];
  const seenHandles = new Set<string>();
  let page = 1;

  while (page <= 5) {
    const payload = await fetchJsonWithTimeout<{ collections?: RawCollectionMeta[] }>(
      `https://${storeDomain}/collections.json?limit=250&page=${page}`
    );
    const batch = Array.isArray(payload.collections) ? payload.collections : [];
    for (const c of batch) {
      if (!c.handle || !SAFE_HANDLE_RE.test(c.handle) || seenHandles.has(c.handle)) continue;
      seenHandles.add(c.handle);
      rawCollections.push(c);
    }
    if (batch.length < 250) break;
    page++;
  }

  const summaries: LiveShopifyCollectionSummary[] = [];
  let hadPartialError = false;
  // Fetch sequentially with gentle spacing so Shopify complexity quota stays green
  for (let i = 0; i < rawCollections.length; i++) {
    const col = rawCollections[i];
    try {
      const { productIds } = await fetchCollectionProductIds(storeDomain, col.handle);
      const numericId = String(col.id);
      summaries.push({
        id: `gid://shopify/Collection/${numericId}`,
        numericId,
        handle: col.handle,
        title: col.title,
        productsCount: productIds.length,
        updatedAt: col.updated_at,
        productIds,
      });
    } catch (err: any) {
      hadPartialError = true;
      console.warn(`[ShopifyCollections] Skipping ${col.handle} due to temporary error: ${err?.message || err}`);
      const prevSummary = cachedSnapshot?.data?.collectionsByHandle?.[col.handle];
      if (prevSummary) {
        summaries.push(prevSummary);
      }
    }
    if (i + 1 < rawCollections.length) {
      await sleep(650);
    }
  }

  const collectionsByHandle: Record<string, LiveShopifyCollectionSummary> = {};
  const productCollectionsById: Record<string, string[]> = {};

  for (const summary of summaries) {
    collectionsByHandle[summary.handle] = summary;
    cachedByHandle.set(summary.handle, {
      data: summary,
      expiresAt: Date.now() + COLLECTION_CACHE_TTL_MS,
    });
    for (const pid of summary.productIds) {
      if (!productCollectionsById[pid]) {
        productCollectionsById[pid] = [];
      }
      if (!productCollectionsById[pid].includes(summary.handle)) {
        productCollectionsById[pid].push(summary.handle);
      }
    }
  }

  // Only fill skipped handles if a live fetch hit transient rate limits
  if (hadPartialError) {
    const fallback = cachedSnapshot?.data || buildSnapshotFallbackFromCatalog();
    for (const fbCol of fallback.collections) {
      if (collectionsByHandle[fbCol.handle]) continue;
      summaries.push(fbCol);
      collectionsByHandle[fbCol.handle] = fbCol;
      for (const pid of fbCol.productIds) {
        if (!productCollectionsById[pid]) productCollectionsById[pid] = [];
        if (!productCollectionsById[pid].includes(fbCol.handle)) {
          productCollectionsById[pid].push(fbCol.handle);
        }
      }
    }
  }

  return {
    snapshot: {
      collections: summaries,
      collectionsByHandle,
      productCollectionsById,
      fetchedAt: new Date().toISOString(),
      source: hadPartialError ? 'partial-fallback' : 'live-shopify',
    },
    partial: hadPartialError,
  };
}

export async function getLiveShopifyCollectionMembership(
  options: { forceRefresh?: boolean } = {}
): Promise<ShopifyCollectionMembershipSnapshot> {
  const now = Date.now();
  if (!options.forceRefresh && cachedSnapshot && cachedSnapshot.expiresAt > now) {
    return cachedSnapshot.data;
  }

  if (!inFlightAllPromise) {
    inFlightAllPromise = fetchAllCollectionsFromShopify()
      .then(({ snapshot, partial }) => {
        if (snapshot.collections.length > 0) {
          cachedSnapshot = {
            data: snapshot,
            expiresAt: Date.now() + (partial ? 30_000 : COLLECTION_CACHE_TTL_MS),
          };
        }
        return snapshot;
      })
      .finally(() => {
        inFlightAllPromise = null;
      });
  }

  try {
    return await inFlightAllPromise;
  } catch (err) {
    if (cachedSnapshot?.data) {
      return cachedSnapshot.data;
    }
    return buildSnapshotFallbackFromCatalog();
  }
}

export async function getLiveShopifyCollectionByHandle(
  handle: string,
  options: { forceRefresh?: boolean } = {}
): Promise<LiveShopifyCollectionSummary | null> {
  const cleanHandle = String(handle || '').trim().toLowerCase();
  if (!SAFE_HANDLE_RE.test(cleanHandle)) {
    return null;
  }

  const now = Date.now();
  if (!options.forceRefresh) {
    if (cachedSnapshot && cachedSnapshot.expiresAt > now) {
      const existing = cachedSnapshot.data.collectionsByHandle[cleanHandle];
      if (existing) return existing;
    }
    const perHandle = cachedByHandle.get(cleanHandle);
    if (perHandle && perHandle.expiresAt > now) {
      return perHandle.data;
    }
  }

  const flightKey = `${cleanHandle}`;
  if (!options.forceRefresh && inFlightByHandle.has(flightKey)) {
    return inFlightByHandle.get(flightKey)!;
  }

  const task = (async (): Promise<LiveShopifyCollectionSummary | null> => {
    const storeDomain = getStoreDomain();
    try {
      const { productIds } = await fetchCollectionProductIds(storeDomain, cleanHandle);
      const summary: LiveShopifyCollectionSummary = {
        id: getShopifyHandleForCategory(cleanHandle) === cleanHandle
          ? (SHOPIFY_COLLECTION_REGISTRY.find((r) => r.shopifyHandle === cleanHandle)?.shopifyId || cleanHandle)
          : cleanHandle,
        numericId: cleanHandle,
        handle: cleanHandle,
        title: formatCategoryDisplayName(cleanHandle),
        productsCount: productIds.length,
        productIds,
      };
      cachedByHandle.set(cleanHandle, {
        data: summary,
        expiresAt: Date.now() + COLLECTION_CACHE_TTL_MS,
      });
      return summary;
    } catch (err: any) {
      const cached = cachedByHandle.get(cleanHandle) || (
        cachedSnapshot?.data?.collectionsByHandle?.[cleanHandle]
          ? { data: cachedSnapshot.data.collectionsByHandle[cleanHandle], expiresAt: 0 }
          : undefined
      );
      if (cached) return cached.data;

      const knownKey = normalizeCategory(cleanHandle);
      const fb = buildSnapshotFallbackFromCatalog();
      const fbEntry =
        fb.collectionsByHandle[cleanHandle] ||
        fb.collections.find((c) => normalizeCategory(c.handle) === knownKey) ||
        null;
      if (fbEntry) {
        return fbEntry;
      }
      console.warn(`[ShopifyCollections] Collection "${cleanHandle}" lookup fallback failed:`, err?.message || err);
      return null;
    }
  })().finally(() => {
    inFlightByHandle.delete(flightKey);
  });

  inFlightByHandle.set(flightKey, task);
  return task;
}
