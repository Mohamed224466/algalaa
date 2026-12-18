import fs from 'node:fs/promises';
import path from 'node:path';
import { SITE, refreshSiteFromSettings } from '../src/config/site.mjs';
import { buildCanonical } from '../src/templates/seo.mjs';
import { renderHomePage } from '../src/pages/home.mjs';
import { renderProductsPage } from '../src/pages/products.mjs';
import { renderOffersPage } from '../src/pages/offers.mjs';
import { renderCategoriesPage } from '../src/pages/categories.mjs';
import { renderFaqPage } from '../src/pages/faq.mjs';
import { renderComplaintsPage } from '../src/pages/complaints.mjs';
import { renderContactPage } from '../src/pages/contact.mjs';
import { renderNotFoundPage } from '../src/pages/notFound.mjs';
import { renderAdminPage } from '../src/pages/admin.mjs';
import { renderDeveloperPage } from '../src/pages/developer.mjs';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

async function readJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

async function copyDir(from, to) {
  await fs.mkdir(to, { recursive: true });
  const entries = await fs.readdir(from, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(from, entry.name);
    const dstPath = path.join(to, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, dstPath);
    } else {
      await fs.copyFile(srcPath, dstPath);
    }
  }
}

async function writeRoute(routePath, html) {
  const targetDir =
    routePath === '/' ? DIST : path.join(DIST, routePath.replace(/^\/+/, ''));
  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(path.join(targetDir, 'index.html'), html, 'utf8');
}

function buildSitemapXml() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = SITE.routes
    .map(
      (route) => `  <url>
    <loc>${buildCanonical(route.path)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

function buildRobotsTxt() {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /dev-hookmedia
Disallow: /api/

Sitemap: ${SITE.domain}/sitemap.xml
`;
}

export async function build() {
  const t0 = Date.now();
  refreshSiteFromSettings();

  const categoriesData = await readJson(path.join(SRC, 'data', 'categories.json'));
  const productsData = await readJson(path.join(SRC, 'data', 'products.json')).catch(() => ({
    items: [],
  }));
  const offersData = await readJson(path.join(SRC, 'data', 'offers.json'));
  const faqData = await readJson(path.join(SRC, 'data', 'faq.json'));

  await fs.mkdir(DIST, { recursive: true });

  // Copy static assets & JSON contracts
  await copyDir(path.join(SRC, 'assets', 'css'), path.join(DIST, 'assets', 'css'));
  await copyDir(path.join(SRC, 'assets', 'js'), path.join(DIST, 'assets', 'js'));
  await copyDir(path.join(SRC, 'assets', 'img'), path.join(DIST, 'assets', 'img'));
  await copyDir(path.join(SRC, 'data'), path.join(DIST, 'data'));

  // Root /favicon.ico, /sw.js, and /site.webmanifest for Google Search & mobile notifications
  await fs.copyFile(path.join(SRC, 'assets', 'img', 'favicon.ico'), path.join(DIST, 'favicon.ico'));
  await fs.copyFile(path.join(SRC, 'assets', 'js', 'sw.js'), path.join(DIST, 'sw.js'));
  await fs.writeFile(
    path.join(DIST, 'site.webmanifest'),
    JSON.stringify(
      {
        name: SITE.name,
        short_name: SITE.name,
        lang: 'ar',
        dir: 'rtl',
        start_url: '/',
        display: 'standalone',
        theme_color: '#170F09',
        background_color: '#F5EBD6',
        icons: [
          { src: '/assets/img/favicon-48.png', sizes: '48x48', type: 'image/png' },
          { src: '/assets/img/favicon-96.png', sizes: '96x96', type: 'image/png' },
          { src: '/assets/img/favicon-192.png', sizes: '192x192', type: 'image/png' },
        ],
      },
      null,
      2
    ),
    'utf8'
  );

  // Render all 7 public SEO routes + Admin panel + Developer Portal + 404
  await writeRoute(
    '/',
    renderHomePage({
      categories: categoriesData.items || [],
      products: productsData.items || [],
      offers: offersData.offers || [],
    })
  );
  await writeRoute(
    '/products',
    renderProductsPage({
      products: productsData.items || [],
      categories: categoriesData.items || [],
      offers: offersData.offers || [],
    })
  );
  await writeRoute('/offers', renderOffersPage({ offers: offersData.offers || [] }));
  await writeRoute('/categories', renderCategoriesPage({ categories: categoriesData.items || [] }));
  await writeRoute('/faq', renderFaqPage({ items: faqData.items || [] }));
  await writeRoute('/complaints', renderComplaintsPage());
  await writeRoute('/contact', renderContactPage());
  await writeRoute('/admin', renderAdminPage());
  await writeRoute('/dev-hookmedia', renderDeveloperPage());

  await fs.writeFile(path.join(DIST, '404.html'), renderNotFoundPage(), 'utf8');
  await fs.writeFile(path.join(DIST, 'sitemap.xml'), buildSitemapXml(), 'utf8');
  await fs.writeFile(path.join(DIST, 'robots.txt'), buildRobotsTxt(), 'utf8');

  const elapsed = Date.now() - t0;
  console.log(`Built algalaa.com static site + admin into dist/ in ${elapsed}ms`);
}

if (process.argv[1]?.endsWith('build.mjs')) {
  build().catch((err) => {
    console.error('Build failed:', err);
    process.exit(1);
  });
}
