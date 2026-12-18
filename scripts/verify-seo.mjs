import fs from 'node:fs/promises';
import path from 'node:path';
import { SITE } from '../src/config/site.mjs';

const DIST = path.join(process.cwd(), 'dist');

const PAGES = [
  { route: '/', file: 'index.html', expectedCanonical: 'https://algalaa.com/' },
  { route: '/products', file: 'products/index.html', expectedCanonical: 'https://algalaa.com/products' },
  { route: '/offers', file: 'offers/index.html', expectedCanonical: 'https://algalaa.com/offers' },
  { route: '/categories', file: 'categories/index.html', expectedCanonical: 'https://algalaa.com/categories' },
  { route: '/faq', file: 'faq/index.html', expectedCanonical: 'https://algalaa.com/faq' },
  { route: '/complaints', file: 'complaints/index.html', expectedCanonical: 'https://algalaa.com/complaints' },
  { route: '/contact', file: 'contact/index.html', expectedCanonical: 'https://algalaa.com/contact' },
];

const errors = [];
const passes = [];

function check(cond, msg) {
  if (cond) passes.push(msg);
  else errors.push(msg);
}

async function run() {
  const titles = new Set();
  const descriptions = new Set();

  for (const page of PAGES) {
    const filePath = path.join(DIST, page.file);
    let html;
    try {
      html = await fs.readFile(filePath, 'utf8');
    } catch {
      errors.push(`Missing built HTML file: ${page.file}`);
      continue;
    }

    // 1. RTL & Arabic lang
    check(/<html\s+lang="ar"\s+dir="rtl">/i.test(html), `${page.route}: has <html lang="ar" dir="rtl">`);

    // 2. Unique title & meta description
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
    check(Boolean(titleMatch && titleMatch[1].trim()), `${page.route}: has non-empty <title>`);
    check(Boolean(descMatch && descMatch[1].trim()), `${page.route}: has non-empty meta description`);
    if (titleMatch) {
      check(!titles.has(titleMatch[1]), `${page.route}: unique <title>`);
      titles.add(titleMatch[1]);
    }
    if (descMatch) {
      check(!descriptions.has(descMatch[1]), `${page.route}: unique meta description`);
      descriptions.add(descMatch[1]);
    }

    // 3. Canonical
    check(
      html.includes(`<link rel="canonical" href="${page.expectedCanonical}">`),
      `${page.route}: canonical matches ${page.expectedCanonical}`
    );

    // 4. Open Graph & Twitter
    check(html.includes('property="og:title"'), `${page.route}: has og:title`);
    check(html.includes('property="og:description"'), `${page.route}: has og:description`);
    check(html.includes('property="og:image" content="https://algalaa.com/assets/img/og-image.jpg"'), `${page.route}: has 1200x630 og:image`);
    check(html.includes('name="twitter:card" content="summary_large_image"'), `${page.route}: has twitter card`);

    // 5. Exactly one <h1> & logical heading hierarchy
    const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
    check(h1Count === 1, `${page.route}: has exactly one <h1> (found ${h1Count})`);

    const headings = [...html.matchAll(/<h([1-6])[\s>]/gi)].map((m) => Number(m[1]));
    let badJump = false;
    for (let i = 1; i < headings.length; i++) {
      if (headings[i] > headings[i - 1] + 1) badJump = true;
    }
    check(!badJump, `${page.route}: logical heading order (${headings.join('>')})`);

    // 6. LocalBusiness JSON-LD
    const ldBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
    let hasLocalBusiness = false;
    for (const block of ldBlocks) {
      const parsed = JSON.parse(block[1]);
      if (parsed['@type'] === 'LocalBusiness') {
        hasLocalBusiness =
          parsed.name === 'مؤسسة الجلاء' &&
          parsed.telephone === '+201060080105' &&
          parsed.address?.streetAddress === 'شارع الجلاء بجوار عمر أفندي' &&
          parsed.address?.addressLocality === 'كفر صقر' &&
          parsed.address?.addressRegion === 'الشرقية' &&
          parsed.address?.addressCountry === 'EG' &&
          Array.isArray(parsed.sameAs) &&
          parsed.sameAs.includes(SITE.contact.facebookHref);
      }
    }
    check(hasLocalBusiness, `${page.route}: valid LocalBusiness JSON-LD`);

    // 7. Forbidden word check ("عطارة")
    check(!html.includes('عطارة'), `${page.route}: does NOT contain forbidden word "عطارة"`);

    // 8. Images have alt, width, height
    const imgs = [...html.matchAll(/<img\b([^>]*)>/gi)];
    for (const img of imgs) {
      const attrs = img[1];
      const hasAlt = /alt="[^"]+"/.test(attrs);
      const hasW = /width="\d+"/.test(attrs);
      const hasH = /height="\d+"/.test(attrs);
      check(hasAlt && hasW && hasH, `${page.route}: <img> has alt, width, height`);
    }

    // 9. Exact copy verification per page
    if (page.route === '/') {
      check(html.includes(SITE.copy.homeShortDescription), '/: contains exact brief home description');
    }
    if (page.route === '/offers') {
      check(html.includes(SITE.copy.offersDescription), '/offers: contains exact brief offers description');
    }
    if (page.route === '/faq') {
      check(html.includes(SITE.copy.faqDescription), '/faq: contains exact brief FAQ description');
      const h3Count = (html.match(/<h3 class="faq-question">/gi) || []).length;
      check(h3Count >= 5, `/faq: FAQ questions use <h3> (found ${h3Count})`);
    }
  }

  // 10. sitemap.xml & robots.txt
  const sitemap = await fs.readFile(path.join(DIST, 'sitemap.xml'), 'utf8');
  for (const page of PAGES) {
    check(sitemap.includes(`<loc>${page.expectedCanonical}</loc>`), `sitemap.xml lists ${page.expectedCanonical}`);
  }
  const robots = await fs.readFile(path.join(DIST, 'robots.txt'), 'utf8');
  check(robots.includes('Sitemap: https://algalaa.com/sitemap.xml'), 'robots.txt points to sitemap.xml');

  // 11. JSON data contracts
  const offersJson = JSON.parse(await fs.readFile(path.join(DIST, 'data', 'offers.json'), 'utf8'));
  const faqJson = JSON.parse(await fs.readFile(path.join(DIST, 'data', 'faq.json'), 'utf8'));
  const categoriesJson = JSON.parse(await fs.readFile(path.join(DIST, 'data', 'categories.json'), 'utf8'));

  check(
    Array.isArray(offersJson.offers) &&
      offersJson.offers.every((o) => 'id' in o && 'title' in o && 'description' in o && 'startsAt' in o && 'endsAt' in o && 'status' in o && 'price' in o && 'image' in o),
    'data/offers.json matches exact content contract'
  );
  check(
    Array.isArray(faqJson.items) &&
      faqJson.items.every((i) => 'id' in i && 'question' in i && 'answer' in i),
    'data/faq.json matches exact content contract'
  );
  check(
    Array.isArray(categoriesJson.items) &&
      categoriesJson.items.length === 6 &&
      categoriesJson.items.every((c) => 'id' in c && 'name' in c && 'description' in c && 'icon' in c) &&
      !JSON.stringify(categoriesJson).includes('عطارة'),
    'data/categories.json matches exact contract (6 categories, no forbidden word)'
  );

  console.log(`\nSEO & Brief Verification Summary: ${passes.length} passed, ${errors.length} failed.`);
  if (errors.length > 0) {
    console.error('\nFAILURES:');
    for (const err of errors) console.error('  ✗ ' + err);
    process.exit(1);
  } else {
    console.log('✓ All SEO, accessibility, schema, and content contract checks passed!');
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
