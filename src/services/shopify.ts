/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Product, CartItem, PRODUCTS } from '../data/products';
import {
  extractNumericShopifyId,
  getShopifyHandleForCategory,
  isProductExcludedFromCollection,
  mapToMainCategory,
} from '../data/categories';

const runtimeEnv =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env ??
  (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env ??
  {};

const SHOPIFY_STORE_DOMAIN = runtimeEnv.VITE_SHOPIFY_STORE_DOMAIN || '04wv6h-ut.myshopify.com';
const SHOPIFY_STOREFRONT_TOKEN = runtimeEnv.VITE_SHOPIFY_STOREFRONT_TOKEN || '0c626353bdea1d2a4c8f32890eb14565';
const SHOPIFY_API_VERSION = runtimeEnv.VITE_SHOPIFY_API_VERSION || '2026-10';

const GRAPHQL_ENDPOINT = `https://${SHOPIFY_STORE_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;

interface GraphQLResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

export function getImageForProduct(productType: string = '', title: string = ''): string {
  const t = title.toLowerCase();
  const pt = productType.toLowerCase();

  if (pt.includes('bag charm') || pt.includes('charm')) return '/products/accessories.jpg';
  if (pt.includes('keychain')) {
    if (t.includes('turtle') || t.includes('bunny') || t.includes('octopus') || t.includes('goose')) return '/products/bunny.jpg';
    if (t.includes('rose') || t.includes('sunflower') || t.includes('tulip') || t.includes('flower') || t.includes('bouquet')) return '/products/tulips.jpg';
    return '/products/accessories.jpg';
  }
  if (pt.includes('flower pot') || pt.includes('pot')) {
    if (t.includes('tulip') || t.includes('lily')) return '/products/tulips.jpg';
    return '/products/utility.jpg';
  }
  if (pt.includes('standee')) return '/products/utility.jpg';
  if (pt.includes('fridge magnet') || pt.includes('magnet')) return '/products/accessories.jpg';
  if (pt.includes('vase')) return '/products/bouquet.jpg';
  if (pt.includes('flower')) {
    if (t.includes('tulip')) return '/products/tulips.jpg';
    if (t.includes('sunflower') || t.includes('daisy')) return '/products/byob.jpg';
    return '/products/bouquet.jpg';
  }
  if (pt.includes('filler')) return '/products/byob.jpg';
  if (pt.includes('character')) return '/products/bunny.jpg';
  if (pt.includes('hair')) return '/products/accessories.jpg';
  if (pt.includes('bandana')) return '/products/cardigan.jpg';
  if (pt.includes('earring')) return '/products/accessories.jpg';
  if (pt.includes('bag')) return '/products/tote.jpg';

  return '/products/bouquet.jpg';
}

function getCategoryGroup(productType: string = ''): string {
  const pt = productType.trim();
  if (['Flowers', 'Fillers'].includes(pt)) return 'Bouquets & Florals';
  if (['Flower Pots', 'Vases', 'Standees', 'Fridge Magnets'].includes(pt)) return 'Home & Desk Decor';
  if (['Keychains', 'Bag Charms'].includes(pt)) return 'Keychains & Charms';
  if (['Bags', 'Hair Accessories', 'Earrings', 'Bandanas'].includes(pt)) return 'Wearables & Bags';
  if (['Characters'].includes(pt)) return 'Amigurumi Plushies';
  return 'Handcrafted Curations';
}

// The configured token selects the Headless publication. Public Storefront
// requests see Online Store listings and their collections, including products
// the merchant hasn't separately published to Headless.
export function onlineStoreFetch<T>(query: string, variables: Record<string, unknown> = {}, signal?: AbortSignal) {
  return storefrontRequest<T>(query, variables, undefined, signal);
}

export function shopifyFetch<T>(query: string, variables: Record<string, unknown> = {}) {
  return storefrontRequest<T>(query, variables, SHOPIFY_STOREFRONT_TOKEN);
}

async function storefrontRequest<T>(
  query: string, variables: Record<string, unknown>, token?: string, signal?: AbortSignal
): Promise<T> {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Shopify-Storefront-Access-Token': token } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`Shopify API HTTP Error: ${response.status} ${response.statusText}`);
  }

  const json: GraphQLResponse<T> = await response.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`Shopify GraphQL Error: ${json.errors.map((e) => e.message).join(', ')}`);
  }

  if (!json.data) {
    throw new Error('No data received from Shopify');
  }

  return json.data;
}

interface ShopifyProductNode {
  id: string;
  title: string;
  handle: string;
  createdAt?: string;
  publishedAt?: string;
  description: string;
  productType: string;
  tags: string[];
  collections?: {
    edges: Array<{ node: { id: string; handle: string; title: string } }>;
  };
  images: { edges: Array<{ node: { url: string; altText: string } }> };
  variants: {
    edges: Array<{
      node: {
        id: string;
        title: string;
        availableForSale: boolean;
        price: { amount: string; currencyCode: string };
        compareAtPrice: { amount: string; currencyCode: string } | null;
      };
    }>;
  };
}

export interface LiveShopifyCollectionSummary {
  id: string;
  numericId: string;
  handle: string;
  title: string;
  productsCount: number;
  updatedAt?: string;
  productIds: string[];
}

export interface ShopifyCollectionMembershipResponse {
  collections: LiveShopifyCollectionSummary[];
  collectionsByHandle: Record<string, LiveShopifyCollectionSummary>;
  productCollectionsById: Record<string, string[]>;
  fetchedAt: string;
}

export interface StorefrontCollectionNode {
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
    edges: Array<{ node: { id: string; handle: string; title: string } }>;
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

export interface StorefrontCollectionInfo {
  id: string;
  handle: string;
  title: string;
  description: string;
  image?: { url: string; altText?: string | null } | null;
}

const COLLECTION_INFO = 'id handle title description image { url altText }';

// One metadata-only request for the configured category tiles. The product
// requests remain scoped to the route being visited.
export async function fetchCollectionImages(handles: string[]) {
  const args = handles.map((_, i) => `$h${i}: String!`).join(', ');
  const fields = handles.map((_, i) => `c${i}: collection(handle: $h${i}) { ${COLLECTION_INFO} }`).join(' ');
  const data = await onlineStoreFetch<Record<string, StorefrontCollectionInfo | null>>(
    `query YarnCategoryImages(${args}) @inContext(country: IN) { ${fields} }`,
    Object.fromEntries(handles.map((handle, i) => [`h${i}`, handle]))
  );
  const images: Record<string, string> = {};
  for (const item of Object.values(data)) {
    if (item?.image?.url && handles.includes(item.handle)) images[item.handle] = item.image.url;
  }
  return images;
}

const GET_COLLECTION_BY_HANDLE_QUERY = `
  query GetCollectionByHandle($handle: String!, $cursor: String) @inContext(country: IN) {
    collection(handle: $handle) {
      ${COLLECTION_INFO}
      products(first: 100, after: $cursor, sortKey: CREATED, reverse: true) {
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
            variants(first: 100) {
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
      }
    }
  }
`;

export async function fetchStorefrontCollectionByHandle(
  categoryOrHandle: string
): Promise<{
  collectionId: string;
  handle: string;
  title: string;
  description: string;
  image: StorefrontCollectionInfo['image'];
  nodes: StorefrontCollectionNode[];
} | null> {
  const handle = getShopifyHandleForCategory(categoryOrHandle);
  if (!handle) return null;

  let hasNextPage = true;
  let cursor: string | null = null;
  let collectionMeta: StorefrontCollectionInfo | null = null;
  const nodeMap = new Map<string, StorefrontCollectionNode>();

  const cursors = new Set<string>();
  while (hasNextPage) {
    const data: {
      collection?: StorefrontCollectionInfo & {
        products: {
          pageInfo: { hasNextPage: boolean; endCursor: string | null };
          edges: Array<{ node: StorefrontCollectionNode }>;
        };
      } | null;
    } = await onlineStoreFetch(GET_COLLECTION_BY_HANDLE_QUERY, { handle, cursor });

    if (!data.collection) {
      return null;
    }

    if (data.collection.handle !== handle || (collectionMeta && collectionMeta.id !== data.collection.id)) {
      throw new Error('Unexpected collection returned by Shopify');
    }
    collectionMeta ??= data.collection;

    const edges = data.collection.products?.edges || [];
    for (const edge of edges) {
      if (edge.node?.id && !nodeMap.has(edge.node.id)) {
        nodeMap.set(edge.node.id, edge.node);
      }
    }

    hasNextPage = Boolean(data.collection.products?.pageInfo?.hasNextPage);
    cursor = data.collection.products?.pageInfo?.endCursor || null;
    if (hasNextPage) {
      if (!cursor || cursors.has(cursor)) throw new Error('Invalid collection pagination');
      cursors.add(cursor);
    }
  }

  if (!collectionMeta) return null;

  return {
    collectionId: collectionMeta.id,
    handle: collectionMeta.handle,
    title: collectionMeta.title,
    description: collectionMeta.description,
    image: collectionMeta.image,
    nodes: Array.from(nodeMap.values()).filter(
      (n) => !isProductExcludedFromCollection({ id: n.id }, handle)
    ),
  };
}

export async function fetchShopifyCollectionMembershipMap(
  forceRefresh = false
): Promise<ShopifyCollectionMembershipResponse | null> {
  if (typeof window === 'undefined') return null;
  try {
    const qs = forceRefresh ? '?refresh=1' : '';
    const res = await fetch(`/api/shopify/collections${qs}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as ShopifyCollectionMembershipResponse;
    if (!json || typeof json !== 'object' || !json.productCollectionsById) {
      return null;
    }
    return json;
  } catch {
    return null;
  }
}

