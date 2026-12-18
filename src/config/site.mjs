import fs from 'node:fs';
import path from 'node:path';

/**
 * الإعدادات والثوابت الأساسية لموقع مؤسسة الجلاء
 * بيانات شركة التطوير (Hook Media) ثابتة ضمن صلاحيات المطور فقط.
 */
function loadJsonSafe(filename) {
  try {
    const file = path.join(process.cwd(), 'src', 'data', filename);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

export const SITE = {
  domain: 'https://algalaa.com',
  assetVersion: '20261218b',
  name: 'مؤسسة الجلاء',
  tagline: 'جودة لما لها تاريخ',
  foundedYear: 1960,
  foundedLabel: 'منذ 1960',
  lang: 'ar',
  dir: 'rtl',
  locale: 'ar_EG',

  address: {
    full: 'الشرقية - كفر صقر - شارع الجلاء بجوار عمر أفندي',
    streetAddress: 'شارع الجلاء بجوار عمر أفندي',
    addressLocality: 'كفر صقر',
    addressRegion: 'الشرقية',
    addressCountry: 'EG',
    mapsQuery: 'شارع الجلاء بجوار عمر أفندي كفر صقر الشرقية مصر',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=%D8%B4%D8%A7%D8%B1%D8%B9+%D8%A7%D9%84%D8%AC%D9%84%D8%A7%D8%A1+%D8%A8%D8%AC%D9%88%D8%A7%D8%B1+%D8%B9%D9%85%D8%B1+%D8%A3%D9%81%D9%86%D8%AF%D9%8A+%D9%83%D9%81%D8%B1+%D8%B5%D9%82%D8%B1+%D8%A7%D9%84%D8%B4%D8%B1%D9%82%D9%8A%D8%A9+%D9%85%D8%B5%D8%B1',
    mapsEmbedUrl: 'https://www.google.com/maps?q=%D8%B4%D8%A7%D8%B1%D8%B9+%D8%A7%D9%84%D8%AC%D9%84%D8%A7%D8%A1+%D8%A8%D8%AC%D9%88%D8%A7%D8%B1+%D8%B9%D9%85%D8%B1+%D8%A3%D9%81%D9%86%D8%AF%D9%8A+%D9%83%D9%81%D8%B1+%D8%B5%D9%82%D8%B1+%D8%A7%D9%84%D8%B4%D8%B1%D9%82%D9%8A%D8%A9&hl=ar&z=16&output=embed',
  },

  branches: [
    {
      id: 'main-kafr-saqr',
      name: 'الفرع الرئيسي — كفر صقر',
      address: 'الشرقية - كفر صقر - شارع الجلاء بجوار عمر أفندي',
      phone: '01060080105',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=%D8%B4%D8%A7%D8%B1%D8%B9+%D8%A7%D9%84%D8%AC%D9%84%D8%A7%D8%A1+%D8%A8%D8%AC%D9%88%D8%A7%D8%B1+%D8%B9%D9%85%D8%B1+%D8%A3%D9%81%D9%86%D8%AF%D9%8A+%D9%83%D9%81%D8%B1+%D8%B5%D9%82%D8%B1+%D8%A7%D9%84%D8%B4%D8%B1%D9%82%D9%8A%D8%A9+%D9%85%D8%B5%D8%B1',
    },
  ],

  contact: {
    phoneDisplay: '01060080105',
    phoneIntl: '+201060080105',
    telHref: 'tel:+201060080105',
    whatsappNumber: '201060080105',
    whatsappHref: 'https://wa.me/201060080105',
    facebookHref: 'https://www.facebook.com/share/1KcjBrouEW/',
    socialLinks: [
      {
        id: 'facebook',
        platform: 'facebook',
        label: 'فيسبوك',
        url: 'https://www.facebook.com/share/1KcjBrouEW/',
      },
    ],
  },

  // Developer credit — developer-only, not editable by store admin
  developer: {
    name: 'Hook Media',
    arabicName: 'هوك ميديا',
    facebookHref: 'https://www.facebook.com/share/1EFYoF5zeJ/',
  },

  openingHours: {
    schema: ['Sa-Th 09:00-23:00', 'Fr 13:00-23:00'],
    display: [
      { days: 'السبت – الخميس', hours: '9:00 صباحًا – 11:00 مساءً' },
      { days: 'الجمعة', hours: '1:00 ظهرًا – 11:00 مساءً' },
    ],
  },

  copy: {
    homeShortDescription:
      'مؤسسة الجلاء في كفر صقر، منذ 1960. مكسرات وبقوليات وتوابل ومستلزمات موسمية، جملة وقطاعي، بجودة لما لها تاريخ.',
    offersDescription:
      'عروض مؤسسة الجلاء الحالية في كفر صقر، شوف اللي شغال دلوقتي واللي قريب.',
    faqDescription:
      'أسئلة العملاء عن مؤسسة الجلاء: المواعيد، التوصيل، الجملة، وطرق الطلب.',
  },

  images: {
    logo: '/assets/img/logo-algalaa.webp',
    logoSmall: '/assets/img/logo-algalaa-sm.webp',
    ogImage: '/assets/img/og-image.jpg',
    favicon: '/assets/img/favicon.png',
    nutsShowcase: '/assets/img/showcase-nuts.webp',
    spicesShowcase: '/assets/img/showcase-spices.webp',
    grainsShowcase: '/assets/img/showcase-grains.webp',
  },

  endpoints: {
    offers: '/data/offers.json',
    products: '/data/products.json',
    categories: '/data/categories.json',
    faq: '/data/faq.json',
    complaints: '/api/complaints',
  },

  nav: [
    { href: '/', label: 'الرئيسية', key: 'home' },
    { href: '/products', label: 'المنتجات والأسعار', key: 'products' },
    { href: '/offers', label: 'العروض', key: 'offers' },
    { href: '/categories', label: 'الأقسام', key: 'categories' },
    { href: '/faq', label: 'الأسئلة الشائعة', key: 'faq' },
    { href: '/complaints', label: 'الشكاوى', key: 'complaints' },
    { href: '/contact', label: 'اتصل بنا', key: 'contact' },
  ],

  routes: [
    { path: '/', priority: '1.0', changefreq: 'weekly' },
    { path: '/products', priority: '0.95', changefreq: 'daily' },
    { path: '/offers', priority: '0.9', changefreq: 'daily' },
    { path: '/categories', priority: '0.9', changefreq: 'monthly' },
    { path: '/faq', priority: '0.7', changefreq: 'monthly' },
    { path: '/complaints', priority: '0.5', changefreq: 'monthly' },
    { path: '/contact', priority: '0.8', changefreq: 'monthly' },
  ],
};

export function refreshSiteFromSettings() {
  const s = loadJsonSafe('settings.json');
  const dev = loadJsonSafe('developer.json');
  if (dev.name) SITE.developer.name = dev.name;
  if (dev.arabicName) SITE.developer.arabicName = dev.arabicName;
  if (dev.facebookHref) SITE.developer.facebookHref = dev.facebookHref;
  if (s.addressFull) SITE.address.full = s.addressFull;
  if (s.streetAddress) SITE.address.streetAddress = s.streetAddress;
  if (s.mapsUrl) SITE.address.mapsUrl = s.mapsUrl;
  if (s.mapsEmbedUrl) SITE.address.mapsEmbedUrl = s.mapsEmbedUrl;
  if (s.phoneDisplay) SITE.contact.phoneDisplay = s.phoneDisplay;
  if (s.phoneIntl) {
    SITE.contact.phoneIntl = s.phoneIntl;
    SITE.contact.telHref = `tel:${s.phoneIntl}`;
  }
  if (s.whatsappNumber) {
    SITE.contact.whatsappNumber = s.whatsappNumber;
    SITE.contact.whatsappHref = `https://wa.me/${s.whatsappNumber}`;
  }
  if (s.facebookHref) SITE.contact.facebookHref = s.facebookHref;
  if (Array.isArray(s.socialLinks) && s.socialLinks.length > 0) {
    SITE.contact.socialLinks = s.socialLinks;
    const fb = s.socialLinks.find((l) => l.platform === 'facebook');
    if (fb && fb.url) SITE.contact.facebookHref = fb.url;
  }
  if (Array.isArray(s.openingHoursDisplay) && s.openingHoursDisplay.length > 0) {
    SITE.openingHours.display = s.openingHoursDisplay;
  }
  if (Array.isArray(s.branches) && s.branches.length > 0) {
    SITE.branches = s.branches;
  }
  return SITE;
}

refreshSiteFromSettings();
