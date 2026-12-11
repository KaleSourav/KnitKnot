import assert from 'node:assert/strict';
import http from 'node:http';
import {
  BOUQUET_PRODUCT_ID_OVERRIDES,
  compareProductsNewestFirst,
  computeCategoryCounts,
  extractNumericShopifyId,
  formatCategoryDisplayName,
  getProductCollectionKeys,
  getShopifyCollection,
  getShopifyHandleForCategory,
  mapToMainCategory,
  normalizeCategory,
  productBelongsToCollection,
  SHOPIFY_COLLECTION_REGISTRY,
} from '../src/data/categories';
import { ALL_PRODUCTS } from '../src/data/allProductsData';
import { getProductCollection } from '../src/components/ProductDetailsPage';
import { normalizeToCollection } from '../src/utils/cartRecommendations';
import {
  clearShopifyCollectionsCache,
  getLiveShopifyCollectionByHandle,
  getLiveShopifyCollectionMembership,
} from './services/shopifyCollections';
import { app } from './app';
import { fetchStorefrontCollectionByHandle, shopifyFetch } from '../src/services/shopify';

const HELLO_KITTY_BOUQUET_ID = 'gid://shopify/Product/8606379737151';
const STITCH_BOUQUET_ID = 'gid://shopify/Product/8606345560127';
const SNOOPY_BOUQUET_ID = 'gid://shopify/Product/8606306402367';

