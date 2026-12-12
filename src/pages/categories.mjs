import { SITE } from '../config/site.mjs';
import { buildBreadcrumbSchema } from '../templates/seo.mjs';
import { icon } from '../templates/icons.mjs';
import { renderPageBanner, renderCategoryCard } from '../templates/components.mjs';
import { renderLayout } from '../templates/layout.mjs';

export function renderCategoriesPage({ categories }) {
  const crumbs = [
    { name: 'الرئيسية', path: '/' },
    { name: 'الأقسام', path: '/categories' },
  ];

  const categoriesHtml = categories
    .map((item) => renderCategoryCard(item, { headingTag: 'h3', showLink: false }))
    .join('\n');

  const content = `
    ${renderPageBanner({
      title: 'أقسام مؤسسة الجلاء',
      subtitle: 'تشكيلة شاملة من المكسرات، البقوليات والحبوب، التوابل المعلبة، المستلزمات الموسمية، وبقالة الجلاء — جملة وقطاعي منذ 1960.',
      crumbs,
    })}

    <section class="section" aria-labelledby="all-categories-heading">
      <div class="container">
        <div class="section-head">
          <h2 id="all-categories-heading">تعرّف على أقسامنا الرئيسية</h2>
          <p class="section-subtitle">اختر القسم اللي محتاجه وتواصل معنا مباشرة لمعرفة الأنواع والأسعار المتاحة اليوم.</p>
        </div>

        <div class="cards-grid cards-grid-3" data-categories-list>
          ${categoriesHtml}
        </div>
      </div>
    </section>

    <section class="section section-tinted" aria-labelledby="quality-pledge-heading">
      <div class="container pledge-grid">
        <div class="pledge-content">
          <h2 id="quality-pledge-heading">معايير الجودة في مؤسسة الجلاء</h2>
          <p>
            نلتزم في <strong>مقلة وبقالة الجلاء (مؤسسة الجلاء)</strong> منذ عام 1960 بتقديم منتجات نظيفة، طازجة، ومختارة من أفضل المصادر الموثوقة.
            في قسم <strong>التوابل</strong> نوفر حصريًا ماركات معلبة ومختومة لضمان أعلى مستوى من النظافة وثبات الطعم وتاريخ الصلاحية الواضح.
          </p>
          <p>
            سواء كنت بتجهز احتياجات بيتك بالقطاعي أو بتدور على مورد مضمون للجملة لمحلك أو مطعمك في كفر صقر والشرقية، هتلاقي عندنا السعر المناسب والالتزام الكامل.
          </p>
          <div class="pledge-actions">
            <a class="btn btn-primary" href="/offers">شوف العروض الحالية ${icon('arrowLeft')}</a>
            <a class="btn btn-outline" href="/contact">
              ${icon('location')}
              <span>العنوان ومواعيد العمل</span>
            </a>
          </div>
        </div>
        <div class="pledge-media">
          <img
            src="${SITE.images.spicesShowcase}"
            alt="منتجات التوابل المعلبة وبقالة الجلاء في كفر صقر"
            width="640"
            height="480"
            loading="lazy"
            decoding="async"
          >
        </div>
      </div>
    </section>
  `;

  return renderLayout({
    title: `أقسام ${SITE.name} (مقلة وبقالة الجلاء) | مكسرات وبقوليات وتوابل معلبة`,
    description:
      'تصفح أقسام مؤسسة الجلاء (مقلة الجلاء وبقالة الجلاء) في كفر صقر، الشرقية: مكسرات، بقوليات وحبوب، توابل ماركات معلبة، مستلزمات موسمية، وبيع جملة وقطاعي.',
    routePath: '/categories',
    activeKey: 'categories',
    content,
    extraSchemas: [buildBreadcrumbSchema(crumbs)],
    pageScripts: ['/assets/js/data-sync.js'],
  });
}
