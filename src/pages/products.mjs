import { SITE } from '../config/site.mjs';
import { escapeHtml, buildBreadcrumbSchema } from '../templates/seo.mjs';
import { icon } from '../templates/icons.mjs';
import {
  renderPageBanner,
  computeOfferStatus,
  getTodayIsoEgypt,
} from '../templates/components.mjs';
import { renderLayout } from '../templates/layout.mjs';

export function renderProductsPage({ products = [], categories = [], offers = [] }) {
  const crumbs = [
    { name: 'الرئيسية', path: '/' },
    { name: 'المنتجات والأسعار', path: '/products' },
  ];

  const todayIso = getTodayIsoEgypt();
  const activeOfferByProduct = new Map();
  for (const offer of offers) {
    if (offer.linkedProductId && computeOfferStatus(offer, todayIso) === 'active') {
      activeOfferByProduct.set(offer.linkedProductId, offer);
    }
  }

  const catNameMap = new Map(categories.map((c) => [c.id, c.name]));
  const visibleProducts = products
    .filter((p) => p.status !== 'hidden')
    .sort((a, b) => {
      const rank = { available: 0, paused: 1, out_of_stock: 2 };
      return (rank[a.status] ?? 0) - (rank[b.status] ?? 0);
    });

  const catTabsHtml = categories
    .filter((c) => c.id !== 'wholesale-retail')
    .map(
      (c) => `<button type="button" class="filter-tab" role="tab" aria-selected="false" data-cat-filter="${escapeHtml(c.id)}">
        ${escapeHtml(c.name)}
      </button>`
    )
    .join('\n            ');

  const initialCardsHtml = visibleProducts
    .map((p) => {
      const linkedOffer = activeOfferByProduct.get(p.id);
      const isOut = p.status === 'out_of_stock';
      const isPaused = p.status === 'paused';
      const effectivePrice =
        !isOut && !isPaused && linkedOffer && linkedOffer.offerPrice !== null && linkedOffer.offerPrice !== undefined
          ? Number(linkedOffer.offerPrice)
          : Number(p.price);
      const hasDiscount =
        !isOut &&
        !isPaused &&
        linkedOffer &&
        linkedOffer.offerPrice !== null &&
        linkedOffer.offerPrice !== undefined &&
        Number(linkedOffer.offerPrice) < Number(p.price);

      const badgeHtml = isOut
        ? '<span class="status-badge badge-ended">نفذت الكمية مؤقتًا</span>'
        : isPaused
          ? '<span class="status-badge badge-upcoming">جاري تحديث السعر</span>'
          : linkedOffer
            ? '<span class="status-badge badge-active">عليه عرض الآن</span>'
            : '<span class="status-badge badge-active">متوفر</span>';

      return `<article class="product-card is-${escapeHtml(p.status)}" data-product-id="${escapeHtml(p.id)}">
        <div class="product-media${p.image ? '' : ' product-media-placeholder'}">
          <img
            src="${escapeHtml(p.image || SITE.images.logoSmall)}"
            alt="${escapeHtml(p.name)} — ${escapeHtml(SITE.name)}"
            width="${p.image ? '480' : '96'}"
            height="${p.image ? '340' : '96'}"
            loading="lazy"
            decoding="async"
          >
          ${badgeHtml}
        </div>
        <div class="product-body">
          <span class="product-cat-label">${escapeHtml(catNameMap.get(p.categoryId) || 'منتجات الجلاء')}</span>
          <h3 class="product-title">${escapeHtml(p.name)}</h3>
          ${p.description ? `<p class="product-desc">${escapeHtml(p.description)}</p>` : ''}
          <div class="product-price-row">
            ${
              isPaused
                ? '<span class="product-price-paused">جاري تحديث السعر...</span>'
                : `<div class="product-price-group">
                    ${hasDiscount ? `<span class="product-price-old">${Number(p.price)} ج.م</span>` : ''}
                    <strong class="product-price-now">${effectivePrice} ج.م</strong>
                    <span class="product-unit">/ ${escapeHtml(p.unit || 'كيلو')}</span>
                  </div>`
            }
          </div>
        </div>
      </article>`;
    })
    .join('\n          ');

  const content = `
    ${renderPageBanner({
      title: 'المنتجات والأسعار',
      subtitle: 'تصفح أسعار المكسرات، البقوليات والحبوب، التوابل المعلبة، والبقالة في مؤسسة الجلاء بكفر صقر — وجهّز ورقة مشترياتك قبل ما تشرفنا في الفرع.',
      crumbs,
    })}

    <section class="section" aria-labelledby="products-catalog-heading">
      <div class="container">
        <h2 id="products-catalog-heading" class="sr-only">قائمة المنتجات والأسعار</h2>

        <div class="products-toolbar surface-card">
          <div class="products-search-wrap">
            <label for="products-search" class="sr-only">ابحث عن منتج</label>
            <input
              type="search"
              id="products-search"
              class="products-search-input"
              placeholder="ابحث باسم المنتج (بحث ذكي بالكلمة الأقرب — مثلًا: كاجو، فستق، عدس، شاي...)"
              autocomplete="off"
            >
            <span class="products-count-pill" id="products-results-count">${visibleProducts.length} صنف</span>
          </div>

          <div class="products-controls-row">
            <div class="filter-tabs" role="tablist" aria-label="تصفية المنتجات حسب القسم" id="products-cat-tabs">
              <button type="button" class="filter-tab is-active" role="tab" aria-selected="true" data-cat-filter="all">
                الكل
              </button>
              ${catTabsHtml}
            </div>

            <div class="products-view-switches">
              <div class="segmented-control" role="group" aria-label="طريقة العرض">
                <button type="button" class="seg-btn is-active" data-view-mode="cards">بطاقات</button>
                <button type="button" class="seg-btn" data-view-mode="list">قائمة أسعار</button>
              </div>
              <label class="hide-oos-toggle">
                <input type="checkbox" id="products-hide-oos">
                <span>المتوفر فقط</span>
              </label>
            </div>
          </div>
        </div>

        <div class="products-grid" id="products-catalog-grid" data-products-grid>
          ${initialCardsHtml}
        </div>

        <div class="empty-state" id="products-empty-state"${visibleProducts.length === 0 ? '' : ' hidden'}>
          <p>جاري تجهيز وتحديث قائمة المنتجات والأسعار حاليًا — تواصل معنا أو شرّفنا في فرع كفر صقر لمعرفة أحدث الأسعار اليوم.</p>
          <button type="button" class="btn btn-outline" id="products-reset-filters">تحديث القائمة</button>
        </div>
      </div>
    </section>

    <section class="section section-papyrus" aria-labelledby="products-seo-guide">
      <div class="container">
        <div class="section-head">
          <span class="section-kicker">دليل الأصناف المتوفرة يوميًا في كفر صقر</span>
          <h2 id="products-seo-guide">مكسرات، بقوليات، توابل معلبة، وبقالة جملة وقطاعي في الشرقية</h2>
          <p class="section-subtitle">
            سواء بتدور على أسعار المكسرات المحمصة يوميًا في كفر صقر (كاجو، فستق، لوز، بندق، عين جمل)، أو أسعار البقوليات والحبوب المنقاة (عدس، فاصوليا، لوبيا، فول، أرز، دقيق)، أو التوابل المعلبة الأصلية، أو التمور وياميش رمضان ومستلزمات البقالة اليومية — هتلاقي كل ده طازج ومضمون داخل فرعنا بشارع الجلاء بجوار عمر أفندي.
          </p>
        </div>
      </div>
    </section>

    <section class="section section-tinted" aria-labelledby="products-store-note">
      <div class="container cta-box">
        <h2 id="products-store-note">البيع المباشر من داخل فرع مؤسسة الجلاء</h2>
        <p>الأسعار المعروضة للتسهيل عليكم وتجهيز قائمة مشترياتكم — الشراء مباشر من الفرع بـ ${escapeHtml(SITE.address.full)}.</p>
        <div class="cta-box-actions">
          <a class="btn btn-call" href="${SITE.contact.telHref}">${icon('phone')}<span>اتصال: <bdi>${SITE.contact.phoneDisplay}</bdi></span></a>
          <a class="btn btn-primary" href="/offers">تصفح العروض الحالية ${icon('arrowLeft')}</a>
          <a class="btn btn-outline" href="/contact">${icon('location')}<span>العنوان والخريطة</span></a>
        </div>
      </div>
    </section>

    <!-- Sticky Shopping List Bar (Calculator only — no online ordering) -->
    <div class="calc-bar" id="shopping-calc-bar" hidden>
      <div class="container calc-bar-inner">
        <div class="calc-bar-summary">
          <strong id="calc-bar-count">0 أصناف في ورقة مشترياتك</strong>
          <span>الإجمالي التقديري: <strong id="calc-bar-total">0 ج.م</strong></span>
        </div>
        <div class="calc-bar-actions">
          <button type="button" class="btn btn-gold btn-sm" id="calc-open-drawer-btn">عرض ورقة المشتريات</button>
          <button type="button" class="btn btn-dark-ghost btn-sm" id="calc-clear-quick-btn">مسح</button>
        </div>
      </div>
    </div>

    <!-- Shopping List Drawer Modal -->
    <div class="calc-modal-backdrop" id="shopping-calc-modal" hidden>
      <div class="calc-modal" role="dialog" aria-modal="true" aria-labelledby="calc-modal-title">
        <div class="calc-modal-head">
          <div>
            <h2 id="calc-modal-title">ورقة مشترياتك قبل ما تنزل الفرع</h2>
            <p class="calc-modal-sub">حاسبة تقديرية لتنظيم طلباتك — الشراء مباشرة من فرع مؤسسة الجلاء بكفر صقر.</p>
          </div>
          <button type="button" class="calc-close-btn" id="calc-close-modal-btn" aria-label="إغلاق">×</button>
        </div>
        <div class="calc-modal-items" id="calc-modal-items"></div>
        <div class="calc-modal-footer">
          <div class="calc-total-line">
            <span>الإجمالي التقديري:</span>
            <strong id="calc-modal-total">0 ج.م</strong>
          </div>
          <div class="calc-modal-actions">
            <button type="button" class="btn btn-primary" id="calc-print-btn">🖨️ طباعة الورقة</button>
            <button type="button" class="btn btn-gold" id="calc-copy-btn">نسخ ورقة المشتريات</button>
            <button type="button" class="btn btn-outline" id="calc-clear-btn">تفريغ القائمة</button>
          </div>
          <p class="calc-copy-feedback" id="calc-copy-feedback" hidden></p>
        </div>
      </div>
    </div>

    <!-- Dedicated Print-Only Shopping Sheet (zero popup blockers, clean on PC & mobile) -->
    <section id="shopping-calc-print-sheet" class="calc-print-sheet" aria-hidden="true"></section>
  `;

  return renderLayout({
    title: `أسعار المكسرات والبقوليات والبقالة في كفر صقر | منتجات ${SITE.name}`,
    description:
      'تعرّف على أحدث أسعار المكسرات (كاجو، فستق، لوز، بندق)، البقوليات والحبوب (عدس، فول، فاصوليا، أرز)، التوابل المعلبة، والتمور والبقالة في كفر صقر، الشرقية — مؤسسة الجلاء (مقلة وبقالة الجلاء).',
    routePath: '/products',
    activeKey: 'products',
    content,
    extraSchemas: [buildBreadcrumbSchema(crumbs)],
    pageScripts: ['/assets/js/arabic-search.js', '/assets/js/products.js'],
  });
}
