import { SITE } from '../config/site.mjs';
import { escapeHtml, buildBreadcrumbSchema, buildFaqSchema } from '../templates/seo.mjs';
import { icon } from '../templates/icons.mjs';
import { renderPageBanner } from '../templates/components.mjs';
import { renderLayout } from '../templates/layout.mjs';

export function renderFaqPage({ items }) {
  const crumbs = [
    { name: 'الرئيسية', path: '/' },
    { name: 'الأسئلة الشائعة', path: '/faq' },
  ];

  const faqHtml = items
    .map((item, idx) => {
      const isFirst = idx === 0;
      const panelId = `faq-panel-${escapeHtml(item.id || String(idx))}`;
      return `<article class="faq-item${isFirst ? ' is-open' : ''}" id="faq-${escapeHtml(item.id)}" data-faq-id="${escapeHtml(item.id)}">
  <h3 class="faq-question">
    <button
      type="button"
      class="faq-trigger"
      aria-expanded="${isFirst ? 'true' : 'false'}"
      aria-controls="${panelId}"
    >
      <span>${escapeHtml(item.question)}</span>
      <span class="faq-toggle-icon" aria-hidden="true">${isFirst ? '−' : '+'}</span>
    </button>
  </h3>
  <div id="${panelId}" class="faq-panel"${isFirst ? '' : ' data-collapsed-init'}>
    <p>${escapeHtml(item.answer)}</p>
  </div>
</article>`;
    })
    .join('\n');

  const content = `
    ${renderPageBanner({
      title: 'الأسئلة الشائعة',
      subtitle: SITE.copy.faqDescription,
      crumbs,
    })}

    <section class="section" aria-labelledby="faq-list-heading">
      <div class="container container-narrow">
        <div class="section-head">
          <h2 id="faq-list-heading">إجابات واضحة لأكثر أسئلة عملائنا</h2>
        </div>

        <div class="faq-list" data-faq-list>
          ${faqHtml}
        </div>
      </div>
    </section>

    <section class="section section-tinted" aria-labelledby="faq-more-heading">
      <div class="container cta-box">
        <h2 id="faq-more-heading">محتاج تفاصيل أكتر؟</h2>
        <p>شرّفنا في فرعنا بكفر صقر أو اتصل بينا مباشرة على تليفون المحل.</p>
        <div class="cta-box-actions">
          <a class="btn btn-call" href="${SITE.contact.telHref}">${icon('phone')}<span>اتصل: <bdi>${SITE.contact.phoneDisplay}</bdi></span></a>
          <a class="btn btn-primary" href="/contact">${icon('location')}<span>العنوان ومواعيد العمل</span></a>
        </div>
      </div>
    </section>
  `;

  return renderLayout({
    title: `الأسئلة الشائعة | ${SITE.name} - كفر صقر، الشرقية`,
    description: SITE.copy.faqDescription,
    routePath: '/faq',
    activeKey: 'faq',
    content,
    extraSchemas: [buildBreadcrumbSchema(crumbs), buildFaqSchema(items)],
    pageScripts: ['/assets/js/data-sync.js'],
  });
}
