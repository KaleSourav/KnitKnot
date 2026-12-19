// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { YarnCollection } from './YarnCollection';
import { applySeoMetaToDocument, buildRouteUrl, getRouteSeoMeta, parseRouteFromUrl } from '../utils/routes';

const cart = vi.fn();
let lastSynced = new Date(0);
vi.mock('../context/CartContext', () => ({ useCart: () => ({ addToShopifyCart: cart }) }));
vi.mock('../context/ProductContext', async importOriginal => ({
  ...await importOriginal<typeof import('../context/ProductContext')>(),
  useProducts: () => ({ lastSynced }),
}));

const fixture = {
  id: 'gid://shopify/Product/101', handle: 'test-item', title: 'Test item', productType: 'Yarn',
  images: { edges: [{ node: { url: '/test.png' } }] },
  variants: { edges: ['Pink', 'Blue', 'White'].map((title, i) => ({
    node: {
      id: 'gid://shopify/ProductVariant/' + (i + 1), title, availableForSale: i !== 2,
      price: { amount: String(200 + i * 50) }, compareAtPrice: { amount: '400' },
    },
  })) },
};

function response(nodes: typeof fixture[], hasNextPage = false) {
  return { ok: true, json: async () => ({ data: { collection: {
    id: 'gid://shopify/Collection/9', handle: 'yarn', title: 'Yarn',
    products: { edges: nodes.map(node => ({ node })), pageInfo: { hasNextPage, endCursor: 'next' } },
  } } }) };
}

describe('Yarn collection', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('uses the collection route and restores default share images on exit', () => {
    const path = buildRouteUrl('shop', 'Yarn');
    expect(path).toBe('/collections/yarn');
    expect(parseRouteFromUrl(path)).toMatchObject({ page: 'shop', category: 'Yarn' });
    applySeoMetaToDocument(getRouteSeoMeta('shop', 'yarn'));
    expect(document.title).toMatch(/Yarn Collection/);
    expect(document.querySelector('link[rel=canonical]')?.getAttribute('href')).toBe('https://www.knotsnco.com/collections/yarn');
    const image = document.querySelector('meta[property="og:image"]');
    expect(image?.getAttribute('content')).toContain('yarn-banner-desktop.png');
    applySeoMetaToDocument(getRouteSeoMeta('home'));
    expect(image?.getAttribute('content')).not.toContain('yarn-banner');
  });

  it('shows only the supplied hero and empty rail when all listings are unavailable', async () => {
    const unavailable = { ...fixture, variants: { edges: fixture.variants.edges.slice(2) } };
    const request = vi.fn().mockResolvedValue(response([unavailable]));
    vi.stubGlobal('fetch', request);
    const { container } = render(<YarnCollection onProductClick={vi.fn()} />);
    expect(await screen.findByText('New yarns coming soon!')).toBeInTheDocument();
    expect(screen.getByRole('list')).toBeEmptyDOMElement();
    expect(container.querySelector('picture source')).toHaveAttribute('srcset', '/banners/yarn-banner-mobile.png');
    expect(container.querySelector('picture img')).toHaveAttribute('src', '/banners/yarn-banner-desktop.png');
    expect(JSON.parse(request.mock.calls[0][1].body).variables.handle).toBe('yarn');
  });

  it('follows catalog sync, paginates, uses the selected variant, and removes unassigned yarns', async () => {
    const request = vi.fn().mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response([fixture], true))
      .mockResolvedValueOnce(response([fixture]))
      .mockResolvedValueOnce(response([]));
    vi.stubGlobal('fetch', request);
    const navigate = vi.fn();
    const page = <YarnCollection onProductClick={navigate} />;
    const { rerender } = render(page);
    await screen.findByText('New yarns coming soon!');
    lastSynced = new Date(1);
    rerender(<YarnCollection onProductClick={navigate} />);
    const title = await screen.findByText('Test item');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(JSON.parse(request.mock.calls[2][1].body).variables.cursor).toBe('next');
    expect(screen.getByRole('radio', { name: /White/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: 'Blue' }));
    expect(screen.getByText('₹250')).toBeInTheDocument();
    expect(screen.getByText('₹400')).toBeInTheDocument();
    fireEvent.click(screen.getAllByLabelText('Quick add Test item to cart')[0]);
    await waitFor(() => expect(cart).toHaveBeenCalledWith('gid://shopify/ProductVariant/2', 1));
    fireEvent.click(title);
    expect(navigate).toHaveBeenCalledWith(fixture.id);
    lastSynced = new Date(2);
    rerender(<YarnCollection onProductClick={navigate} />);
    await screen.findByText('New yarns coming soon!');
    expect(screen.getByRole('list')).toBeEmptyDOMElement();
  });
});
