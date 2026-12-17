import { verifyBouquetItems, shopifyItemIdentity } from '../../../server/services/bouquetCheckout';
import { bouquetCartItem } from './services/cartLines';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { shopifyFetch } from '../../services/shopify';
import { CATALOG_MAP, FLOWER_CATALOG, FLOWER_DESIGNS, FILLER_DESIGNS, RIBBON_OPTIONS, WRAPPING_OPTIONS } from './data/catalog';
import { fetchFlowerPrices } from './services/flowerPrices';
import { buildBouquetEntry, buildShopifyCartLines } from './services/shopifyCart';
import { bouquetReducer, calculateBouquetReceipt, createInitialBouquetState, validateBouquetForCheckout } from './utils/bouquetLogic';

vi.mock('../../services/shopify', () => ({ shopifyFetch: vi.fn() }));

const approved = {
  Rose: ['Off White', 'Pink', 'Red'],
  'Shaded Rose': ['Pink', 'Blue', 'Purple'],
  'XL Rose': ['Red', 'Shaded Pink'],
  Sunflower: ['Yellow'],
  'XL Sunflower': ['Yellow', 'Red', 'Pink'],
  Tulip: ['White', 'Pink', 'Blue', 'Butter Yellow'],
  'Spider-Man Tulip': ['Red'],
  'Batman Tulip': ['Black'],
  Lily: ['Pink', 'Butter Yellow', 'Blue Shaded'],
  Daisy: ['White', 'Pink'],
  'Open Tulip with Heart': ['Open Tulip with Heart'],
  'Sunflower Doll / White-Pink Doll': ['Sunflower Doll', 'White-Pink Doll'],

};

describe('Bouquet Bar catalogue', () => {
  it('contains only the approved designs and options, in order', () => {
    expect(FLOWER_DESIGNS.map(d => [d.name, d.variants.map(v => v.colorLabel)])).toEqual(Object.entries(approved));
    expect(Object.keys(CATALOG_MAP)).toHaveLength(45);
    const ids = FLOWER_CATALOG.flatMap(v => v.shopifyVariantId ? [v.shopifyVariantId] : []);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses the visually reviewed individual crochet cutouts', () => {
    const hashes = FLOWER_CATALOG.map(item => {
      const file = readFileSync('public' + item.imageUrl);
      expect(file.toString('ascii', 8, 12)).toEqual('WEBP');
      expect(file.includes(Buffer.from('ALPH'))).toBe(true);
      expect([file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1]).toEqual([480, 720]);
      return createHash('sha256').update(file).digest('hex');
    });
    expect(new Set(hashes).size).toBe(45);
    // Update after visual review of any replacement crochet photography.
    expect(createHash('sha256').update(hashes.join()).digest('hex')).toBe('24acb75c86bd8547c04cfca2b020aa0a27c3acc6a05d7068e45995d6ec05e439');
    for (const { id } of [...WRAPPING_OPTIONS, ...RIBBON_OPTIONS]) {
      expect(readFileSync('public/bouquet-trims/' + id + '.webp').includes(Buffer.from('ALPH'))).toBe(true);
    }
  });

  it('blocks unapproved seeds, drops and cart entries', () => {
    const state = createInitialBouquetState(['flower-lotus-pink', 'constructor', '__proto__']);
    expect(state.stems).toHaveLength(0);
    const item = { ...FLOWER_CATALOG[0], id: 'flower-thai-rose' };
    expect(bouquetReducer(state, { type: 'ADD_STEM', item })).toBe(state);
    const seeded = createInitialBouquetState([FLOWER_CATALOG[0].id]);
    seeded.stems[0].itemId = item.id;
    expect(() => buildBouquetEntry(seeded, CATALOG_MAP)).toThrow(/Unrecognised/);
  });

  it('keeps distinct positions across additions, removal and undo', () => {
    const all = createInitialBouquetState(FLOWER_CATALOG.map(item => item.id));
    expect(new Set(all.stems.map(s => [s.x, s.y].join())).size).toBe(45);
    const instanceId = all.stems[2].instanceId;
    const moved = bouquetReducer(all, { type: 'UPDATE_STEM', instanceId, patch: { x: 13, y: -10 } });
    const removed = bouquetReducer(moved, { type: 'REMOVE_STEM', instanceId: all.stems[0].instanceId });
    expect(removed.stems[1]).toMatchObject({ instanceId, x: 13, y: -10 });
    expect(bouquetReducer(removed, { type: 'UNDO' }).stems).toEqual(moved.stems);
  });
});

