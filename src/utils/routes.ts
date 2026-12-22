import type React from 'react';
import seoRoutesData from '../data/seoRoutes.json';
import {
  KNOTSNCLUB_ORIGIN,
  MAIN_STOREFRONT_ORIGIN,
  getStorefrontOrigin,
  isKnotsnclubHost,
} from './storefrontHost';

export type PageId =
  | 'home'
  | 'shop'
  | 'product'
  | 'artisans'
  | 'bouquet-builder'
  | 'knotty-dash'
  | 'custom-orders'
  | 'b2b'
  | 'policy'
  | 'faq'
  | 'account'
  | 'checkout'
  | 'order-confirmation';

export interface ParsedRouteState {
  page: PageId;
  category: string;
  productId: string | null;
  policyTab: 'returns' | 'shipping';
  isLegacyHashRoute: boolean;
}

export interface SeoMeta {
  title: string;
  description: string;
  image?: string;
  canonicalPath: string;
  robots: string;
}

export const SITE_URL = seoRoutesData.siteUrl;
export const COLLECTION_ROUTES = seoRoutesData.collections;
export const PAGE_SEO_ROUTES = seoRoutesData.pages;

const COLLECTION_ALIASES: Record<string, (typeof COLLECTION_ROUTES)[number]> = {};
for (const col of COLLECTION_ROUTES) {
  COLLECTION_ALIASES[col.slug.toLowerCase()] = col;
  COLLECTION_ALIASES[col.category.toLowerCase()] = col;
  COLLECTION_ALIASES[col.label.toLowerCase()] = col;
}
// Common alternate slugs
const slugToCol = Object.fromEntries(COLLECTION_ROUTES.map((c) => [c.slug, c]));
COLLECTION_ALIASES['bouquet'] = slugToCol['bouquets'];
COLLECTION_ALIASES['keychains-bag-charms'] = slugToCol['keychains'];
COLLECTION_ALIASES['keychains-and-bag-charms'] = slugToCol['keychains'];
COLLECTION_ALIASES['keychains & bag charms'] = slugToCol['keychains'];
COLLECTION_ALIASES['keychains & charms'] = slugToCol['keychains'];

export function findCollectionRoute(categoryOrSlug?: string | null) {
  if (!categoryOrSlug) return undefined;
  const cleaned = categoryOrSlug.trim().toLowerCase();
  if (!cleaned || cleaned === 'all') return undefined;
  return COLLECTION_ALIASES[cleaned];
}

export const YARN_TYPES = COLLECTION_ROUTES.filter(route => route.parent === 'yarn');

export function yarnCategory(handles: string[] = []) {
  return YARN_TYPES.find(route => handles.includes(route.slug))?.category
    ?? (handles.includes('yarn') ? 'Yarn' : undefined);
}

export function yarnRoute(category: string) {
  const route = findCollectionRoute(category);
  return route?.slug === 'yarn' || route?.parent === 'yarn' ? route : undefined;
}

export function buildRouteUrl(
  page: PageId,
  param: string = 'all',
  hostname?: string
): string {
  const onKnotsnclub = isKnotsnclubHost(hostname);
  switch (page) {
    case 'home':
      return '/';
    case 'shop': {
      const col = findCollectionRoute(param);
      if (onKnotsnclub && col?.slug === 'yarn') return '/';
      if (col) return col.path;
      return param && param !== 'all'
        ? `/shop?category=${encodeURIComponent(param)}`
        : onKnotsnclub
        ? '/'
        : '/shop';
    }
    case 'product':
      return param ? `/product?id=${encodeURIComponent(param)}` : '/shop';
    case 'artisans':
      return '/dadi';
    case 'custom-orders':
      return '/custom-orders';
    case 'b2b':
      return '/b2b';
    case 'policy':
      return param === 'shipping' ? '/shipping-policy' : '/return-policy';
    case 'faq':
      return '/faq';
    case 'account':
      return '/account';
    case 'bouquet-builder':
      return '/build-your-bouquet';
    case 'knotty-dash':
      return '/knotty-dash';
    case 'checkout':
      return '/checkout';
    case 'order-confirmation':
      return param && param !== 'all'
        ? `/order-confirmation?orderRef=${encodeURIComponent(param)}`
        : '/order-confirmation';
  }
}

