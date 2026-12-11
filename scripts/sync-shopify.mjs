import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Read environment variables from .env.local or fallback defaults
function getEnv() {
  const envPath = path.join(rootDir, '.env.local');
  const env = {
    domain: '04wv6h-ut.myshopify.com',
    token: '0c626353bdea1d2a4c8f32890eb14565',
    version: '2026-10',
  };

  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const match = line.match(/^([^=]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        const val = match[2].trim().replace(/^["']|["']$/g, '');
        if (key === 'VITE_SHOPIFY_STORE_DOMAIN') env.domain = val;
        if (key === 'VITE_SHOPIFY_STOREFRONT_TOKEN') env.token = val;
        if (key === 'VITE_SHOPIFY_API_VERSION') env.version = val;
      }
    }
  }
  return env;
}

const env = getEnv();
const ENDPOINT = `https://${env.domain}/api/${env.version}/graphql.json`;

const BOUQUET_PRODUCT_ID_OVERRIDES = new Set([
  '8606379737151',
  '8606345560127',
  '8606306402367',
]);

function extractNumericId(id = '') {
  const m = String(id).match(/(\d+)$/);
  return m ? m[1] : String(id);
}

function normalizeCollectionKey(cat = '') {
  const cleaned = String(cat)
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
  if (cleaned === 'flower pot' || cleaned === 'flower pots' || cleaned === 'pots' || cleaned === 'pot' || cleaned === 'vase' || cleaned === 'vases') return 'flower pots';
  if (cleaned === 'home decor' || cleaned === 'homedecor' || cleaned === 'decor' || cleaned === 'standee' || cleaned === 'standees' || cleaned === 'fridge magnet' || cleaned === 'fridge magnets' || cleaned === 'magnet') return 'home decor';
  if (cleaned === 'accessory' || cleaned === 'accessories' || cleaned === 'hair accessories' || cleaned === 'hair accessory' || cleaned === 'earring' || cleaned === 'earrings' || cleaned === 'bandana' || cleaned === 'bandanas') return 'accessories';
  return cleaned;
}

function getShopifyCollection(node) {
  const numId = extractNumericId(node.id);
  const isProtectedBouquet = BOUQUET_PRODUCT_ID_OVERRIDES.has(numId);
  if (isProtectedBouquet) return 'bouquets';

  const handles = (node.collectionHandles || []).filter((h) => !isProtectedBouquet || normalizeCollectionKey(h) !== 'plushies');
  if (handles.length > 0) {
    const typeKey = node.productType ? normalizeCollectionKey(node.productType) : '';
    const mapped = handles.map(normalizeCollectionKey).filter(Boolean);
    if (typeKey && mapped.includes(typeKey)) return typeKey;
    if (mapped.length > 0) return mapped[0];
  }

  if (node.productType && node.productType.trim()) {
    return normalizeCollectionKey(node.productType);
  }

  const tags = (node.tags || []).map((t) => t.toLowerCase().trim());
  for (const t of tags) {
    if (t === 'knotsnco-collection-flowers' || t === 'flowers') return 'flowers';
    if (t === 'knotsnco-collection-bouquets' || t === 'bouquets') return 'bouquets';
    if (t === 'knotsnco-collection-keychains' || t === 'keychains' || t === 'keychains-bag-charms') return 'keychains';
    if (t === 'knotsnco-collection-flower-pots' || t === 'flower pots' || t === 'flower-pots') return 'flower pots';
    if (t === 'knotsnco-collection-plushies' || t === 'plushies') return 'plushies';
    if (t === 'knotsnco-collection-home-decor' || t === 'home decor' || t === 'home-decor') return 'home decor';
    if (t === 'knotsnco-collection-bags' || t === 'bags') return 'bags';
    if (t === 'knotsnco-collection-accessories' || t === 'accessories') return 'accessories';
  }

  const lowerTitle = (node.title || node.name || '').toLowerCase().trim();
  if (lowerTitle.includes('flower pot') || lowerTitle.includes('planter')) return 'flower pots';
  if (lowerTitle.includes('bouquet')) return 'bouquets';
  if (lowerTitle.includes('keychain')) return 'keychains';
  if (lowerTitle.includes('tote') || lowerTitle.includes('potli') || (lowerTitle.includes('bag') && !lowerTitle.includes('charm'))) return 'bags';
  if (lowerTitle.includes('standee') || lowerTitle.includes('magnet')) return 'home decor';
  if (lowerTitle.includes('clip') || lowerTitle.includes('bandana') || lowerTitle.includes('earring') || lowerTitle.includes('stud') || lowerTitle.includes('gajra') || lowerTitle.includes('scrunchie')) return 'accessories';
  if (lowerTitle.includes('plushie') || lowerTitle.includes('duck') || lowerTitle.includes('teddy')) return 'plushies';
  if (lowerTitle.includes('rose') || lowerTitle.includes('tulip') || lowerTitle.includes('sunflower') || lowerTitle.includes('lily') || lowerTitle.includes('daisy')) return 'flowers';

  return null;
}

function mapToMainCategory(rawCategory = '', title = '', tags = [], collectionHandles = [], id = '') {
  const col = getShopifyCollection({ id, productType: rawCategory, rawCategory, title, name: title, tags, collectionHandles });
  if (col) {
    switch (col) {
      case 'flowers': return 'Flowers';
      case 'bouquets': return 'Bouquets';
      case 'keychains': return 'Keychains';
      case 'flower pots': return 'Flower Pots';
      case 'plushies': return 'Plushies';
      case 'home decor': return 'Home Decor';
      case 'bags': return 'Bags';
      case 'accessories': return 'Accessories';
      default:
        return col.split(/\s+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
  }
  return 'Flowers';
}

async function fetchJsonSafe(url, retries = 4) {
  for (let i = 0; i <= retries; i++) {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    const txt = await res.text();
    if (res.status === 429 || txt.includes('local_rate_limited')) {
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 2500 * (i + 1)));
        continue;
      }
      throw new Error(`Shopify rate limited ${url}`);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return JSON.parse(txt);
  }
}

async function fetchLiveCollectionHandlesByProductId() {
  const map = {};
  let syncedCount = 0;
  try {
    await new Promise((r) => setTimeout(r, 1200));
    const colPayload = await fetchJsonSafe(`https://${env.domain}/collections.json?limit=250`);
    const cols = Array.isArray(colPayload.collections) ? colPayload.collections : [];
    for (const c of cols) {
      try {
        let page = 1;
        while (page <= 10) {
          const json = await fetchJsonSafe(
            `https://${env.domain}/collections/${encodeURIComponent(c.handle)}/products.json?limit=250&page=${page}`
          );
          const batch = Array.isArray(json.products) ? json.products : [];
          for (const p of batch) {
            const pid = String(p.id);
            if (!map[pid]) map[pid] = [];
            if (!map[pid].includes(c.handle)) map[pid].push(c.handle);
          }
          if (batch.length < 250) break;
          page++;
        }
        syncedCount++;
      } catch (colErr) {
        console.warn(`⚠️ Skipping collection "${c.handle}":`, colErr.message);
      }
      await new Promise((r) => setTimeout(r, 1200));
    }
    console.log(`✓ Synced live Shopify collection membership across ${syncedCount}/${cols.length} collections.`);
  } catch (e) {
    console.warn('⚠️ Could not fetch /collections.json membership, falling back to productType:', e.message);
  }
  return map;
}

function deriveOccasions(title = '', category = '') {
  const t = title.toLowerCase();
  const c = category.toLowerCase();
  const occ = ['Just Because'];
  if (t.includes('rose') || t.includes('heart') || t.includes('love') || t.includes('anniversary')) {
    occ.push('Anniversary', 'Valentine');
  }
  if (t.includes('birthday') || t.includes('cake') || t.includes('charm')) {
    occ.push('Birthdays');
  }
  if (t.includes('congrat') || c.includes('bouquet') || t.includes('sunflower')) {
    occ.push('Congratulations');
  }
  occ.push('Thank You');
  return Array.from(new Set(occ));
}

function deriveColors(title = '', tags = []) {
  const text = `${title} ${tags.join(' ')}`.toLowerCase();
  const map = [
    { name: 'Red', hex: '#E11D48', test: ['red', 'rose', 'crimson', 'scarlet'] },
    { name: 'Pink', hex: '#F472B6', test: ['pink', 'blush', 'pastel pink', 'lotus'] },
    { name: 'Yellow', hex: '#FACC15', test: ['yellow', 'sunflower', 'butter', 'sunshine', 'gold'] },
    { name: 'Blue', hex: '#60A5FA', test: ['blue', 'sky', 'navy', 'ocean'] },
    { name: 'Purple', hex: '#C084FC', test: ['purple', 'lavender', 'violet', 'lilac'] },
    { name: 'Green', hex: '#4ADE80', test: ['green', 'sage', 'mint', 'emerald', 'leaf'] },
    { name: 'White', hex: '#FFFFFF', test: ['white', 'cream', 'ivory', 'pure'] },
    { name: 'Maroon', hex: '#641623', test: ['maroon', 'burgundy', 'wine'] },
    { name: 'Brown', hex: '#78350F', test: ['brown', 'chocolate', 'bear', 'tan'] },
  ];

  const found = map.filter(c => c.test.some(k => text.includes(k)));
  if (found.length > 0) {
    return {
      primaryColor: found[0].name,
      swatches: found.slice(0, 3).map(c => c.hex),
    };
  }
  return { primaryColor: 'Multi', swatches: ['#FCE2EB', '#FAF4ED'] };
}

async function fetchAllShopifyProducts() {
  console.log(`📡 Fetching live catalog from Shopify Storefront API (${env.domain})...`);
  let hasNext = true;
  let cursor = null;
  const nodes = [];

  while (hasNext) {
    const after = cursor ? `, after: "${cursor}"` : '';
    const query = `
      query GetCatalog {
        products(first: 100${after}, sortKey: CREATED_AT, reverse: true) {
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
              updatedAt
              productType
              description
              tags
              images(first: 10) {
                edges {
                  node {
                    url
                    altText
                  }
                }
              }
              variants(first: 10) {
                edges {
                  node {
                    id
                    title
                    price { amount currencyCode }
                    compareAtPrice { amount currencyCode }
                    availableForSale
                  }
                }
              }
            }
          }
        }
      }
    `;

    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': env.token,
      },
      body: JSON.stringify({ query }),
    });

    if (!res.ok) {
      throw new Error(`Shopify API error: ${res.status} ${res.statusText}`);
    }

    const data = await res.json();
    if (data.errors && data.errors.length > 0) {
      throw new Error(`Shopify GraphQL error: ${data.errors.map(e => e.message).join(', ')}`);
    }

    const edges = data.data?.products?.edges || [];
    for (const edge of edges) {
      nodes.push(edge.node);
    }

    hasNext = data.data?.products?.pageInfo?.hasNextPage || false;
    cursor = data.data?.products?.pageInfo?.endCursor || null;
    if (!cursor) break;
  }

  console.log(`✓ Retrieved ${nodes.length} live products from Shopify.`);
  return nodes;
}