const white = 'flower-rose-off-white';
const red = 'flower-rose-red';
const node = {
  id: 'gid://shopify/ProductVariant/44933492834367', title: 'Off White',
  product: { handle: 'flowers-regular-rose-baby-pink' }, availableForSale: true,
  price: { amount: '250.0', currencyCode: 'INR' },
};

describe('Storefront pricing and cart', () => {
  it('reads only mapped variants and uses the returned selling prices for every quantity', async () => {
    vi.mocked(shopifyFetch).mockResolvedValueOnce({ nodes: [
      { ...node, id: 'gid://shopify/ProductVariant/44933492867135', title: 'Red', price: { amount: '278.50', currencyCode: 'INR' } },
      node,
    ] });
    const catalog = await fetchFlowerPrices();
    expect(shopifyFetch).toHaveBeenCalledWith(expect.stringContaining('country: IN'), {
      ids: FLOWER_CATALOG.map(v => v.shopifyVariantId).filter(Boolean),
    });
    const initial = createInitialBouquetState([white, red]);
    const state = bouquetReducer(initial, { type: 'ADD_STEM', item: catalog[red] });
    expect(calculateBouquetReceipt(state.stems, catalog, { ...WRAPPING_OPTIONS[0], price: 40 },
      { ...RIBBON_OPTIONS[0], price: 10 })).toMatchObject({ flowerSubtotal: 807, packagingCost: 50, grandTotal: 857 });
    const reduced = bouquetReducer(state, { type: 'REMOVE_LAST_BY_ITEM', itemId: red });
    expect(calculateBouquetReceipt(reduced.stems, catalog).grandTotal).toBe(528.5);
    const entry = buildBouquetEntry({ ...state, ribbonId: RIBBON_OPTIONS[0].id,
      note: { ...state.note, typedMessage: 'With love' } }, catalog);
    const lines = buildShopifyCartLines(entry);
    expect(lines.map(l => [l.variantId, l.quantity])).toEqual([
      [node.id, 1], ['gid://shopify/ProductVariant/44933492867135', 2],
    ]);
    expect(lines[1].attributes).toEqual(expect.arrayContaining([
      { key: 'Personal Note', value: 'With love' },
      { key: 'Ribbon', value: 'Burgundy Ribbon' },
      { key: 'Wrapping Paper', value: 'Butter Yellow Wrap' },
      { key: 'Bouquet Summary', value: 'Rose (Off White) x1, Rose (Red) x2' },
    ]));
  });

  it.each([null, { ...node, availableForSale: false }, { ...node, title: 'Blue' },
    { ...node, product: { handle: 'other' } }, { ...node, price: { amount: '0', currencyCode: 'INR' } },
    { ...node, price: { amount: '99', currencyCode: 'USD' } },
  ])('does not price unavailable or mismatched merchandise (%#)', async variant => {
    vi.mocked(shopifyFetch).mockResolvedValueOnce({ nodes: [variant] });
    const catalog = await fetchFlowerPrices();
    expect(catalog[white].price).toBeNull();
    const state = createInitialBouquetState([white]);
    expect(calculateBouquetReceipt(state.stems, catalog).grandTotal).toBeNull();
    expect(validateBouquetForCheckout(state, catalog).valid).toBe(false);
  });

  it('allows an unmapped design in the preview but never submits a partial bouquet', async () => {
    vi.mocked(shopifyFetch).mockResolvedValueOnce({ nodes: [node] });
    const catalog = await fetchFlowerPrices();
    const state = createInitialBouquetState([white, 'flower-tulip-blue']);
    expect(state.stems).toHaveLength(2);
    expect(calculateBouquetReceipt(state.stems, catalog).grandTotal).toBeNull();
    expect(() => buildBouquetEntry(state, catalog)).toThrow(/Tulip/);
  });
});

const fillers = [
  ['Honeybee', 250], ['Dog', 250], ['Hello Kitty', 300], ['Penguin', 300, 'Blue', 'Pink'],
  ['Birthday Bear', 300], ['Graduation', 300], ['Evil Eye', 200],
  ['Normal Leaf', 200], ['Round Leaf', 200], ['Sage Leaf', 200],
  ['Baby Breath', 250, 'White', 'Pink', 'Shaded Blue'],
  ['Dancing Lady', 250, 'White', 'Butter Yellow', 'Pink'],
  ['Lavender Heart Stick', 250, 'Pink', 'Red'],
];

