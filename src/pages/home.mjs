import { SITE } from '../config/site.mjs';
import { escapeHtml } from '../templates/seo.mjs';
import { icon } from '../templates/icons.mjs';
import {
  renderCategoryCard,
  renderOfferCard,
  computeOfferStatus,
  getTodayIsoEgypt,
} from '../templates/components.mjs';
import { renderLayout } from '../templates/layout.mjs';

export function renderHomePage({ categories, products = [], offers }) {
  const todayIso = getTodayIsoEgypt();
  const prioritizedOffers = [...offers]
    .sort((a, b) => {
      const rank = { active: 0, upcoming: 1, ended: 2 };
      return rank[computeOfferStatus(a, todayIso)] - rank[computeOfferStatus(b, todayIso)];
    })
    .slice(0, 3);

  const categoriesHtml = categories
    .map((item) => renderCategoryCard(item, { headingTag: 'h3', showLink: true }))
    .join('\n');

  const offersHtml = prioritizedOffers
    .map((offer) => renderOfferCard(offer, { headingTag: 'h3', todayIso }))
    .join('\n');

  const content = `
    <section class="hero">
      <div class="hero-backdrop" aria-hidden="true"></div>
      <div class="container hero-grid">
        <div class="hero-content">
          <div class="hero-meta-row">
            <span class="hero-year-tag">${escapeHtml(SITE.foundedLabel)}</span>
            <span class="hero-city-tag">${icon('location')} ${escapeHtml(SITE.address.full)}</span>
          </div>

          <h1>
            <span class="hero-brand-line">${escapeHtml(SITE.name)}</span>
            <span class="hero-slogan-line">${escapeHtml(SITE.tagline)}</span>
          </h1>

          <p class="hero-lead">${escapeHtml(SITE.copy.homeShortDescription)}</p>

          <div class="hero-cta-group">
            <a class="btn btn-gold btn-lg" href="${SITE.contact.telHref}">
              ${icon('phone')}
              <span>اتصل الآن: <bdi>${SITE.contact.phoneDisplay}</bdi></span>
            </a>
            <a class="btn btn-whatsapp btn-lg" href="${SITE.contact.whatsappHref}" target="_blank" rel="noopener noreferrer">
              ${icon('whatsapp')}
              <span>تواصل عبر واتساب</span>
            </a>
          </div>

          <div class="hero-quick-links">
            <a href="/products">تصفح المنتجات والأسعار ${icon('arrowLeft')}</a>
            <a href="/offers">العروض الشغالة ${icon('arrowLeft')}</a>
            <a href="/categories">كل الأقسام ${icon('arrowLeft')}</a>
          </div>
        </div>

        <div class="hero-visual">
          <div class="hero-logo-stage">
            <div class="hero-logo-halo" aria-hidden="true"></div>
            <img
              src="${SITE.images.logo}"
              alt="لوجو ${escapeHtml(SITE.name)} - ${escapeHtml(SITE.tagline)} - ${escapeHtml(SITE.foundedLabel)}"
              width="364"
              height="364"
              class="hero-logo-img"
              fetchpriority="high"
              decoding="async"
            >
          </div>
        </div>
      </div>
    </section>

    <section class="heritage-ribbon" aria-label="أرقام ومميزات مؤسسة الجلاء">
      <div class="container heritage-stats-grid">
        <div class="heritage-stat">
          <span class="stat-value">1960</span>
          <span class="stat-label">تاريخ تأسيس المحل في كفر صقر</span>
        </div>
        <div class="heritage-stat">
          <span class="stat-value">جملة وقطاعي</span>
          <span class="stat-label">خدمة الأسر وتوريد التجار والمحلات</span>
        </div>
        <div class="heritage-stat">
          <span class="stat-value">ماركات أصلية</span>
          <span class="stat-label">توابل معلبة ومختومة بأعلى جودة</span>
        </div>
      </div>
    </section>

    <section class="section showcase-section" aria-labelledby="showcase-heading">
      <div class="container">
        <div class="section-head">
          <span class="section-kicker">من خير مؤسسة الجلاء</span>
          <h2 id="showcase-heading">جودة مختارة بعناية لبيتك ومتجرك</h2>
          <div class="pharaonic-divider" aria-hidden="true">${icon('pharaonicDivider')}</div>
        </div>

        <div class="showcase-grid">
          <a href="/categories#cat-nuts" class="showcase-card">
            <img
              src="${SITE.images.nutsShowcase}"
              alt="تشكيلة مكسرات فاخرة وتمور وفواكه مجففة في مؤسسة الجلاء"
              width="640"
              height="480"
              loading="lazy"
              decoding="async"
            >
            <div class="showcase-overlay">
              <span class="showcase-tag">تحميص يومي</span>
              <span class="showcase-title">مكسرات فاخرة وتمور</span>
            </div>
          </a>

          <a href="/categories#cat-legumes-grains" class="showcase-card">
            <img
              src="${SITE.images.grainsShowcase}"
              alt="بقوليات وحبوب منقاة من عدس وفاصوليا وأرز ودقيق في مؤسسة الجلاء"
              width="640"
              height="480"
              loading="lazy"
              decoding="async"
            >
            <div class="showcase-overlay">
              <span class="showcase-tag">جملة وقطاعي</span>
              <span class="showcase-title">بقوليات وحبوب منقاة</span>
            </div>
          </a>

          <a href="/categories#cat-spices" class="showcase-card">
            <img
              src="${SITE.images.spicesShowcase}"
              alt="توابل ماركات معلبة وزيوت وعسل ومستلزمات بقالة الجلاء"
              width="640"
              height="480"
              loading="lazy"
              decoding="async"
            >
            <div class="showcase-overlay">
              <span class="showcase-tag">ماركات معلبة</span>
              <span class="showcase-title">توابل وبقالة الجلاء</span>
            </div>
          </a>
        </div>
      </div>
    </section>

    <section class="section section-papyrus" aria-labelledby="home-categories-heading" data-home-section="categories">
      <div class="container">
        <div class="section-head">
          <span class="section-kicker">كل احتياجاتك في مكان واحد</span>
          <h2 id="home-categories-heading">أقسام مؤسسة الجلاء</h2>
          <p class="section-subtitle">تشكيلة متكاملة من المكسرات، البقوليات والحبوب، التوابل المعلبة، المستلزمات الموسمية، وبقالة الجلاء.</p>
          <div class="pharaonic-divider" aria-hidden="true">${icon('pharaonicDivider')}</div>
        </div>

        <div class="cards-grid cards-grid-3" data-categories-list>
          ${categoriesHtml}
        </div>

        <div class="section-foot">
          <a class="btn btn-primary btn-lg" href="/categories">تصفح جميع الأقسام والتفاصيل ${icon('arrowLeft')}</a>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="home-products-heading" data-home-section="products"${products.filter((p) => p.status === 'available').length === 0 ? ' hidden' : ''}>
      <div class="container">
        <div class="section-head">
          <span class="section-kicker">دليل الأسعار اليومي</span>
          <h2 id="home-products-heading">مختارات المنتجات والأسعار</h2>
          <p class="section-subtitle">تصفح أسعار المكسرات، البقوليات، التوابل المعلبة، والبقالة وجهّز ورقة مشترياتك قبل زيارة الفرع.</p>
          <div class="pharaonic-divider" aria-hidden="true">${icon('pharaonicDivider')}</div>
        </div>

        <div class="products-grid" data-products-grid data-products-preview data-limit="6"></div>

        <div class="section-foot">
          <a class="btn btn-gold btn-lg" href="/products">عرض كل المنتجات وحاسبة المشتريات ${icon('arrowLeft')}</a>
        </div>
      </div>
    </section>

    <section class="section section-papyrus" aria-labelledby="home-offers-heading" data-home-section="offers">
      <div class="container">
        <div class="section-head">
          <span class="section-kicker">عروض وتخفيضات كفر صقر</span>
          <h2 id="home-offers-heading">آخر عروض مؤسسة الجلاء</h2>
          <p class="section-subtitle">${escapeHtml(SITE.copy.offersDescription)}</p>
          <div class="pharaonic-divider" aria-hidden="true">${icon('pharaonicDivider')}</div>
        </div>

        <div class="cards-grid cards-grid-3" data-offers-grid data-limit="3">
          ${offersHtml}
        </div>

        <div class="section-foot">
          <a class="btn btn-primary btn-lg" href="/offers">عرض كل العروض الحالية والقادمة ${icon('arrowLeft')}</a>
        </div>
      </div>
    </section>

    <section class="section section-royal" aria-labelledby="home-visit-heading">
      <div class="container visit-banner">
        <div class="visit-banner-copy">
          <span class="section-kicker section-kicker-gold">في انتظار تشريفكم</span>
          <h2 id="home-visit-heading">شرّفنا في فرع مؤسسة الجلاء بكفر صقر</h2>
          <p>${escapeHtml(SITE.address.full)} — المعروفة منذ 1960 باسم مقلة الجلاء وبقالة الجلاء، جاهزين لطلبات البيت بالقطاعي وتوريدات التجار بالجملة.</p>
        </div>
        <div class="visit-banner-actions">
          <a class="btn btn-gold btn-lg" href="/contact">${icon('location')}<span>العنوان والخريطة</span></a>
          <a class="btn btn-outline-gold btn-lg" href="/faq">الأسئلة الشائعة</a>
          <a class="btn btn-outline-gold btn-lg" href="/complaints">تقديم شكوى</a>
        </div>
      </div>
    </section>
  `;

  return renderLayout({
    title: `${SITE.name} (مقلة وبقالة الجلاء) | مكسرات وبقالة وجملة في كفر صقر (${SITE.foundedLabel})`,
    description: SITE.copy.homeShortDescription,
    routePath: '/',
    activeKey: 'home',
    content,
    pageScripts: ['/assets/js/arabic-search.js', '/assets/js/products.js', '/assets/js/offers.js'],
  });
}