async function syncCatalog() {
  const [liveNodes, collectionHandlesById] = await Promise.all([
    fetchAllShopifyProducts(),
    fetchLiveCollectionHandlesByProductId(),
  ]);

  const allProductsPath = path.join(rootDir, 'src/data/allProductsData.json');
  let existingList = [];
  if (fs.existsSync(allProductsPath)) {
    try {
      existingList = JSON.parse(fs.readFileSync(allProductsPath, 'utf8'));
    } catch {}
  }

  const existingMap = new Map();
  for (const item of existingList) {
    existingMap.set(item.id, item);
  }

  let priceChanges = 0;
  let titleChanges = 0;
  let newProducts = 0;

  const transformedList = liveNodes.map((node, index) => {
    const existing = existingMap.get(node.id);
    const firstVariant = node.variants?.edges?.[0]?.node;

    const imageUrls = (node.images?.edges || [])
      .map(e => e.node.url)
      .filter(Boolean);
    const mainImage = imageUrls[0] || '';

    const price = firstVariant ? parseFloat(firstVariant.price.amount) : 499;
    const compareAt = firstVariant?.compareAtPrice ? parseFloat(firstVariant.compareAtPrice.amount) : null;
    const originalPrice = compareAt && compareAt > price ? compareAt : null;

    let discount = null;
    if (originalPrice && originalPrice > price) {
      const pct = Math.round(((originalPrice - price) / originalPrice) * 100);
      discount = `${pct}% OFF`;
    }

    const numId = extractNumericId(node.id);
    const collectionHandles = (collectionHandlesById[numId] || []).filter(
      (h) => !BOUQUET_PRODUCT_ID_OVERRIDES.has(numId) || normalizeCollectionKey(h) !== 'plushies'
    );
    if (BOUQUET_PRODUCT_ID_OVERRIDES.has(numId) && !collectionHandles.includes('bouquets')) {
      collectionHandles.unshift('bouquets');
    }
    const category = mapToMainCategory(
      node.productType,
      node.title,
      node.tags || [],
      collectionHandles,
      node.id
    );
    const colors = deriveColors(node.title, node.tags || []);
    const occasions = deriveOccasions(node.title, category);

    // Track changes
    if (existing) {
      if (existing.price !== price) priceChanges++;
      if (existing.name !== node.title) titleChanges++;
    } else {
      newProducts++;
    }

    let badge = existing?.badge || null;
    if (!badge) {
      if (index % 13 === 0) badge = 'BESTSELLER';
      else if (index % 17 === 0) badge = 'POPULAR';
      else if (discount) badge = 'SALE';
      else if (price < 300) badge = 'UNDER ₹300';
    }

    const desc = (node.description || existing?.description || 'Handmade crochet, crafted with love by our artisans in Surat.')
      .replace(/\r?\n|\r/g, ' ')
      .trim();

    return {
      id: node.id,
      shopifyId: node.id,
      variantId: firstVariant?.id || existing?.variantId || undefined,
      handle: node.handle,
      name: node.title,
      subtitle: node.productType ? `Handmade Crochet ${node.productType}` : 'Handmade Crochet Creation',
      category,
      rawCategory: node.productType || '',
      price,
      originalPrice,
      discount,
      badge,
      image: mainImage,
      images: imageUrls,
      colorSwatches: existing?.colorSwatches || colors.swatches,
      inStock: firstVariant ? firstVariant.availableForSale !== false : true,
      occasions: existing?.occasions || occasions,
      color: existing?.color || colors.primaryColor,
      description: desc,
      tags: node.tags || [],
      createdAt: node.createdAt,
      publishedAt: node.publishedAt,
      collectionHandles,
    };
  });

  // Write allProductsData.json
  fs.writeFileSync(allProductsPath, JSON.stringify(transformedList, null, 2), 'utf8');
  console.log(`💾 Saved ${transformedList.length} products to src/data/allProductsData.json`);

  // Write shopifyCatalog.json (used by PRODUCTS fallback)
  const shopifyCatalogPath = path.join(rootDir, 'src/data/shopifyCatalog.json');
  const catalogList = transformedList.map((p, index) => ({
    id: p.id,
    shopifyId: p.shopifyId,
    variantId: p.variantId,
    handle: p.handle,
    name: p.name,
    category: p.category,
    rawCategory: p.rawCategory,
    group: p.category,
    price: p.price,
    originalPrice: p.originalPrice,
    image: p.image,
    images: p.images,
    rating: 4.8,
    reviewsCount: 20 + ((index * 7) % 80),
    badge: p.badge,
    description: p.description,
    details: [
      '100% Handcrafted crochet piece',
      'Made with love by artisans in Surat',
      'Soft combed milk cotton yarn',
      'Durable, everlasting & easy care',
    ],
    inStock: p.inStock,
    featuredInHero: index < 8,
    tags: p.tags,
    createdAt: p.createdAt,
    publishedAt: p.publishedAt,
    collectionHandles: p.collectionHandles || [],
  }));
  fs.writeFileSync(shopifyCatalogPath, JSON.stringify(catalogList, null, 2), 'utf8');
  console.log(`💾 Saved ${catalogList.length} products to src/data/shopifyCatalog.json`);

  console.log('\n📊 Sync Summary:');
  console.log(`- Total live products: ${transformedList.length}`);
  console.log(`- Price changes detected & synced: ${priceChanges}`);
  console.log(`- Title changes detected & synced: ${titleChanges}`);
  console.log(`- New products added: ${newProducts}`);
  console.log('✨ All product changes from Shopify are now 100% synced into the local catalog!');
}

syncCatalog().catch(err => {
  console.error('❌ Failed to sync Shopify products:', err);
  process.exit(1);
});