describe('Bouquet Bar fixed prices', () => {
  it('keeps fillers separate and prices every requested selection', () => {
    expect(FILLER_DESIGNS.map(d => [d.name, d.variants[0].price,
      ...d.variants.map(v => v.colorLabel).filter(label => label !== 'Standard')])).toEqual(fillers);
    for (const d of FILLER_DESIGNS) for (const v of d.variants) {
      expect(v.section).toBe('fillers');
      expect(v.price).toBe(d.variants[0].price);
    }
    expect(FLOWER_DESIGNS.flatMap(d => d.variants.filter(v => v.price).map(v => [v.name, v.price]))).toEqual([
      ['XL Rose (Red)', 350], ['XL Rose (Shaded Pink)', 350], ['Sunflower (Yellow)', 250],
      ['Spider-Man Tulip (Red)', 250], ['Batman Tulip (Black)', 250], ['Daisy (White)', 300],
      ['Daisy (Pink)', 300], ['Open Tulip with Heart', 350], ['Sunflower Doll', 1000],
      ['White-Pink Doll', 1000],
    ]);
    expect(readFileSync('public/bouquet-trims/wrap-floral-printed-open.webp').includes(Buffer.from('ALPH'))).toBe(true);
  });

  it('keeps all approved prices and identities through checkout and Shopify order serialization', async () => {
    const fixed = FLOWER_CATALOG.filter(v => v.price);
    const nodes = fixed.filter(v => v.shopifyVariantId).map(item => ({
      ...node, id: item.shopifyVariantId, title: item.variantTitle, product: { handle: item.handle },
      price: { amount: '650', currencyCode: 'INR' },
    }));
    vi.mocked(shopifyFetch).mockResolvedValueOnce({ nodes });
    const prices = await fetchFlowerPrices();
    const state = createInitialBouquetState([...fixed.map(v => v.id), 'flower-batman-tulip']);
    state.note = { ...state.note, typedMessage: 'Happy Birthday', inkColor: '#2B4C7E', hasContent: true };
    const entry = buildBouquetEntry(state, prices);
    const lines = buildShopifyCartLines(entry);
    expect(lines).toHaveLength(29);
    expect(entry.flowerCount).toBe(11);
    expect(entry.totalStems).toBe(30);
    const items = lines.map(line => {
      const cart = bouquetCartItem(line, 'line', 650)!;
      return { ...cart, productId: cart.lineId, unitPrice: cart.price };
    });
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', 'test.invalid');
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', 'test');
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: { nodes } })));
    try {
      const result = [...(await verifyBouquetItems(items)).values()];
      expect(result.map(it => [it.title, it.unitPrice, it.quantity])).toEqual(
        fixed.map(v => [v.name, v.price, v.id === 'flower-batman-tulip' ? 2 : 1]));
      expect(result.reduce((total, it) => total + it.lineTotal, 0)).toBe(entry.grandTotal);
      for (const item of result) {
        const identity = shopifyItemIdentity(item);
        if (item.variantId.startsWith('byob:')) {
          expect(identity).not.toHaveProperty('variantId');
          expect(identity).toMatchObject({ title: item.title, sku: item.productId, requiresShipping: true });
        } else expect(identity).toHaveProperty('variantId', item.variantId);
        expect(identity.properties).toContainEqual({ name: 'Note Ink', value: '#2B4C7E' });
      }
      await expect(verifyBouquetItems([{ ...items[0], unitPrice: 1 }])).rejects.toThrow();
      await expect(verifyBouquetItems([{ ...items[0], variantId: 'byob:other' }])).rejects.toThrow();
      await expect(verifyBouquetItems([items[0], items[0]])).rejects.toThrow();
      await expect(verifyBouquetItems([{ ...items[0], quantity: -1 }])).rejects.toThrow();
      await expect(verifyBouquetItems([{ ...items[0], variantId: 'byob:other', bouquet: undefined }])).rejects.toThrow();
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
});

it('preserves one private drawing per bouquet and rejects an absent card before payment', async () => {
  const state = createInitialBouquetState(['flower-spider-man-tulip', 'flower-batman-tulip']);
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aWQAAAAASUVORK5CYII=';
  state.note = { ...state.note, handwritingDataUrl: png, hasContent: true, inkColor: '#811B2B' };
  const entry = buildBouquetEntry(state, CATALOG_MAP);
  const items = buildShopifyCartLines(entry).map(line => {
    const cart = bouquetCartItem(line)!;
    return { ...cart, productId: cart.lineId, unitPrice: cart.price };
  });
  await expect(verifyBouquetItems(items)).rejects.toThrow('Invalid handwritten card');
  const checked = [...(await verifyBouquetItems(items, { [entry.bouquetId]: png })).values()];
  expect(checked.map(item => item.drawing)).toEqual([png, undefined]);
  expect(JSON.stringify(checked.map(shopifyItemIdentity))).not.toContain(png);
  expect(checked.every(it => it.bouquet?.some(a => a.key === 'Note Ink' && a.value === '#811B2B'))).toBe(true);
});
