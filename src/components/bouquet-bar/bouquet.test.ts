import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { shopifyFetch } from '../../services/shopify';
import { CATALOG_MAP, FLOWER_CATALOG, FLOWER_DESIGNS, RIBBON_OPTIONS, WRAPPING_OPTIONS } from './data/catalog';
import { fetchFlowerPrices } from './services/flowerPrices';
import { buildBouquetEntry, buildShopifyCartLines } from './services/shopifyCart';
import { bouquetReducer, calculateBouquetReceipt, createInitialBouquetState, validateBouquetForCheckout } from './utils/bouquetLogic';

vi.mock('../../services/shopify', () => ({ shopifyFetch: vi.fn() }));

const approved = {
  Rose: ['Off White', 'Pink', 'Red'],
  'Shaded Rose': ['Pink', 'Blue', 'Purple'],
  'XL Rose': ['Red', 'Shaded Pink'],
  Sunflower: ['Sunflower'],
  'XL Sunflower': ['Yellow', 'Red', 'Pink'],
  Tulip: ['White', 'Pink', 'Blue', 'Butter Yellow'],
  'Spider-Man / Batman Tulip': ['Spider-Man Tulip', 'Batman Tulip'],
  Lily: ['Pink', 'Butter Yellow', 'Blue Shaded'],
  Daisy: ['White', 'Pink'],
  'Open Tulip with Heart': ['Open Tulip with Heart'],
  'Sunflower Doll / White-Pink Doll': ['Sunflower Doll', 'White-Pink Doll'],
  'Lavender Heart': ['Pink', 'Red'],
};

describe('Bouquet Bar catalogue', () => {
  it('contains only the approved designs and options, in order', () => {
    expect(FLOWER_DESIGNS.map(d => [d.name, d.variants.map(v => v.colorLabel)])).toEqual(Object.entries(approved));
    expect(Object.keys(CATALOG_MAP)).toHaveLength(28);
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
    expect(new Set(hashes).size).toBe(28);
    // Update after visual review of any replacement crochet photography.
    expect(createHash('sha256').update(hashes.join()).digest('hex')).toBe('36fbf1a975d3f500b87a3ad90261945d8111943115bd81fe9b2381a0d646f84c');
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
    expect(new Set(all.stems.map(s => [s.x, s.y].join())).size).toBe(28);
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
    const state = createInitialBouquetState([white, 'flower-batman-tulip']);
    expect(state.stems).toHaveLength(2);
    expect(calculateBouquetReceipt(state.stems, catalog).grandTotal).toBeNull();
    expect(() => buildBouquetEntry(state, catalog)).toThrow(/Batman Tulip/);
  });
});
