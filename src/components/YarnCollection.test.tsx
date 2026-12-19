// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { YarnCollection } from './YarnCollection';
import { YARN_TYPES, applySeoMetaToDocument, buildRouteUrl, getRouteSeoMeta, parseRouteFromUrl } from '../utils/routes';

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
      image: { url: '/test-' + i + '.png' },
      id: 'gid://shopify/ProductVariant/' + (i + 1), title, availableForSale: i !== 2,
      price: { amount: String(200 + i * 50) }, compareAtPrice: { amount: '400' },
    },
  })) },
};

function response(nodes: typeof fixture[], hasNextPage = false, handle = 'yarn') {
  return { ok: true, json: async () => ({ data: { collection: {
    id: 'gid://shopify/Collection/9', handle, title: 'Yarn',
    products: { edges: nodes.map(node => ({ node })), pageInfo: { hasNextPage, endCursor: 'next' } },
  } } }) };
}

function mockRequests(request: (url: string, init: RequestInit) => unknown) {
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    if (JSON.parse(String(init.body)).query.includes('YarnCategoryImages')) {
      return Promise.resolve({ ok: true, json: async () => ({ data: { c4: { handle: 'hooks', image: { url: '/hooks.png' } } } }) });
    }
    return request(url, init);
  });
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

  it('shows the supplied hero and empty rail for an empty collection', async () => {
    const request = vi.fn().mockResolvedValue(response([]));
    mockRequests(request);
    const { container } = render(<YarnCollection onProductClick={vi.fn()} />);
    expect(await screen.findByText('Your next favourite yarn is coming soon!')).toBeInTheDocument();
    expect(screen.getByRole('list')).toBeEmptyDOMElement();
    const links = screen.getByRole('navigation', { name: 'Yarn types' }).querySelectorAll('a');
    expect([...links].map(link => link.pathname)).toEqual([
      '/collections/blankie-yarn', '/collections/cotton-yarn', '/collections/t-shirt-yarn',
      '/collections/acrylic-yarn', '/collections/hooks', '/collections/yarn-kits', '/collections/others',
    ]);
    expect(screen.getByAltText('Hooks')).toHaveAttribute('src', '/hooks.png');
    fireEvent.error(screen.getByAltText('Hooks'));
    expect(screen.getByRole('link', { name: 'Hooks' })).toHaveAttribute('href', '/collections/hooks');
    expect(screen.queryByAltText('Hooks')).not.toBeInTheDocument();
    for (const route of YARN_TYPES.slice(0, 4)) {
      expect(screen.getByAltText(route.label)).toHaveAttribute('src', '/yarn/' + route.slug + '.webp');
    }
    expect(container.querySelector('picture source')).toHaveAttribute('srcset', '/banners/yarn-banner-mobile.png');
    expect(container.querySelector('picture img')).toHaveAttribute('src', '/banners/yarn-banner-desktop.png');
    expect(JSON.parse(request.mock.calls[0][1].body).variables.handle).toBe('yarn');
  });

  it.each([undefined, YARN_TYPES[1]])('shows published listings without photos or stock and enables purchases on restock', async route => {
    const handle = route?.slug ?? 'yarn';
    const draft = (amount: string) => ({
      ...fixture, id: fixture.id + amount, title: 'Sample ' + amount, images: { edges: [] },
      variants: { edges: [{ node: { ...fixture.variants.edges[0].node, title: 'Default Title',
        image: { url: '' }, availableForSale: false, price: { amount }, compareAtPrice: { amount: '0' },
      } }] },
    });
    const restocked = draft('1000');
    restocked.variants.edges[0].node.availableForSale = true;
    const request = vi.fn().mockResolvedValueOnce(response([draft('0'), draft('1000')], false, handle))
      .mockResolvedValueOnce(response([restocked], false, handle));
    mockRequests(request);
    const page = <YarnCollection route={route} onProductClick={vi.fn()} />;
    const { rerender } = render(page);
    await screen.findByText('Sample 0');
    expect(screen.getAllByText('Out of stock')).toHaveLength(2);
    expect(screen.getAllByText('Photo unavailable')).toHaveLength(2);
    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(screen.getByText('₹1,000')).toBeInTheDocument();
    expect(screen.queryByText('₹499')).not.toBeInTheDocument();
    expect(screen.queryByText('Add to Cart')).not.toBeInTheDocument();
    lastSynced = new Date();
    rerender(React.cloneElement(page));
    expect(await screen.findByLabelText('Add Sample 1000 to cart')).toBeEnabled();
    expect(screen.queryByText('Sample 0')).not.toBeInTheDocument();
  });

  it('follows catalog sync, paginates, uses the selected variant, and removes unassigned yarns', async () => {
    const request = vi.fn().mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response([fixture], true))
      .mockResolvedValueOnce(response([fixture]))
      .mockResolvedValueOnce(response([]));
    mockRequests(request);
    const navigate = vi.fn();
    const page = <YarnCollection onProductClick={navigate} />;
    const { rerender } = render(page);
    await screen.findByText('Your next favourite yarn is coming soon!');
    lastSynced = new Date(1);
    rerender(<YarnCollection onProductClick={navigate} />);
    const title = await screen.findByText('Test item');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(JSON.parse(request.mock.calls[2][1].body).variables.cursor).toBe('next');
    expect(screen.getByRole('option', { name: /White/ })).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Increase quantity'));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'gid://shopify/ProductVariant/2' } });
    expect(screen.getByAltText('Test item')).toHaveAttribute('src', '/test-1.png');
    expect(screen.getByText('₹250')).toBeInTheDocument();
    expect(screen.getByText('₹400')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Add Test item to cart'));
    await waitFor(() => expect(cart).toHaveBeenCalledWith('gid://shopify/ProductVariant/2', 2));
    fireEvent.click(title);
    expect(navigate).toHaveBeenCalledWith(fixture.id);
    lastSynced = new Date(2);
    rerender(<YarnCollection onProductClick={navigate} />);
    await screen.findByText('Your next favourite yarn is coming soon!');
    expect(screen.getByRole('list')).toBeEmptyDOMElement();
  });

  it.each(YARN_TYPES)('requests only $slug and links back to Yarn', async route => {
    const request = vi.fn().mockResolvedValue(response([fixture], false, route.slug));
    mockRequests(request);
    render(<YarnCollection route={route} onProductClick={vi.fn()} />);
    await screen.findByText('Test item');
    expect(request).toHaveBeenCalledTimes(1);
    expect(JSON.parse(request.mock.calls[0][1].body).variables.handle).toBe(route.slug);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(route.label);
    expect(screen.getByRole('link', { name: 'Back to Yarn' })).toHaveAttribute('href', '/collections/yarn');
    expect(parseRouteFromUrl(route.path).category).toBe(route.category);
    expect(getRouteSeoMeta('shop', route.category).canonicalPath).toBe(route.path);
  });

  it('rejects unrelated Shopify responses and retries without invented stock', async () => {
    const request = vi.fn().mockResolvedValueOnce(response([fixture], false, 'bags'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { collection: null } }) });
    mockRequests(request);
    render(<YarnCollection route={YARN_TYPES[6]} onProductClick={vi.fn()} />);
    fireEvent.click(await screen.findByText('Try again'));
    await screen.findByText('New arrivals coming soon!');
    expect(screen.queryByText('Test item')).toBeNull();
  });
});
