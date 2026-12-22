// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  KNOTSNCLUB_HOSTNAME,
  KNOTSNCLUB_ORIGIN,
  MAIN_STOREFRONT_HOSTNAME,
  MAIN_STOREFRONT_ORIGIN,
  YARN_COLLECTION_SLUGS,
  getStorefrontHost,
  isKnotsnclubHost,
} from './storefrontHost';
import {
  applySeoMetaToDocument,
  buildRouteUrl,
  getRouteSeoMeta,
  parseRouteFromUrl,
} from './routes';
import { KnotsnclubHeader } from '../components/KnotsnclubHeader';
import { app as serverApp } from '../../server/app';

afterEach(() => {
  cleanup();
});

describe('Storefront hostname detection', () => {
  it('routes www.knotsnco.com and apex knotsnco.com to main storefront', () => {
    expect(getStorefrontHost(MAIN_STOREFRONT_HOSTNAME)).toBe('main');
    expect(getStorefrontHost('knotsnco.com')).toBe('main');
    expect(getStorefrontHost('localhost:3000')).toBe('main');
    expect(isKnotsnclubHost(MAIN_STOREFRONT_HOSTNAME)).toBe(false);
  });

  it('routes knotsnclub.knotsnco.com to Knotsnclub Yarn storefront', () => {
    expect(getStorefrontHost(KNOTSNCLUB_HOSTNAME)).toBe('knotsnclub');
    expect(getStorefrontHost('KNOTSNCLUB.KNOTSNCO.COM')).toBe('knotsnclub');
    expect(getStorefrontHost('knotsnclub.knotsnco.com:443')).toBe('knotsnclub');
    expect(isKnotsnclubHost(KNOTSNCLUB_HOSTNAME)).toBe(true);
  });
});

describe('Knotsnclub subdomain routing', () => {
  it('renders Yarn homepage directly at / without redirecting to main homepage', () => {
    expect(parseRouteFromUrl('/', '', '', KNOTSNCLUB_HOSTNAME)).toMatchObject({
      page: 'shop',
      category: 'Yarn',
      isLegacyHashRoute: false,
    });
    expect(parseRouteFromUrl('/unknown-path', '', '', KNOTSNCLUB_HOSTNAME)).toMatchObject({
      page: 'shop',
      category: 'Yarn',
    });
    // Main site still renders normal homepage at /
    expect(parseRouteFromUrl('/', '', '', MAIN_STOREFRONT_HOSTNAME)).toMatchObject({
      page: 'home',
      category: 'all',
    });
  });

  it('supports parent /collections/yarn and all 7 Yarn category routes on Knotsnclub', () => {
    const expected: Record<string, string> = {
      yarn: 'Yarn',
      'blankie-yarn': 'Blankie Yarn',
      'cotton-yarn': 'Cotton Yarn',
      't-shirt-yarn': 'T-shirt Yarn',
      'acrylic-yarn': 'Acrylic Yarn',
      hooks: 'Hooks',
      'yarn-kits': 'Yarn Kits',
      others: 'Others',
    };

    for (const slug of YARN_COLLECTION_SLUGS) {
      const parsed = parseRouteFromUrl(`/collections/${slug}`, '', '', KNOTSNCLUB_HOSTNAME);
      expect(parsed).toMatchObject({ page: 'shop', category: expected[slug] });
    }
  });

  it('builds canonical Knotsnclub URLs and SEO metadata', () => {
    expect(buildRouteUrl('shop', 'Yarn', KNOTSNCLUB_HOSTNAME)).toBe('/');
    expect(buildRouteUrl('shop', 'Cotton Yarn', KNOTSNCLUB_HOSTNAME)).toBe('/collections/cotton-yarn');

    const homeMeta = getRouteSeoMeta('shop', 'Yarn', 'returns', null, KNOTSNCLUB_HOSTNAME);
    expect(homeMeta.title).toContain('Knotsnclub — Yarn by Knotsnco');
    expect(homeMeta.canonicalPath).toBe('/');
    applySeoMetaToDocument(homeMeta, KNOTSNCLUB_HOSTNAME);
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${KNOTSNCLUB_ORIGIN}/`
    );
    expect(document.querySelector('meta[property="og:site_name"]')?.getAttribute('content')).toBe(
      'Knotsnclub — Yarn by Knotsnco'
    );

    const catMeta = getRouteSeoMeta('shop', 'Cotton Yarn', 'returns', null, KNOTSNCLUB_HOSTNAME);
    expect(catMeta.title).toContain('Cotton Yarn');
    expect(catMeta.canonicalPath).toBe('/collections/cotton-yarn');
    applySeoMetaToDocument(catMeta, KNOTSNCLUB_HOSTNAME);
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${KNOTSNCLUB_ORIGIN}/collections/cotton-yarn`
    );
  });
});

describe('KnotsnclubHeader navigation', () => {
  it('displays Knotsnclub branding, all 7 categories, and links logo back to main store', () => {
    render(
      <KnotsnclubHeader
        currentPage="shop"
        activeCategory="Yarn"
        cartCount={2}
        onNavigate={vi.fn()}
        onSearchClick={vi.fn()}
        onCartClick={vi.fn()}
      />
    );

    expect(screen.getByText('Knotsnclub')).toBeInTheDocument();
    expect(screen.getByText('Yarn by Knotsnco')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Knotsnco main store/i })).toHaveAttribute(
      'href',
      `${MAIN_STOREFRONT_ORIGIN}/`
    );

    const nav = screen.getByRole('navigation', { name: 'Knotsnclub yarn navigation' });
    const links = [...nav.querySelectorAll('a')].map((a) => a.textContent?.trim());
    expect(links).toEqual([
      'Home',
      'Blankie Yarn',
      'Cotton Yarn',
      'T-shirt Yarn',
      'Acrylic Yarn',
      'Hooks',
      'Yarn Kits',
      'Others',
    ]);
  });
});

describe('Vercel routing & API CORS allowlist', () => {
  it('keeps /api routes ahead of SPA fallback and restricts redirects to main-host Yarn routes', () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
    const config = JSON.parse(raw);

    expect(config.rewrites[0].source).toBe('/api');
    expect(config.rewrites[1].source).toBe('/api/(.*)');
    expect(config.rewrites[2].source).toBe('/((?!api/).*)');

    for (const redir of config.redirects) {
      expect(redir.has[0].type).toBe('host');
      expect(['www.knotsnco.com', 'knotsnco.com']).toContain(redir.has[0].value);
      expect(redir.destination).toBe('https://knotsnclub.knotsnco.com/collections/:slug');
    }
  });

  it('allows https://knotsnclub.knotsnco.com in CORS and does not return wildcard *', async () => {
    const server = await new Promise<ReturnType<express.Express['listen']>>((resolve) => {
      const s = serverApp.listen(0, () => resolve(s));
    });
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    try {
      const allowed = await fetch(`http://127.0.0.1:${port}/api/health`, {
        headers: { Origin: KNOTSNCLUB_ORIGIN },
      });
      expect(allowed.status).toBe(200);
      expect(allowed.headers.get('access-control-allow-origin')).toBe(KNOTSNCLUB_ORIGIN);

      const blocked = await fetch(`http://127.0.0.1:${port}/api/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      expect(blocked.headers.get('access-control-allow-origin')).toBeNull();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