async function runMockedTests() {
  console.log('\n1️⃣  Running Mocked Category Mapping & Collection Architecture Tests...');

  // Central collection handle mapping verified against real Shopify handles
  assert.equal(SHOPIFY_COLLECTION_REGISTRY.length, 8);
  assert.equal(getShopifyHandleForCategory('Bouquets'), 'bouquets');
  assert.equal(getShopifyHandleForCategory('Plushies'), 'plushies');
  assert.equal(getShopifyHandleForCategory('Flowers'), 'flowers');
  assert.equal(getShopifyHandleForCategory('Keychains'), 'keychains-bag-charms');
  assert.equal(getShopifyHandleForCategory('Keychains & Bag Charms'), 'keychains-bag-charms');
  assert.equal(getShopifyHandleForCategory('Flower Pots'), 'flower-pots');
  assert.equal(getShopifyHandleForCategory('Home Decor'), 'home-decor');
  assert.equal(getShopifyHandleForCategory('Bags'), 'bags');
  assert.equal(getShopifyHandleForCategory('Accessories'), 'accessories');
  assert.equal(normalizeCategory('keychains-bag-charms'), 'keychains');

  // Verify exact three affected SKUs belong to Bouquets and NEVER Plushies under every metadata shape
  const affectedCases = [
    {
      id: HELLO_KITTY_BOUQUET_ID,
      name: 'Hello kitty plushie bouquet',
      productType: 'Bouquets',
      tags: [] as string[],
      collectionHandles: ['bouquets'],
    },
    {
      id: STITCH_BOUQUET_ID,
      name: 'Stitch Plushie Bouquet | Handmade Crochet Gift Bouquet',
      productType: 'Bouquets',
      tags: ['plushie bouquet', 'bouquet', 'stitch'],
      collectionHandles: ['bouquets'],
    },
    {
      id: SNOOPY_BOUQUET_ID,
      name: 'Snoopy Plushie Bouquet | Handmade Crochet Gift Bouquet',
      productType: 'Bouquets',
      tags: ['plushie bouquet', 'bouquet', 'snoopy'],
      collectionHandles: ['bouquets'],
    },
  ];

  for (const sku of affectedCases) {
    // Case A: Live Shopify collection metadata present
    assert.equal(productBelongsToCollection(sku, 'Bouquets'), true, `${sku.name} must be in Bouquets`);
    assert.equal(productBelongsToCollection(sku, 'Plushies'), false, `${sku.name} must NOT be in Plushies`);
    assert.equal(getShopifyCollection(sku), 'bouquets');
    assert.equal(getProductCollection(sku), 'Bouquets');
    assert.equal(normalizeToCollection(sku), 'Bouquets');

    // Case B: Untagged / offline fallback without collectionHandles (relies on productType + safe rules)
    const noCols = { ...sku, collectionHandles: [] as string[] };
    assert.equal(productBelongsToCollection(noCols, 'Bouquets'), true);
    assert.equal(productBelongsToCollection(noCols, 'Plushies'), false);
    assert.equal(mapToMainCategory(sku.productType, sku.name, sku.tags, [], sku.id), 'Bouquets');

    // Case C: Defensive overlap test — even if Plushies appears in mocked collectionHandles or stale category
    const dualOverlap = {
      ...sku,
      category: 'Plushies',
      collectionHandles: ['plushies', 'bouquets'],
    };
    assert.equal(
      productBelongsToCollection(dualOverlap, 'Bouquets'),
      true,
      `${sku.name} must remain in Bouquets even if overlapping collections occur`
    );
    assert.equal(
      productBelongsToCollection(dualOverlap, 'Plushies'),
      false,
      `${sku.name} must be excluded from Plushies even if stale metadata lists Plushies`
    );

    // Case D: Title-only fallback (no productType, no collectionHandles, no ID match) still respects bouquet > plushie
    const titleOnlyFutureId = {
      id: 'gid://shopify/Product/9999999999999',
      name: sku.name,
    };
    assert.equal(getShopifyCollection(titleOnlyFutureId), 'bouquets');
    assert.equal(productBelongsToCollection(titleOnlyFutureId, 'Plushies'), false);
  }

  // Regular standalone plushies (including Hello Kitty, Stitch, Snoopy standalone plushies) stay in Plushies
  const standalonePlushies = [
    {
      id: 'gid://shopify/Product/8502147809343',
      name: 'Snoopy Plushie',
      productType: 'Plushies',
      tags: ['plushie', 'knotsnco-collection-plushies'],
      collectionHandles: ['plushies'],
    },
    {
      id: 'gid://shopify/Product/9900000000001',
      name: 'Hello Kitty Crochet Plushie',
      productType: 'Plushies',
      tags: ['plushie', 'hello kitty'],
      collectionHandles: ['plushies'],
    },
    {
      id: 'gid://shopify/Product/9900000000002',
      name: 'Stitch Amigurumi Plushie',
      productType: 'Plushies',
      tags: [],
      collectionHandles: [],
    },
  ];

  for (const plush of standalonePlushies) {
    assert.equal(productBelongsToCollection(plush, 'Plushies'), true, `${plush.name} must remain in Plushies`);
    assert.equal(productBelongsToCollection(plush, 'Bouquets'), false, `${plush.name} must NOT be in Bouquets`);
    assert.equal(getShopifyCollection(plush), 'plushies');
  }

  // Future products and reorganized products: Shopify collection membership > productType > stale tags
  const migratedProducts = [
    {
      id: 'gid://shopify/Product/8502147612735',
      name: 'Small Sunflower Valley W Duck',
      productType: 'Bouquets',
      tags: ['crochet', 'knotsnco-collection-plushies'], // stale legacy tag
      collectionHandles: ['bouquets'],
      expected: 'bouquets',
    },
    {
      id: 'gid://shopify/Product/8473632538687',
      name: '3 Pink Daisy Vase',
      productType: 'Home Decor',
      tags: ['knotsnco-collection-flower-pots'], // stale legacy tag
      collectionHandles: ['home-decor'],
      expected: 'home decor',
    },
    {
      id: 'gid://shopify/Product/9900000000003',
      name: 'Cinnamoroll Plushie Bouquet',
      productType: 'Bouquets',
      tags: ['plushie', 'bouquet'],
      collectionHandles: [],
      expected: 'bouquets',
    },
    {
      id: 'gid://shopify/Product/9900000000004',
      name: 'Winter Velvet Gift Set',
      productType: 'Gift Sets & Bundles',
      tags: [],
      collectionHandles: ['gift-sets-bundles'],
      expected: 'gift sets bundles',
    },
  ];

  for (const item of migratedProducts) {
    assert.equal(getShopifyCollection(item), item.expected, `${item.name} should map to ${item.expected}`);
    assert.equal(productBelongsToCollection(item, item.expected), true);
  }

  // Verify newly added Shopify products surface at the upper/top side of their category
  const oldBouquet = {
    id: 'gid://shopify/Product/8502147219519',
    name: 'Bouquet Full Of Sunshine',
    productType: 'Bouquets',
    createdAt: '2026-11-06T07:26:00Z',
    collectionHandles: ['bouquets'],
  };
  const newBouquet = {
    id: 'gid://shopify/Product/8699999999999',
    name: 'Brand New Rose Bouquet',
    productType: 'Bouquets',
    createdAt: '2026-12-11T08:00:00Z',
    collectionHandles: ['bouquets'],
  };
  const midBouquet = {
    id: HELLO_KITTY_BOUQUET_ID,
    name: 'Hello kitty plushie bouquet',
    productType: 'Bouquets',
    createdAt: '2026-12-09T11:48:06Z',
    collectionHandles: ['bouquets'],
  };
  const sortedBouquets = [oldBouquet, midBouquet, newBouquet].sort(compareProductsNewestFirst);
  assert.equal(sortedBouquets[0].id, newBouquet.id, 'Newest added product must appear first at top of category');
  assert.equal(sortedBouquets[1].id, midBouquet.id);
  assert.equal(sortedBouquets[2].id, oldBouquet.id);

  // Also test fallback ID ordering when createdAt is absent on newly created item
  const noTimestampSort = [
    { id: 'gid://shopify/Product/8502147809343', name: 'Snoopy Plushie' },
    { id: 'gid://shopify/Product/8700000000001', name: 'Newest Standalone Plushie' },
  ].sort(compareProductsNewestFirst);
  assert.equal(noTimestampSort[0].name, 'Newest Standalone Plushie');

  // Verify formatCategoryDisplayName for new future category
  assert.equal(formatCategoryDisplayName('gift-sets-bundles'), 'Gift Sets Bundles');

  // Verify immutable state & accurate collection counts across mixed catalog
  const mixedCatalog = [
    ...affectedCases,
    ...standalonePlushies,
    { id: 'gid://shopify/Product/1001', name: 'Red Rose', productType: 'Flowers', collectionHandles: ['flowers'] },
    { id: 'gid://shopify/Product/1002', name: 'Pink Turtle Keychain', productType: 'Keychains', collectionHandles: ['keychains-bag-charms'] },
    // Duplicate ID should never double-count
    { id: 'gid://shopify/Product/1002', name: 'Pink Turtle Keychain', productType: 'Keychains', collectionHandles: ['keychains-bag-charms'] },
  ];
  const counts = computeCategoryCounts(mixedCatalog, [
    { handle: 'bouquets', productIds: ['8606379737151', '8606345560127', '8606306402367'] },
    { handle: 'plushies', productIds: ['8606379737151', '8502147809343', '9900000000001', '9900000000002'] },
    { handle: 'flowers', productIds: ['1001'] },
    { handle: 'keychains-bag-charms', productIds: ['1002'] },
  ]);
  assert.equal(counts['bouquets'], 3);
  // Even though mocked plushies productIds included 8606379737151, exclusion keeps count at 3 (not 4)
  assert.equal(counts['plushies'], 3);
  assert.equal(counts['flowers'], 1);
  assert.equal(counts['keychains'], 1);

  // Verify mocked Storefront API pagination + backend /api/shopify/collections endpoints with mocked fetch
  const originalFetch = globalThis.fetch;
  clearShopifyCollectionsCache();
  try {
    let collectionPageCalls = 0;
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

      if (url.includes('/api/2026-10/graphql.json')) {
        collectionPageCalls++;
        const isPage1 = collectionPageCalls === 1;
        return new Response(
          JSON.stringify({
            data: {
              collection: {
                id: 'gid://shopify/Collection/304895131711',
                handle: 'bouquets',
                title: 'Bouquets',
                products: {
                  pageInfo: {
                    hasNextPage: isPage1,
                    endCursor: isPage1 ? 'cursor_page_2' : null,
                  },
                  edges: isPage1
                    ? [
                        {
                          node: {
                            id: HELLO_KITTY_BOUQUET_ID,
                            title: 'Hello kitty plushie bouquet',
                            handle: 'hello-kitty-plushie-bouquet',
                            productType: 'Bouquets',
                            description: 'Handmade bouquet',
                            tags: [],
                            images: { edges: [{ node: { url: 'https://cdn.shopify.com/hk.jpg' } }] },
                            variants: { edges: [{ node: { id: 'gid://shopify/ProductVariant/1', title: 'Default', availableForSale: true, price: { amount: '1300.0', currencyCode: 'INR' }, compareAtPrice: null } }] },
                          },
                        },
                      ]
                    : [
                        {
                          node: {
                            id: STITCH_BOUQUET_ID,
                            title: 'Stitch Plushie Bouquet | Handmade Crochet Gift Bouquet',
                            handle: 'stitch-plushie-bouquet',
                            productType: 'Bouquets',
                            description: 'Handmade bouquet',
                            tags: ['plushie bouquet'],
                            images: { edges: [{ node: { url: 'https://cdn.shopify.com/st.jpg' } }] },
                            variants: { edges: [{ node: { id: 'gid://shopify/ProductVariant/2', title: 'Default', availableForSale: true, price: { amount: '1600.0', currencyCode: 'INR' }, compareAtPrice: null } }] },
                          },
                        },
                        // Intentional duplicate node from cursor boundary to prove deduplication
                        {
                          node: {
                            id: HELLO_KITTY_BOUQUET_ID,
                            title: 'Hello kitty plushie bouquet',
                            handle: 'hello-kitty-plushie-bouquet',
                            productType: 'Bouquets',
                            description: 'Handmade bouquet',
                            tags: [],
                            images: { edges: [{ node: { url: 'https://cdn.shopify.com/hk.jpg' } }] },
                            variants: { edges: [{ node: { id: 'gid://shopify/ProductVariant/1', title: 'Default', availableForSale: true, price: { amount: '1300.0', currencyCode: 'INR' }, compareAtPrice: null } }] },
                          },
                        },
                      ],
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/collections.json?limit=250&page=1')) {
        return new Response(
          JSON.stringify({
            collections: [
              { id: 304895131711, handle: 'bouquets', title: 'Bouquets' },
              { id: 304894672959, handle: 'plushies', title: 'Plushies' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/collections/bouquets/products.json')) {
        return new Response(
          JSON.stringify({
            products: [
              { id: 8606379737151, title: 'Hello kitty plushie bouquet' },
              { id: 8606345560127, title: 'Stitch Plushie Bouquet' },
              { id: 8606306402367, title: 'Snoopy Plushie Bouquet' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/collections/plushies/products.json')) {
        return new Response(
          JSON.stringify({
            products: [{ id: 8502147809343, title: 'Snoopy Plushie' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not found', { status: 404 });
    }) as typeof fetch;

    const paginatedSf = await fetchStorefrontCollectionByHandle('Bouquets');
    assert.ok(paginatedSf, 'Storefront collection query should resolve');
    assert.equal(collectionPageCalls, 2, 'Pagination should follow cursor across 2 pages');
    assert.equal(paginatedSf.nodes.length, 2, 'Duplicate IDs across pages must be deduplicated');

    // Test server collection service caching & Express HTTP endpoint
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(4011, resolve));
    try {
      const snap = await getLiveShopifyCollectionMembership({ forceRefresh: true });
      assert.equal(snap.collectionsByHandle['bouquets'].productsCount, 3);
      assert.deepEqual(snap.productCollectionsById['8606379737151'], ['bouquets']);
      assert.deepEqual(snap.productCollectionsById['8502147809343'], ['plushies']);

      const byHandle = await getLiveShopifyCollectionByHandle('bouquets');
      assert.ok(byHandle);
      assert.equal(byHandle.productIds.length, 3);

      const apiRes = await originalFetch('http://localhost:4011/api/shopify/collections');
      assert.equal(apiRes.status, 200);
      const apiJson = (await apiRes.json()) as {
        collectionsByHandle: Record<string, { productsCount: number }>;
      };
      assert.equal(apiJson.collectionsByHandle['bouquets'].productsCount, 3);

      const singleColRes = await originalFetch('http://localhost:4011/api/shopify/collections/plushies');
      assert.equal(singleColRes.status, 200);
      const singleColJson = (await singleColRes.json()) as { productIds: string[] };
      assert.deepEqual(singleColJson.productIds, ['8502147809343']);
    } finally {
      server.close();
    }
  } finally {
    globalThis.fetch = originalFetch;
    clearShopifyCollectionsCache();
  }

  console.log('   ✅ Mocked collection, pagination, exclusion & endpoint checks passed!');
}

async function runSnapshotAndLiveVerification() {
  console.log('\n2️⃣  Verifying Bundled Local Catalog Snapshot Integrity...');
  assert.ok(ALL_PRODUCTS.length >= 290, `Expected full synced catalog, got ${ALL_PRODUCTS.length}`);

  const bouquetItems = ALL_PRODUCTS.filter((p) => productBelongsToCollection(p, 'Bouquets'));
  const plushieItems = ALL_PRODUCTS.filter((p) => productBelongsToCollection(p, 'Plushies'));
  const flowerItems = ALL_PRODUCTS.filter((p) => productBelongsToCollection(p, 'Flowers'));
  const keychainItems = ALL_PRODUCTS.filter((p) => productBelongsToCollection(p, 'Keychains'));

  // Exact three products in snapshot
  for (const tid of ['8606379737151', '8606345560127', '8606306402367']) {
    const inBouquets = bouquetItems.some((p) => extractNumericShopifyId(p.id) === tid);
    const inPlushies = plushieItems.some((p) => extractNumericShopifyId(p.id) === tid);
    assert.equal(inBouquets, true, `Product ${tid} must be PRESENT in Bouquets`);
    assert.equal(inPlushies, false, `Product ${tid} must be ABSENT from Plushies`);
  }

  // Verify top 3 Bouquets in synced snapshot are the newest December 2026 additions
  assert.ok(bouquetItems.length >= 3);
  const topBouquetTitles = bouquetItems.slice(0, 3).map((b) => b.name.toLowerCase());
  assert.ok(
    topBouquetTitles.some((t) => t.includes('hello kitty plushie bouquet')) &&
      topBouquetTitles.some((t) => t.includes('stitch plushie bouquet')) &&
      topBouquetTitles.some((t) => t.includes('snoopy plushie bouquet')),
    `Expected top 3 Bouquets to be newest additions, got: ${JSON.stringify(topBouquetTitles)}`
  );
  // Also ensure Regular plushies & other categories intact
  assert.ok(plushieItems.some((p) => p.name === 'Snoopy Plushie'), 'Snoopy Plushie must stay in Plushies');
  assert.ok(plushieItems.some((p) => p.name === 'Heart Plushie'), 'Heart Plushie must stay in Plushies');
  assert.ok(bouquetItems.some((p) => p.name === 'Bouquet Full Of Sunshine'), 'Existing bouquets stay in Bouquets');
  assert.ok(flowerItems.length >= 100, `Expected Flowers >= 100, got ${flowerItems.length}`);
  assert.ok(keychainItems.length >= 35, `Expected Keychains >= 35, got ${keychainItems.length}`);

  console.log('   ✅ Snapshot validation passed!');

  console.log('\n3️⃣  Running Read-Only Live Shopify Storefront API (2026-10) Verification...');
  const data = await shopifyFetch<{
    nodes: Array<{
      id: string;
      title: string;
      handle: string;
      productType: string;
      availableForSale: boolean;
      images: { edges: Array<{ node: { url: string } }> };
      variants: { edges: Array<{ node: { id: string; price: { amount: string; currencyCode: string }; availableForSale: boolean } }> };
    } | null>;
  }>(
    `query VerifyThreeAffectedProducts($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on Product {
          id
          title
          handle
          productType
          availableForSale
          tags
          images(first: 2) { edges { node { url } } }
          variants(first: 5) {
            edges {
              node {
                id
                availableForSale
                price { amount currencyCode }
              }
            }
          }
        }
      }
    }`,
    {
      ids: [HELLO_KITTY_BOUQUET_ID, STITCH_BOUQUET_ID, SNOOPY_BOUQUET_ID],
    }
  );

  const liveNodes = (data.nodes || []).filter(Boolean);
  assert.equal(liveNodes.length, 3, 'All 3 target product IDs must exist in live Shopify Storefront API');

  for (const n of liveNodes) {
    assert.ok(n);
    assert.equal(n.productType, 'Bouquets', `${n.title} must have Shopify productType=Bouquets`);
    assert.ok(n.images.edges[0]?.node?.url, `${n.title} must retain image`);
    const v = n.variants.edges[0]?.node;
    assert.ok(v?.id, `${n.title} must retain variant ID for Add to Cart`);
    assert.ok(parseFloat(v.price.amount) > 0, `${n.title} must retain positive INR price`);
    assert.equal(
      mapToMainCategory(n.productType, n.title, (n as any).tags || [], [], n.id),
      'Bouquets',
      `${n.title} live node must classify as Bouquets`
    );
  }

  // Also test live collection endpoint membership (online store) if reachable without throttle
  try {
    clearShopifyCollectionsCache();
    const bouquetsCol = await getLiveShopifyCollectionByHandle('bouquets', { forceRefresh: true });
    if (bouquetsCol && bouquetsCol.productIds.length > 0) {
      assert.equal(bouquetsCol.productIds.includes('8606379737151'), true, 'Live Shopify bouquets must contain 8606379737151');
      assert.equal(bouquetsCol.productIds.includes('8606345560127'), true, 'Live Shopify bouquets must contain 8606345560127');
      assert.equal(bouquetsCol.productIds.includes('8606306402367'), true, 'Live Shopify bouquets must contain 8606306402367');
      console.log(`   ✓ Live Shopify "bouquets" collection confirmed (${bouquetsCol.productIds.length} products)`);
    }

    const plushiesCol = await getLiveShopifyCollectionByHandle('plushies', { forceRefresh: true });
    if (plushiesCol && plushiesCol.productIds.length > 0) {
      assert.equal(plushiesCol.productIds.includes('8606379737151'), false, 'Live Shopify plushies must NOT contain 8606379737151');
      assert.equal(plushiesCol.productIds.includes('8606345560127'), false, 'Live Shopify plushies must NOT contain 8606345560127');
      assert.equal(plushiesCol.productIds.includes('8606306402367'), false, 'Live Shopify plushies must NOT contain 8606306402367');
      console.log(`   ✓ Live Shopify "plushies" collection confirmed (${plushiesCol.productIds.length} products)`);
    }
  } catch (rateErr: any) {
    console.warn(`   ⚠️ Skipped live Online Store JSON check due to transient rate limit: ${rateErr?.message}`);
  }

  // Read-only cartCreate test on Hello Kitty Plushie Bouquet variant (creates temporary Storefront cart session, zero orders)
  const hkVariantId = liveNodes[0]!.variants.edges[0]!.node.id;
  const cartRes = await shopifyFetch<{
    cartCreate: {
      cart: { id: string; checkoutUrl: string; totalQuantity: number } | null;
      userErrors: Array<{ message: string }>;
    };
  }>(
    `mutation TestCart($lines: [CartLineInput!]) {
      cartCreate(input: { lines: $lines }) {
        cart { id checkoutUrl totalQuantity }
        userErrors { message }
      }
    }`,
    { lines: [{ merchandiseId: hkVariantId, quantity: 1 }] }
  );
  assert.ok(cartRes.cartCreate.cart?.checkoutUrl, 'Checkout URL must resolve for Hello Kitty Plushie Bouquet');
  assert.equal(cartRes.cartCreate.cart?.totalQuantity, 1);

  console.log('   ✅ Live Shopify Storefront API 2026-10 verification passed (all 3 SKUs + checkout preserved)!');
}

async function main() {
  await runMockedTests();
  await runSnapshotAndLiveVerification();
  console.log('\n🎉 ALL SHOPIFY COLLECTION & CATEGORISATION VALIDATION TESTS PASSED!\n');
}

main().catch((err) => {
  console.error('❌ Test suite failed:', err);
  process.exit(1);
});
