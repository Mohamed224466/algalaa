import { SITE } from '../config/site.mjs';
import { buildBreadcrumbSchema } from '../templates/seo.mjs';
import { icon } from '../templates/icons.mjs';
import {
  renderPageBanner,
  renderOfferCard,
  computeOfferStatus,
  getTodayIsoEgypt,
} from '../templates/components.mjs';
import { renderLayout } from '../templates/layout.mjs';

export function renderOffersPage({ offers }) {
  const todayIso = getTodayIsoEgypt();
  const counts = { all: offers.length, active: 0, upcoming: 0, ended: 0 };

  const sortedOffers = [...offers].sort((a, b) => {
    const rank = { active: 0, upcoming: 1, ended: 2 };
    return rank[computeOfferStatus(a, todayIso)] - rank[computeOfferStatus(b, todayIso)];
  });

  for (const offer of sortedOffers) {
    const st = computeOfferStatus(offer, todayIso);
    counts[st] = (counts[st] || 0) + 1;
  }

  const offersHtml = sortedOffers
    .map((offer) => renderOfferCard(offer, { headingTag: 'h3', todayIso }))
    .join('\n');

  const crumbs = [
    { name: 'الرئيسية', path: '/' },
    { name: 'العروض', path: '/offers' },
  ];

  const content = `
    ${renderPageBanner({
      title: 'عروض مؤسسة الجلاء',
      subtitle: SITE.copy.offersDescription,
      crumbs,
    })}

    <section class="section" aria-labelledby="offers-list-heading">
      <div class="container">
        <div class="offers-toolbar">
          <h2 id="offers-list-heading" class="offers-section-title">قائمة العروض المحدثة</h2>
          <div class="filter-tabs" role="tablist" aria-label="تصفية العروض حسب الحالة">
            <button type="button" class="filter-tab is-active" role="tab" aria-selected="true" data-filter="all">
              الكل <span class="tab-count" data-count="all">${counts.all}</span>
            </button>
            <button type="button" class="filter-tab" role="tab" aria-selected="false" data-filter="active">
              شغال <span class="tab-count" data-count="active">${counts.active}</span>
            </button>
            <button type="button" class="filter-tab" role="tab" aria-selected="false" data-filter="upcoming">
              قريبًا <span class="tab-count" data-count="upcoming">${counts.upcoming}</span>
            </button>
            <button type="button" class="filter-tab" role="tab" aria-selected="false" data-filter="ended">
              خلص <span class="tab-count" data-count="ended">${counts.ended}</span>
            </button>
          </div>
        </div>

        <div class="cards-grid cards-grid-3" data-offers-grid>
          ${offersHtml}
        </div>

        <div class="empty-state" data-offers-empty hidden>
          <p>لا توجد عروض في هذا التصنيف حاليًا. شرّفنا في فرع كفر صقر أو تابع العروض الشغالة.</p>
          <a class="btn btn-outline" href="/contact">
            ${icon('location')}
            <span>عنوان الفرع ومواعيد العمل</span>
          </a>
        </div>
      </div>
    </section>

    <section class="section section-tinted" aria-labelledby="offers-cta-heading">
      <div class="container cta-box">
        <h2 id="offers-cta-heading">جميع العروض متوفرة مباشرة داخل الفرع</h2>
        <p>شرّفنا في ${SITE.address.full} للاستفادة من العروض الحالية حتى نفاذ الكمية.</p>
        <div class="cta-box-actions">
          <a class="btn btn-call" href="${SITE.contact.telHref}">${icon('phone')}<span>اتصال: <bdi>${SITE.contact.phoneDisplay}</bdi></span></a>
          <a class="btn btn-primary" href="/contact">${icon('location')}<span>العنوان والخريطة</span></a>
          <a class="btn btn-outline" href="/categories">تصفح الأقسام</a>
        </div>
      </div>
    </section>
  `;

  return renderLayout({
    title: `عروض وتخفيضات المكسرات والبقالة في كفر صقر | عروض ${SITE.name}`,
    description: `${SITE.copy.offersDescription} تخفيضات على المكسرات، البقوليات والحبوب، التوابل المعلبة، والمواد الغذائية في كفر صقر والشرقية.`,
    routePath: '/offers',
    activeKey: 'offers',
    content,
    extraSchemas: [buildBreadcrumbSchema(crumbs)],
    pageScripts: ['/assets/js/offers.js'],
  });
}
