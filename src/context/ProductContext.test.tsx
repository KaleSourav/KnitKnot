// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductProvider, useProducts } from './ProductContext';
import { AllProductsShopSection } from '../components/AllProductsShopSection';
import { buildProductSearchIndex, runProductSearch } from '../utils/productSearch';
import { productBelongsToCollection } from '../data/categories';

vi.mock('../components/ProductCard', () => ({
  ProductCard: ({ product }: { product: { name: string } }) => <div data-testid="card">{product.name}</div>,
}));

function product(id: number, title: string, publishedAt: string, handles = ['accessories']) {
  return {
    id: 'gid://shopify/Product/' + id, title, handle: title.toLowerCase().replaceAll(' ', '-'),
    publishedAt, createdAt: id === 1 ? '2026-01-01' : '2026-02-01',
    productType: '', tags: [], images: { edges: [] },
    collections: { edges: handles.map(handle => ({ node: {
      id: 'gid://shopify/Collection/' + (handle === 'accessories' ? 1 : 2), handle, title: handle,
    } })) },
    variants: { edges: [{ node: {
      id: 'gid://shopify/ProductVariant/' + id, price: { amount: '1700', currencyCode: 'INR' },
      title: 'Default', availableForSale: true,
    } }] },
  };
}
const old = product(2, 'Older Scarf', '2026-02-01');
const latest = product(1, 'Aurora Scarf', '2026-03-01', ['accessories', 'gift-sets-bundles']);

function OpenSearch() {
  const { products } = useProducts();
  const match = runProductSearch(buildProductSearchIndex(products), 'Aurora Scarf').results[0]?.product;
  return <output>{match?.name} {match?.price} {match && productBelongsToCollection(match, 'gift-sets-bundles') && 'gift'}</output>;
}

function mockCatalog() {
  const state = { items: [old], version: 'a', fail: false, pages: 0, checks: 0 };
  const fetcher = vi.fn(async (_url, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body));
    const full = query.includes('GetLiveProducts');
    if (full) state.pages++; else state.checks++;
    if (state.fail && variables.cursor) throw new Error('offline');
    const data = {
      newest: { nodes: [{ id: state.items[0].id }] }, changed: { nodes: [] },
      collections: { nodes: [{ id: '1', updatedAt: state.version }] },
      ...(full ? { products: {
        nodes: variables.cursor ? state.items.slice(1) : state.items.slice(0, 1),
        pageInfo: { hasNextPage: state.items.length > 1 && !variables.cursor, endCursor: 'next' },
      } } : {}),
    };
    return { ok: true, json: async () => ({ data }) };
  });
  vi.stubGlobal('fetch', fetcher);
  return { state, fetcher };
}
const tick = (ms = 1000) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const cards = () => screen.getAllByTestId('card').map(el => el.textContent);

describe('Live Online Store catalog', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('updates an open category and existing search on publication, including a previously created draft', async () => {
    const { state, fetcher } = mockCatalog();
    render(<ProductProvider><AllProductsShopSection initialCategory="Accessories" /><OpenSearch /></ProductProvider>);
    await tick(0);
    expect(cards()).toEqual(['Older Scarf']);
    expect(new Headers(fetcher.mock.calls[0][1].headers).has('X-Shopify-Storefront-Access-Token')).toBe(false);
    await tick();
    expect([state.checks, state.pages]).toEqual([1, 1]);
    state.items = [old, latest, latest];
    state.version = 'b';
    await tick();
    expect(cards()).toEqual(['Aurora Scarf', 'Older Scarf']);
    expect(screen.getByRole('status').textContent).toContain('Aurora Scarf 1700 gift');
    state.items = [old, product(1, 'Aurora Scarf', '2026-03-01', ['gift-sets-bundles'])];
    state.version = 'c';
    await tick();
    expect(cards()).toEqual(['Older Scarf']);
    expect(screen.getByRole('status').textContent).toContain('Aurora Scarf');
  });

  it('keeps the last complete catalog on page failure, backs off and retries', async () => {
    const { state } = mockCatalog();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<ProductProvider><OpenSearch /></ProductProvider>);
    await tick(0);
    state.items = [latest, old];
    state.fail = true;
    await tick();
    expect(screen.getByRole('status').textContent).not.toContain('Aurora');
    state.fail = false;
    await tick();
    expect(state.checks).toBe(1);
    await tick();
    expect(screen.getByRole('status').textContent).toContain('Aurora');
  });

  it('keeps published yarn searchable through zero-price, restock and removal updates', async () => {
    const { state } = mockCatalog();
    render(<ProductProvider><OpenSearch /></ProductProvider>);
    await tick(0);
    const sample = product(3, 'Aurora Scarf', '2026-03-02', ['yarn', 'cotton-yarn']);
    const variant = sample.variants.edges[0].node;
    variant.price.amount = '0.0';
    variant.availableForSale = false;
    state.items = [sample, old];
    await tick();
    expect(screen.getByRole('status')).toHaveTextContent('Aurora Scarf 0');
    variant.price.amount = '1250';
    variant.availableForSale = true;
    state.version = 'b';
    await tick();
    expect(screen.getByRole('status')).toHaveTextContent('Aurora Scarf 1250');
    state.items = [old];
    await tick();
    expect(screen.getByRole('status')).not.toHaveTextContent('Aurora Scarf');
  });

  it('suspends checks in hidden tabs and refreshes immediately on return', async () => {
    const { state } = mockCatalog();
    render(<ProductProvider><OpenSearch /></ProductProvider>);
    await tick(0);
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    state.items = [latest, old];
    await tick(4000);
    expect(state.checks).toBe(0);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    await tick(0);
    expect(screen.getByRole('status').textContent).toContain('Aurora');
  });
});
