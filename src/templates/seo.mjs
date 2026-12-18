import { SITE } from '../config/site.mjs';

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildCanonical(routePath) {
  if (!routePath || routePath === '/') return `${SITE.domain}/`;
  const clean = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return `${SITE.domain}${clean.replace(/\/+$/, '')}`;
}

export function buildLocalBusinessSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${SITE.domain}/#localbusiness`,
    name: SITE.name,
    alternateName: [
      'مقلة الجلاء',
      'بقالة الجلاء',
      'محمصة الجلاء',
      'مقلة وبقالة الجلاء',
      'مقلة الجلاء كفر صقر',
      'بقالة الجلاء كفر صقر',
      'Algalaa',
    ],
    description: SITE.copy.homeShortDescription,
    slogan: SITE.tagline,
    foundingDate: String(SITE.foundedYear),
    url: `${SITE.domain}/`,
    image: `${SITE.domain}${SITE.images.ogImage}`,
    logo: `${SITE.domain}/assets/img/logo-algalaa.png`,
    telephone: SITE.contact.phoneIntl,
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE.address.streetAddress,
      addressLocality: SITE.address.addressLocality,
      addressRegion: SITE.address.addressRegion,
      addressCountry: SITE.address.addressCountry,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: SITE.address.latitude,
      longitude: SITE.address.longitude,
    },
    hasMap: SITE.address.mapsUrl,
    areaServed: [
      { '@type': 'City', name: 'كفر صقر' },
      { '@type': 'AdministrativeArea', name: 'الشرقية' },
    ],
    keywords:
      'أسعار المكسرات في كفر صقر, عروض البقالة كفر صقر, محمصة ومقلة مكسرات كفر صقر, أسعار البقوليات والعدس والفول كفر صقر, توابل معلبة كفر صقر, ياميش رمضان وتمور الشرقية, بقالة جملة وقطاعي كفر صقر, مقلة الجلاء, بقالة الجلاء, مؤسسة الجلاء',
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'منتجات وعروض مؤسسة الجلاء في كفر صقر',
      itemListElement: [
        {
          '@type': 'OfferCatalog',
          name: 'مكسرات محمصة يوميًا في كفر صقر (كاجو، فستق، لوز، بندق، عين جمل، فول سوداني)',
        },
        {
          '@type': 'OfferCatalog',
          name: 'بقوليات وحبوب منقاة جملة وقطاعي (عدس، فاصوليا، لوبيا، فول، حمص، أرز، دقيق)',
        },
        {
          '@type': 'OfferCatalog',
          name: 'توابل وبهارات ماركات معلبة أصلية',
        },
        {
          '@type': 'OfferCatalog',
          name: 'تمور فاخرة وياميش ومستلزمات رمضان والمواسم',
        },
        {
          '@type': 'OfferCatalog',
          name: 'بقالة ومواد غذائية يومية وأسعار الجملة في كفر صقر والشرقية',
        },
      ],
    },
    openingHours: SITE.openingHours.schema,
    sameAs: Array.from(
      new Set([
        SITE.contact.facebookHref,
        ...((SITE.contact.socialLinks || []).map((l) => l.url).filter(Boolean)),
      ])
    ),
  };
}

export function buildFaqSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

export function buildBreadcrumbSchema(crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: crumb.name,
      item: buildCanonical(crumb.path),
    })),
  };
}

export function renderHead({ title, description, routePath, extraSchemas = [], noindex = false }) {
  const canonical = buildCanonical(routePath);
  const ogImageUrl = `${SITE.domain}${SITE.images.ogImage}`;
  const schemas = [buildLocalBusinessSchema(), ...extraSchemas];

  const schemaScripts = schemas
    .map(
      (schema) =>
        `  <script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n  </script>`
    )
    .join('\n');

  return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow">'}
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta name="theme-color" content="#240F0B">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${SITE.locale}">
  <meta property="og:site_name" content="${escapeHtml(SITE.name)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="لوجو ${escapeHtml(SITE.name)} - ${escapeHtml(SITE.tagline)} - ${escapeHtml(SITE.foundedLabel)}">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}">

  <!-- Icons (Google Search requires multiples of 48px + root /favicon.ico) -->
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" type="image/png" sizes="48x48" href="/assets/img/favicon-48.png">
  <link rel="icon" type="image/png" sizes="96x96" href="/assets/img/favicon-96.png">
  <link rel="icon" type="image/png" sizes="192x192" href="/assets/img/favicon-192.png">
  <link rel="shortcut icon" href="/favicon.ico">
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/img/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">

  <!-- Crisp Arabic Fonts: El Messiri (Heritage Display) + Changa (Clean Mobile UI) -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Changa:wght@400;600;700&family=El+Messiri:wght@600;700&display=swap" rel="stylesheet">

  <!-- Preload hero logo for fast LCP -->
  ${routePath === '/' ? `<link rel="preload" as="image" href="${SITE.images.logo}" type="image/webp">` : ''}

  <!-- Stylesheets -->
  <link rel="stylesheet" href="/assets/css/tokens.css?v=${SITE.assetVersion}">
  <link rel="stylesheet" href="/assets/css/base.css?v=${SITE.assetVersion}">
  <link rel="stylesheet" href="/assets/css/components.css?v=${SITE.assetVersion}">
  <link rel="stylesheet" href="/assets/css/pages.css?v=${SITE.assetVersion}">

  <!-- Structured Data (JSON-LD) -->
${schemaScripts}
</head>`;
}
