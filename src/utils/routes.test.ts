import { describe, expect, it } from 'vitest';
import {
  COLLECTION_ROUTES,
  buildRouteUrl,
  getRouteSeoMeta,
  parseRouteFromUrl,
} from './routes';

describe('Clean URL routing & SEO metadata', () => {
  it('builds clean collection and page URLs instead of hash URLs', () => {
    expect(buildRouteUrl('home')).toBe('/');
    expect(buildRouteUrl('shop', 'all')).toBe('/shop');
    expect(buildRouteUrl('shop', 'Bouquets')).toBe('/collections/bouquets');
    expect(buildRouteUrl('shop', 'flowers')).toBe('/collections/flowers');
    expect(buildRouteUrl('shop', 'Flower Pots')).toBe('/collections/flower-pots');
    expect(buildRouteUrl('shop', 'Keychains')).toBe('/collections/keychains');
    expect(buildRouteUrl('bouquet-builder')).toBe('/build-your-bouquet');
    expect(buildRouteUrl('artisans')).toBe('/dadi');
    expect(buildRouteUrl('b2b')).toBe('/b2b');
    expect(buildRouteUrl('custom-orders')).toBe('/custom-orders');
    expect(buildRouteUrl('faq')).toBe('/faq');
    expect(buildRouteUrl('account')).toBe('/account');
    expect(buildRouteUrl('policy', 'shipping')).toBe('/shipping-policy');
    expect(buildRouteUrl('policy', 'returns')).toBe('/return-policy');
  });

  it('parses clean paths accurately including all collection slugs', () => {
    for (const col of COLLECTION_ROUTES) {
      const parsed = parseRouteFromUrl(col.path);
      expect(parsed.page).toBe('shop');
      expect(parsed.category).toBe(col.category);
      expect(parsed.isLegacyHashRoute).toBe(false);
    }

    expect(parseRouteFromUrl('/')).toMatchObject({ page: 'home', isLegacyHashRoute: false });
    expect(parseRouteFromUrl('/shop')).toMatchObject({ page: 'shop', category: 'all' });
    expect(parseRouteFromUrl('/build-your-bouquet/')).toMatchObject({ page: 'bouquet-builder' });
    expect(parseRouteFromUrl('/dadi')).toMatchObject({ page: 'artisans' });
    expect(parseRouteFromUrl('/b2b')).toMatchObject({ page: 'b2b' });
    expect(parseRouteFromUrl('/custom-orders')).toMatchObject({ page: 'custom-orders' });
    expect(parseRouteFromUrl('/faq')).toMatchObject({ page: 'faq' });
    expect(parseRouteFromUrl('/account')).toMatchObject({ page: 'account', isLegacyHashRoute: false });
    expect(parseRouteFromUrl('/my-orders')).toMatchObject({ page: 'account', isLegacyHashRoute: false });
    expect(parseRouteFromUrl('/orders')).toMatchObject({ page: 'account', isLegacyHashRoute: false });
    expect(parseRouteFromUrl('/shipping-policy')).toMatchObject({ page: 'policy', policyTab: 'shipping' });
    expect(parseRouteFromUrl('/return-policy')).toMatchObject({ page: 'policy', policyTab: 'returns' });
    expect(parseRouteFromUrl('/product', '?id=gid%3A%2F%2Fshopify%2FProduct%2F123')).toMatchObject({
      page: 'product',
      productId: 'gid://shopify/Product/123',
    });
  });

  it('retains backwards compatibility for legacy #/... hash URLs while ignoring section anchors', () => {
    expect(parseRouteFromUrl('/', '', '#/shop?category=Bouquets')).toMatchObject({
      page: 'shop',
      category: 'Bouquets',
      isLegacyHashRoute: true,
    });
    expect(parseRouteFromUrl('/', '', '#/dadi')).toMatchObject({
      page: 'artisans',
      isLegacyHashRoute: true,
    });
    expect(parseRouteFromUrl('/', '', '#order-confirmation?orderRef=ORD123')).toMatchObject({
      page: 'order-confirmation',
      isLegacyHashRoute: true,
    });
    expect(parseRouteFromUrl('/', '', '#section-story')).toMatchObject({
      page: 'home',
      isLegacyHashRoute: false,
    });
  });

  it('returns unique SEO titles, descriptions, and canonical paths per route', () => {
    const bouquetsSeo = getRouteSeoMeta('shop', 'Bouquets');
    expect(bouquetsSeo.canonicalPath).toBe('/collections/bouquets');
    expect(bouquetsSeo.title).toContain('Crochet Bouquets');
    expect(bouquetsSeo.description.length).toBeGreaterThan(40);
    expect(bouquetsSeo.robots).toContain('index');

    const checkoutSeo = getRouteSeoMeta('checkout');
    expect(checkoutSeo.robots).toBe('noindex, nofollow');

    const accountSeo = getRouteSeoMeta('account');
    expect(accountSeo.canonicalPath).toBe('/account');
    expect(accountSeo.robots).toBe('noindex, nofollow');
  });
});
