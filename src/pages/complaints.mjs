import { SITE } from '../config/site.mjs';
import { buildBreadcrumbSchema } from '../templates/seo.mjs';
import { renderPageBanner, renderComplaintsFormCard } from '../templates/components.mjs';
import { renderLayout } from '../templates/layout.mjs';

export function renderComplaintsPage() {
  const crumbs = [
    { name: 'الرئيسية', path: '/' },
    { name: 'الشكاوى', path: '/complaints' },
  ];

  const content = `
    ${renderPageBanner({
      title: 'تقديم شكوى أو ملاحظة',
      subtitle: 'في مؤسسة الجلاء نعتز بثقتكم منذ 1960. شاركنا أي ملاحظة أو شكوى وهتوصل مباشرة إلى لوحة تحكم الإدارة للمتابعة.',
      crumbs,
    })}

    <section class="section" aria-labelledby="complaints-form-heading">
      <div class="container">
        <div class="section-head">
          <h2 id="complaints-form-heading">نموذج تسجيل الشكاوى للإدارة</h2>
          <p class="section-subtitle">اكتب بياناتك وتفاصيل الشكوى، وتُسجل فورًا في لوحة تحكم إدارة المحل برقم متابعة خاص.</p>
        </div>

        ${renderComplaintsFormCard({ formId: 'complaints-form' })}
      </div>
    </section>
  `;

  return renderLayout({
    title: `الشكاوى والمقترحات | ${SITE.name} - كفر صقر`,
    description:
      'سجّل شكوتك أو ملاحظتك لإدارة مؤسسة الجلاء في كفر صقر، الشرقية مباشرة عبر نموذج الشكاوى المربوط بلوحة تحكم الإدارة.',
    routePath: '/complaints',
    activeKey: 'complaints',
    content,
    extraSchemas: [buildBreadcrumbSchema(crumbs)],
    pageScripts: ['/assets/js/complaints.js'],
  });
}
