import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return escapeXml(str).replace(/'/g, '&#39;');
}

export function generateSeoAssets(options = {}) {
  const distDir = options.distDir || path.join(ROOT_DIR, 'dist');
  const publicDir = options.publicDir || path.join(ROOT_DIR, 'public');
  const routesPath = path.join(ROOT_DIR, 'src/data/seoRoutes.json');
  const config = JSON.parse(fs.readFileSync(routesPath, 'utf8'));
  const siteUrl = config.siteUrl.replace(/\/+$/, '');
  const today = new Date().toISOString().split('T')[0];

  const isYarnEntry = (c) => c.slug === 'yarn' || c.parent === 'yarn';
  const mainCollections = config.collections.filter((c) => !isYarnEntry(c));
  const yarnCollections = config.collections.filter((c) => isYarnEntry(c));
  const knotsnclubUrl = 'https://knotsnclub.knotsnco.com';

  const allEntries = [
    ...config.pages.filter((p) => p.indexable !== false).map((p) => ({
      path: p.path,
      label: p.label,
      title: p.title,
      description: p.description,
      priority: p.priority,
      changefreq: p.changefreq,
      isCollection: p.page === 'shop',
    })),
    ...mainCollections.map((c) => ({
      path: c.path,
      label: c.label,
      title: c.title,
      description: c.description,
      image: c.image,
      parent: c.parent,
      priority: c.priority,
      changefreq: c.changefreq,
      isCollection: true,
    })),
  ];

  // 1. Write main XML sitemap (excludes Yarn routes served on knotsnclub.knotsnco.com)
  const urlNodes = allEntries
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(`${siteUrl}${entry.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${escapeXml(entry.changefreq)}</changefreq>
    <priority>${escapeXml(entry.priority)}</priority>
  </url>`
    )
    .join('\n');

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>
`;

  if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf8');
  if (fs.existsSync(distDir)) {
    fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
  }

  // 1b. Write dedicated Knotsnclub Yarn subdomain XML sitemap
  const yarnUrls = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    ...yarnCollections.map((c) => ({
      path: c.path,
      priority: c.priority,
      changefreq: c.changefreq,
    })),
  ];
  const knotsnclubSitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${yarnUrls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(`${knotsnclubUrl}${u.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${escapeXml(u.changefreq)}</changefreq>
    <priority>${escapeXml(u.priority)}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(publicDir, 'knotsnclub-sitemap.xml'), knotsnclubSitemapXml, 'utf8');
  if (fs.existsSync(distDir)) {
    fs.writeFileSync(path.join(distDir, 'knotsnclub-sitemap.xml'), knotsnclubSitemapXml, 'utf8');
  }

  // 2. Write static SEO HTML shells inside dist/ for clean route pre-rendering
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    return { sitemapCount: allEntries.length, shellsCount: 0 };
  }

  const baseHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const navLinksHtml = allEntries
    .map((e) => `<li><a href="${escapeAttr(e.path)}">${escapeXml(e.label)}</a></li>`)
    .join('');

  let shellsCount = 0;
  for (const entry of allEntries) {
    if (entry.path === '/') continue;

    const shareImage = entry.image ? new URL(entry.image, siteUrl).href : config.defaultImage;
    const fullUrl = `${siteUrl}${entry.path}`;
    const routeLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': entry.isCollection ? 'CollectionPage' : 'WebPage',
      name: entry.label,
      description: entry.description,
      url: fullUrl,
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          ...(entry.path.startsWith('/collections/')
            ? [{ '@type': 'ListItem', position: 2, name: 'Shop All', item: `${siteUrl}/shop` },
               ...(entry.parent === 'yarn' ? [{ '@type': 'ListItem', position: 3, name: 'Yarn', item: `${siteUrl}/collections/yarn` }] : []),
               { '@type': 'ListItem', position: entry.parent ? 4 : 3, name: entry.label, item: fullUrl }]
            : [{ '@type': 'ListItem', position: 2, name: entry.label, item: fullUrl }]),
        ],
      },
    });

    let routeHtml = baseHtml
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeXml(entry.title)}</title>`)
      .replace(
        /<meta[^>]*name="description"[^>]*>/i,
        `<meta name="description" content="${escapeAttr(entry.description)}" />`
      )
      .replace(
        /<link[^>]*rel="canonical"[^>]*>/i,
        `<link rel="canonical" href="${escapeAttr(fullUrl)}" />`
      )
      .replace(
        /<meta[^>]*property="og:title"[^>]*>/i,
        `<meta property="og:title" content="${escapeAttr(entry.title)}" />`
      )
      .replace(
        /<meta[^>]*property="og:description"[^>]*>/i,
        `<meta property="og:description" content="${escapeAttr(entry.description)}" />`
      )
      .replace(
        /<meta[^>]*property="og:url"[^>]*>/i,
        `<meta property="og:url" content="${escapeAttr(fullUrl)}" />`
      )
      .replace(
        /<meta[^>]*name="twitter:title"[^>]*>/i,
        `<meta name="twitter:title" content="${escapeAttr(entry.title)}" />`
      )
      .replace(
        /<meta[^>]*name="twitter:description"[^>]*>/i,
        `<meta name="twitter:description" content="${escapeAttr(entry.description)}" />`
      )
      .replace(/<meta[^>]*property="og:image"[^>]*>/i, `<meta property="og:image" content="${escapeAttr(shareImage)}" />`)
      .replace(/<meta[^>]*name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${escapeAttr(shareImage)}" />`)
      .replace(
        '</head>',
        `  <script type="application/ld+json">${routeLd}</script>\n</head>`
      )
      .replace(
        '<div id="root"></div>',
        `<div id="root"></div>\n  <noscript><main><h1>${escapeXml(entry.label)} — Knotsnco</h1><p>${escapeXml(entry.description)}</p><nav aria-label="Knotsnco collections"><ul>${navLinksHtml}</ul></nav></main></noscript>`
      );

    // Flat file (<route>.html) pairs with Vercel cleanUrls: true for direct HTTP 200 responses
    const cleanRel = entry.path.replace(/^\/+/, '');
    const outFile = path.join(distDir, `${cleanRel}.html`);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, routeHtml, 'utf8');
    shellsCount += 1;
  }

  // Add <noscript> navigation links to dist/index.html too so crawlers without JS see all collections
  const homeNavHtml = baseHtml.replace(
    '<div id="root"></div>',
    `<div id="root"></div>\n  <noscript><nav aria-label="Knotsnco collections"><h1>Knotsnco - Everything Crochet</h1><p>${escapeXml(config.defaultDescription)}</p><ul>${navLinksHtml}</ul></nav></noscript>`
  );
  fs.writeFileSync(indexHtmlPath, homeNavHtml, 'utf8');

  return { sitemapCount: allEntries.length, shellsCount };
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (invokedDirectly) {
  const result = generateSeoAssets();
  console.log(`Generated sitemap (${result.sitemapCount} URLs) and ${result.shellsCount} route HTML shells.`);
}