function parseLegacyHashRoute(hashRaw: string): ParsedRouteState | null {
  const hash = hashRaw.trim();
  if (!hash || hash === '#' || hash === '#/') return null;

  const lower = hash.toLowerCase();
  const qIndex = hash.indexOf('?');
  const params = qIndex !== -1 ? new URLSearchParams(hash.substring(qIndex)) : null;

  if (lower.startsWith('#order-confirmation') || lower.startsWith('#/order-confirmation')) {
    return { page: 'order-confirmation', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (
    lower.startsWith('#account') ||
    lower.startsWith('#/account') ||
    lower.startsWith('#track') ||
    lower.startsWith('#/track') ||
    lower.startsWith('#orders') ||
    lower.startsWith('#/orders') ||
    lower.startsWith('#my-orders') ||
    lower.startsWith('#/my-orders')
  ) {
    return { page: 'account', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (lower.startsWith('#checkout') || lower.startsWith('#/checkout')) {
    return { page: 'checkout', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (lower.startsWith('#product') || lower.startsWith('#/product')) {
    let productId = params?.get('id') || params?.get('handle') || null;
    if (!productId) {
      const parts = hash.split('/');
      if (parts.length >= 3 && parts[2]) {
        productId = decodeURIComponent(parts[2]);
      }
    }
    return { page: 'product', category: 'all', productId, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (lower.startsWith('#shop') || lower.startsWith('#/shop')) {
    const rawCat = params?.get('category') || 'all';
    const matchedCol = findCollectionRoute(rawCat);
    return {
      page: 'shop',
      category: matchedCol?.category || rawCat,
      productId: null,
      policyTab: 'returns',
      isLegacyHashRoute: true,
    };
  }
  if (
    lower.startsWith('#dadi') ||
    lower.startsWith('#/dadi') ||
    lower.startsWith('#meet-dadi') ||
    lower.startsWith('#/meet-dadi') ||
    lower.startsWith('#nani') ||
    lower.startsWith('#/nani') ||
    lower.startsWith('#meet-nani') ||
    lower.startsWith('#/meet-nani') ||
    lower.startsWith('#behind-the-stitches') ||
    lower.startsWith('#/behind-the-stitches') ||
    lower.startsWith('#artisans') ||
    lower.startsWith('#/artisans')
  ) {
    return { page: 'artisans', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (lower.startsWith('#custom') || lower.startsWith('#/custom')) {
    return { page: 'custom-orders', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (
    lower.startsWith('#b2b') ||
    lower.startsWith('#/b2b') ||
    lower.startsWith('#corporate-gifting') ||
    lower.startsWith('#/corporate-gifting')
  ) {
    return { page: 'b2b', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (lower.startsWith('#faq') || lower.startsWith('#/faq')) {
    return { page: 'faq', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (
    lower.startsWith('#shipping') ||
    lower.startsWith('#/shipping') ||
    lower.startsWith('#shipping-policy') ||
    lower.startsWith('#/shipping-policy')
  ) {
    return { page: 'policy', category: 'all', productId: null, policyTab: 'shipping', isLegacyHashRoute: true };
  }
  if (
    lower.startsWith('#return') ||
    lower.startsWith('#/return') ||
    lower.startsWith('#returns') ||
    lower.startsWith('#/returns') ||
    lower.startsWith('#refund') ||
    lower.startsWith('#/refund') ||
    lower.startsWith('#policy') ||
    lower.startsWith('#/policy')
  ) {
    return { page: 'policy', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (
    lower.startsWith('#build-your-bouquet') ||
    lower.startsWith('#/build-your-bouquet') ||
    lower.startsWith('#bouquet-builder') ||
    lower.startsWith('#/bouquet-builder')
  ) {
    return { page: 'bouquet-builder', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }
  if (lower.startsWith('#knotty-dash') || lower.startsWith('#/knotty-dash')) {
    return { page: 'knotty-dash', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
  }

  return null;
}

export function parseRouteFromUrl(
  pathnameRaw: string,
  searchRaw: string = '',
  hashRaw: string = '',
  hostname?: string
): ParsedRouteState {
  const onKnotsnclub = isKnotsnclubHost(hostname);

  // Backwards compatibility for existing #/... links
  const fromHash = parseLegacyHashRoute(hashRaw);
  if (fromHash) {
    if (onKnotsnclub && fromHash.page === 'home') {
      return { page: 'shop', category: 'Yarn', productId: null, policyTab: 'returns', isLegacyHashRoute: true };
    }
    return fromHash;
  }

  const cleanPath = (pathnameRaw || '/').replace(/\/+$/, '').toLowerCase() || '/';
  const params = new URLSearchParams(searchRaw.startsWith('?') ? searchRaw : `?${searchRaw}`);

  if (cleanPath === '/' || cleanPath === '/index.html') {
    if (onKnotsnclub) {
      return { page: 'shop', category: 'Yarn', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
    }
    return { page: 'home', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (cleanPath === '/shop') {
    const rawCat = params.get('category') || 'all';
    const matchedCol = findCollectionRoute(rawCat);
    if (onKnotsnclub && (!matchedCol || !(matchedCol.slug === 'yarn' || matchedCol.parent === 'yarn'))) {
      return {
        page: 'shop',
        category: 'Yarn',
        productId: null,
        policyTab: 'returns',
        isLegacyHashRoute: false,
      };
    }
    return {
      page: 'shop',
      category: matchedCol?.category || rawCat,
      productId: null,
      policyTab: 'returns',
      isLegacyHashRoute: false,
    };
  }
  if (cleanPath === '/collections') {
    return {
      page: 'shop',
      category: onKnotsnclub ? 'Yarn' : 'all',
      productId: null,
      policyTab: 'returns',
      isLegacyHashRoute: false,
    };
  }
  if (cleanPath.startsWith('/collections/')) {
    const slug = decodeURIComponent(cleanPath.slice('/collections/'.length));
    const matchedCol = findCollectionRoute(slug);
    return {
      page: 'shop',
      category: matchedCol?.category || 'all',
      productId: null,
      policyTab: 'returns',
      isLegacyHashRoute: false,
    };
  }
  if (cleanPath === '/product') {
    return {
      page: 'product',
      category: 'all',
      productId: params.get('id') || params.get('handle') || null,
      policyTab: 'returns',
      isLegacyHashRoute: false,
    };
  }
  if (cleanPath.startsWith('/products/')) {
    const handle = decodeURIComponent(cleanPath.slice('/products/'.length));
    return {
      page: 'product',
      category: 'all',
      productId: handle || null,
      policyTab: 'returns',
      isLegacyHashRoute: false,
    };
  }
  if (
    cleanPath === '/dadi' ||
    cleanPath === '/meet-dadi' ||
    cleanPath === '/nani' ||
    cleanPath === '/meet-nani' ||
    cleanPath === '/behind-the-stitches' ||
    cleanPath === '/artisans'
  ) {
    return { page: 'artisans', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (cleanPath === '/build-your-bouquet' || cleanPath === '/bouquet-builder') {
    return { page: 'bouquet-builder', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (cleanPath === '/knotty-dash') {
    return { page: 'knotty-dash', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (cleanPath === '/custom-orders' || cleanPath === '/custom') {
    return { page: 'custom-orders', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (cleanPath === '/b2b' || cleanPath === '/corporate-gifting') {
    return { page: 'b2b', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (cleanPath === '/faq') {
    return { page: 'faq', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (cleanPath === '/shipping-policy' || cleanPath === '/shipping') {
    return { page: 'policy', category: 'all', productId: null, policyTab: 'shipping', isLegacyHashRoute: false };
  }
  if (
    cleanPath === '/return-policy' ||
    cleanPath === '/returns' ||
    cleanPath === '/return' ||
    cleanPath === '/refund' ||
    cleanPath === '/policy'
  ) {
    return { page: 'policy', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (
    cleanPath === '/account' ||
    cleanPath === '/account/callback' ||
    cleanPath === '/orders' ||
    cleanPath === '/my-orders' ||
    cleanPath === '/track'
  ) {
    return { page: 'account', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (cleanPath === '/checkout') {
    return { page: 'checkout', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }
  if (cleanPath === '/order-confirmation') {
    return { page: 'order-confirmation', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }

  if (onKnotsnclub) {
    return { page: 'shop', category: 'Yarn', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
  }

  return { page: 'home', category: 'all', productId: null, policyTab: 'returns', isLegacyHashRoute: false };
}

export function getRouteSeoMeta(
  page: PageId,
  category: string = 'all',
  policyTab: 'returns' | 'shipping' = 'returns',
  productId: string | null = null,
  hostname?: string
): SeoMeta {
  const onKnotsnclub = isKnotsnclubHost(hostname);

  if (onKnotsnclub) {
    const currentPath =
      typeof window !== 'undefined' && window.location?.pathname
        ? window.location.pathname.replace(/\/+$/, '') || '/'
        : '/';

    if (page === 'shop') {
      const col = findCollectionRoute(category);
      if (col && col.parent === 'yarn') {
        return {
          title: `${col.label} | Knotsnclub — Yarn by Knotsnco`,
          description: col.description,
          canonicalPath: col.path,
          image: col.image || '/banners/yarn-banner-desktop.png',
          robots: 'index, follow, max-image-preview:large',
        };
      }
      const isParentCollectionPath = currentPath.toLowerCase() === '/collections/yarn';
      return {
        title: 'Knotsnclub — Yarn by Knotsnco | Crochet Yarns, Hooks & Kits',
        description:
          'Shop Blankie Yarn, Cotton Yarn, T-shirt Yarn, Acrylic Yarn, crochet hooks, yarn kits and supplies at Knotsnclub — Yarn by Knotsnco.',
        canonicalPath: isParentCollectionPath ? '/collections/yarn' : '/',
        image: '/banners/yarn-banner-desktop.png',
        robots: 'index, follow, max-image-preview:large',
      };
    }

    if (page === 'product') {
      return {
        title: 'Yarn & Supplies | Knotsnclub — Yarn by Knotsnco',
        description: 'Explore yarn and crochet supplies from Knotsnclub — Yarn by Knotsnco.',
        canonicalPath: productId ? `/product?id=${encodeURIComponent(productId)}` : '/',
        image: '/banners/yarn-banner-desktop.png',
        robots: 'index, follow, max-image-preview:large',
      };
    }

    if (page === 'account') {
      return {
        title: 'My Account & Orders | Knotsnclub — Yarn by Knotsnco',
        description: 'Sign in to view your Knotsnclub & Knotsnco orders.',
        canonicalPath: '/account',
        robots: 'noindex, nofollow',
      };
    }

    if (page === 'checkout' || page === 'order-confirmation') {
      return {
        title:
          page === 'checkout'
            ? 'Secure Checkout | Knotsnclub — Yarn by Knotsnco'
            : 'Order Confirmed | Knotsnclub — Yarn by Knotsnco',
        description: 'Secure checkout for Knotsnclub — Yarn by Knotsnco.',
        canonicalPath: buildRouteUrl(page, 'all', hostname),
        robots: 'noindex, nofollow',
      };
    }

    if (page === 'policy') {
      const key = policyTab === 'shipping' ? 'shipping-policy' : 'return-policy';
      const meta = PAGE_SEO_ROUTES.find((p) => p.page === key)!;
      return {
        title: `${meta.label} | Knotsnclub — Yarn by Knotsnco`,
        description: meta.description,
        canonicalPath: meta.path,
        robots: 'index, follow',
      };
    }

    if (page === 'faq') {
      const meta = PAGE_SEO_ROUTES.find((p) => p.page === 'faq')!;
      return {
        title: 'FAQ | Knotsnclub — Yarn by Knotsnco',
        description: meta.description,
        canonicalPath: meta.path,
        robots: 'index, follow',
      };
    }

    return {
      title: 'Knotsnclub — Yarn by Knotsnco | Crochet Yarns, Hooks & Kits',
      description:
        'Shop Blankie Yarn, Cotton Yarn, T-shirt Yarn, Acrylic Yarn, crochet hooks, yarn kits and supplies at Knotsnclub — Yarn by Knotsnco.',
      canonicalPath: '/',
      image: '/banners/yarn-banner-desktop.png',
      robots: 'index, follow, max-image-preview:large',
    };
  }

  if (page === 'shop') {
    const col = findCollectionRoute(category);
    if (col) {
      return {
        title: col.title,
        description: col.description,
        canonicalPath: col.path,
        image: col.image,
        robots: 'index, follow, max-image-preview:large',
      };
    }
    const shopMeta = PAGE_SEO_ROUTES.find((p) => p.page === 'shop')!;
    return {
      title: shopMeta.title,
      description: shopMeta.description,
      canonicalPath: '/shop',
      robots: 'index, follow, max-image-preview:large',
    };
  }

  if (page === 'policy') {
    const key = policyTab === 'shipping' ? 'shipping-policy' : 'return-policy';
    const meta = PAGE_SEO_ROUTES.find((p) => p.page === key)!;
    return {
      title: meta.title,
      description: meta.description,
      canonicalPath: meta.path,
      robots: 'index, follow',
    };
  }

  if (page === 'product') {
    return {
      title: 'Handcrafted Crochet Product | Knotsnco',
      description: seoRoutesData.defaultDescription,
      canonicalPath: productId ? `/product?id=${encodeURIComponent(productId)}` : '/shop',
      robots: 'index, follow, max-image-preview:large',
    };
  }

  if (page === 'account') {
    return {
      title: 'My Account & Orders | Knotsnco',
      description: seoRoutesData.defaultDescription,
      canonicalPath: '/account',
      robots: 'noindex, nofollow',
    };
  }

  if (page === 'checkout' || page === 'order-confirmation') {
    return {
      title: page === 'checkout' ? 'Secure Checkout | Knotsnco' : 'Order Confirmed | Knotsnco',
      description: seoRoutesData.defaultDescription,
      canonicalPath: buildRouteUrl(page),
      robots: 'noindex, nofollow',
    };
  }

  const pageMeta = PAGE_SEO_ROUTES.find((p) => p.page === page) || PAGE_SEO_ROUTES[0];
  return {
    title: pageMeta.title,
    description: pageMeta.description,
    canonicalPath: pageMeta.path,
    robots: 'index, follow, max-image-preview:large',
  };
}

export function applySeoMetaToDocument(meta: SeoMeta, hostname?: string): void {
  if (typeof document === 'undefined') return;
  const origin = getStorefrontOrigin(hostname);
  const onKnotsnclub = origin === KNOTSNCLUB_ORIGIN;
  const siteName = onKnotsnclub ? 'Knotsnclub — Yarn by Knotsnco' : seoRoutesData.siteName;
  document.title = meta.title;

  const setMeta = (selector: string, createAttr: [string, string], content: string) => {
    let el = document.head.querySelector<HTMLMetaElement>(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(createAttr[0], createAttr[1]);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', ['name', 'description'], meta.description);
  setMeta('meta[name="robots"]', ['name', 'robots'], meta.robots);
  setMeta('meta[property="og:site_name"]', ['property', 'og:site_name'], siteName);
  setMeta('meta[property="og:title"]', ['property', 'og:title'], meta.title);
  setMeta('meta[property="og:description"]', ['property', 'og:description'], meta.description);
  setMeta('meta[property="og:url"]', ['property', 'og:url'], `${origin}${meta.canonicalPath}`);
  setMeta('meta[name="twitter:title"]', ['name', 'twitter:title'], meta.title);
  setMeta('meta[name="twitter:description"]', ['name', 'twitter:description'], meta.description);

  const shareImage = meta.image
    ? new URL(meta.image, origin).href
    : onKnotsnclub
    ? `${KNOTSNCLUB_ORIGIN}/banners/yarn-banner-desktop.png`
    : `${MAIN_STOREFRONT_ORIGIN}/apple-touch-icon.png`;
  setMeta('meta[property="og:image"]', ['property', 'og:image'], shareImage);
  setMeta('meta[name="twitter:image"]', ['name', 'twitter:image'], shareImage);

  let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', `${origin}${meta.canonicalPath}`);
}

export function handleSpaLinkClick(
  e: React.MouseEvent<HTMLAnchorElement>,
  navigate: () => void
): void {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
    return;
  }
  e.preventDefault();
  navigate();
}