export async function fetchShopifyCollectionMemberIds(
  categoryOrHandle: string,
  forceRefresh = false
): Promise<Set<string> | null> {
  if (typeof window === 'undefined') return null;
  const handle = getShopifyHandleForCategory(categoryOrHandle);
  if (!handle) return null;
  try {
    const qs = forceRefresh ? '?refresh=1' : '';
    const res = await fetch(`/api/shopify/collections/${encodeURIComponent(handle)}${qs}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as LiveShopifyCollectionSummary;
    if (!json || !Array.isArray(json.productIds)) return null;
    return new Set(
      json.productIds
        .map((id) => extractNumericShopifyId(id))
        .filter((numId) => !isProductExcludedFromCollection({ id: numId }, handle))
    );
  } catch {
    return null;
  }
}

/**
 * Fetches all products from Shopify Storefront API with cursor pagination.
 * Falls back to pre-compiled local catalog if network or API is unreachable.
 */
interface ProductsPageResponse {
  products: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    edges: Array<{ cursor: string; node: ShopifyProductNode }>;
  };
}

async function fetchProductsBatch(cursor: string | null): Promise<ProductsPageResponse> {
  const query: string = `
    query GetProducts($cursor: String) {
      products(first: 100, after: $cursor, sortKey: CREATED_AT, reverse: true) {
        pageInfo {
          hasNextPage
          endCursor
        }
        edges {
          cursor
          node {
            id
            title
            handle
            createdAt
            publishedAt
            description
            productType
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
            images(first: 2) {
              edges {
                node {
                  url
                  altText
                }
              }
            }
            variants(first: 5) {
              edges {
                node {
                  id
                  title
                  availableForSale
                  price {
                    amount
                    currencyCode
                  }
                  compareAtPrice {
                    amount
                    currencyCode
                  }
                }
              }
            }
          }
        }
      }
    }
  `;

  return onlineStoreFetch<ProductsPageResponse>(query, { cursor });
}

/**
 * Fetches all products from Shopify Storefront API with cursor pagination.
 * Falls back to pre-compiled local catalog if network or API is unreachable.
 */
export async function fetchShopifyProducts(): Promise<{ products: Product[]; isLiveShopify: boolean }> {
  try {
    let hasNextPage = true;
    let cursor: string | null = null;
    const allNodes: ShopifyProductNode[] = [];

    // Paginate through Shopify products in batches of 100
    while (hasNextPage && allNodes.length < 500) {
      const data: ProductsPageResponse = await fetchProductsBatch(cursor);
      const edges = data.products?.edges || [];
      for (const edge of edges) {
        allNodes.push(edge.node);
      }

      hasNextPage = data.products?.pageInfo?.hasNextPage || false;
      cursor = data.products?.pageInfo?.endCursor || null;
      if (!cursor) break;
    }

    if (allNodes.length > 0) {
      const liveProducts: Product[] = allNodes.map((node, index) => {
        const firstVariant = node.variants.edges[0]?.node;
        const imageUrls = node.images.edges.map((e) => e.node.url).filter(Boolean);
        // ONLY use images that are in Shopify. If no image in Shopify, leave it blank ('')
        const mainImage = imageUrls[0] || '';
        const images = imageUrls;
        const price = firstVariant ? parseFloat(firstVariant.price.amount) : 499;
        const originalPrice = firstVariant?.compareAtPrice
          ? parseFloat(firstVariant.compareAtPrice.amount)
          : undefined;

        let badge: string | undefined = undefined;
        if (index % 11 === 0) badge = 'Artisan Pick';
        else if (index % 19 === 0) badge = 'Best Seller';
        else if (index % 23 === 0) badge = 'Popular Gift';
        else if (price < 350) badge = 'Under ₹350';

        const desc = (node.description || 'Handmade crochet, crafted with love by our artisans in Surat using combed cotton yarn.')
          .replace(/\\n/g, ' ')
          .trim();

        const collectionHandles = (node.collections?.edges || [])
          .map((e) => e.node.handle)
          .filter(Boolean);
        const collectionIds = (node.collections?.edges || [])
          .map((e) => e.node.id)
          .filter(Boolean);

        const mappedCategory = mapToMainCategory(
          node.productType,
          node.title,
          node.tags || [],
          collectionHandles,
          node.id
        );

        return {
          id: node.id,
          shopifyId: node.id,
          variantId: firstVariant?.id,
          handle: node.handle,
          name: node.title,
          category: mappedCategory,
          rawCategory: node.productType,
          group: getCategoryGroup(node.productType),
          price,
          originalPrice: originalPrice && originalPrice > price ? originalPrice : undefined,
          image: mainImage,
          images,
          rating: Number((4.7 + ((index * 13) % 4) * 0.1).toFixed(1)),
          reviewsCount: 18 + ((index * 17) % 125),
          badge,
          description: desc,
          details: [
            '100% Handcrafted crochet piece',
            'Made with love by artisans in Surat',
            'Soft combed milk cotton yarn',
            'Durable, everlasting & easy care',
          ],
          inStock: firstVariant?.availableForSale !== false,
          featuredInHero: index < 8,
          tags: node.tags || [],
          createdAt: node.createdAt,
          publishedAt: node.publishedAt,
          collectionHandles,
          collectionIds,
        };
      });

      return { products: liveProducts, isLiveShopify: true };
    }

    return { products: PRODUCTS, isLiveShopify: false };
  } catch (error) {
    console.warn('Using pre-compiled Shopify catalog snapshot:', error);
    return { products: PRODUCTS, isLiveShopify: false };
  }
}

/**
 * Creates a Shopify Cart and returns the checkout URL to redirect customer
 */
export async function createShopifyCheckout(cartItems: CartItem[]): Promise<string> {
  const lineItemsWithVariants = cartItems
    .filter((item) => item.product.variantId)
    .map((item) => ({
      merchandiseId: item.product.variantId!,
      quantity: item.quantity,
    }));

  if (lineItemsWithVariants.length === 0) {
    throw new Error('No valid Shopify items found in cart');
  }

  const mutation = `
    mutation CreateCart($lines: [CartLineInput!]) {
      cartCreate(input: { lines: $lines }) {
        cart {
          id
          checkoutUrl
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const data = await onlineStoreFetch<{
    cartCreate: {
      cart: { id: string; checkoutUrl: string } | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(mutation, {
    lines: lineItemsWithVariants,
  });

  const cart = data.cartCreate?.cart;
  if (cart?.checkoutUrl) {
    return cart.checkoutUrl;
  }

  const errors = data.cartCreate?.userErrors;
  if (errors && errors.length > 0) {
    throw new Error(errors.map((e) => e.message).join(', '));
  }

  throw new Error('Could not generate Shopify checkout URL');
}
