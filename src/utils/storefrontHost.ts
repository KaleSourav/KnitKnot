/**
 * Shared hostname detection and cross-origin URL builders for:
 *   - Main Knotsnco storefront: https://www.knotsnco.com
 *   - Knotsnclub Yarn storefront: https://knotsnclub.knotsnco.com
 *
 * Safe to import from both browser and Node/server contexts (never reads
 * `window` unconditionally).
 */

export type StorefrontHost = 'main' | 'knotsnclub';

export const MAIN_STOREFRONT_HOSTNAME = 'www.knotsnco.com';
export const MAIN_STOREFRONT_ORIGIN = `https://${MAIN_STOREFRONT_HOSTNAME}`;

export const KNOTSNCLUB_HOSTNAME = 'knotsnclub.knotsnco.com';
export const KNOTSNCLUB_ORIGIN = `https://${KNOTSNCLUB_HOSTNAME}`;

export const YARN_COLLECTION_SLUGS = [
  'yarn',
  'blankie-yarn',
  'cotton-yarn',
  't-shirt-yarn',
  'acrylic-yarn',
  'hooks',
  'yarn-kits',
  'others',
] as const;

const YARN_SLUG_SET = new Set<string>(YARN_COLLECTION_SLUGS);

function normalizeHostname(raw?: string): string {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return window.location.hostname.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  }
  return '';
}

export function getStorefrontHost(hostname?: string): StorefrontHost {
  const host = normalizeHostname(hostname);
  if (host === KNOTSNCLUB_HOSTNAME || host === 'knotsnclub.localhost') {
    return 'knotsnclub';
  }
  return 'main';
}

export function isKnotsnclubHost(hostname?: string): boolean {
  return getStorefrontHost(hostname) === 'knotsnclub';
}

export function isYarnCollectionSlug(slug?: string | null): boolean {
  if (!slug) return false;
  return YARN_SLUG_SET.has(slug.trim().toLowerCase());
}

export function getStorefrontOrigin(hostname?: string): string {
  return isKnotsnclubHost(hostname) ? KNOTSNCLUB_ORIGIN : MAIN_STOREFRONT_ORIGIN;
}

export function buildKnotsnclubUrl(path: string = '/'): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${KNOTSNCLUB_ORIGIN}${normalized}`;
}

export function buildMainStoreUrl(path: string = '/'): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${MAIN_STOREFRONT_ORIGIN}${normalized}`;
}
