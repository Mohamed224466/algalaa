import { SITE } from '../config/site.mjs';
import { escapeHtml, buildBreadcrumbSchema } from '../templates/seo.mjs';
import { icon } from '../templates/icons.mjs';
import { renderPageBanner } from '../templates/components.mjs';
import { renderLayout } from '../templates/layout.mjs';

export function renderContactPage() {
  const crumbs = [
    { name: 'الرئيسية', path: '/' },
    { name: 'اتصل بنا', path: '/contact' },
  ];

  const hoursRows = SITE.openingHours.display
    .map(
      (row) =>
        `<li><span>${escapeHtml(row.days)}</span><strong>${escapeHtml(row.hours)}</strong></li>`
    )
    .join('\n');

  const branches = SITE.branches && SITE.branches.length > 0 ? SITE.branches : [];
  const addressCardsHtml =
    branches.length > 1
      ? `<article class="info-card">
            <h3>${icon('location')} فروع مؤسسة الجلاء (${branches.length})</h3>
            <ul class="hours-list">
              ${branches
                .map(
                  (b) => `<li style="flex-direction:column;align-items:flex-start;gap:0.25rem">
                  <strong>${escapeHtml(b.name)}</strong>
                  <span style="color:var(--ink-muted)">${escapeHtml(b.address)}</span>
                  <div style="display:flex;flex-wrap:wrap;gap:0.65rem;font-size:0.86rem">
                    ${b.phone ? `<a href="tel:${escapeHtml(b.phone)}">تليفون: <bdi>${escapeHtml(b.phone)}</bdi></a>` : ''}
                    ${b.mapsUrl ? `<a href="${escapeHtml(b.mapsUrl)}" target="_blank" rel="noopener noreferrer">الموقع على الخريطة</a>` : ''}
                  </div>
                </li>`
                )
                .join('\n')}
            </ul>
          </article>`
      : `<article class="info-card">
            <h3>${icon('location')} العنوان</h3>
            <p class="contact-highlight">${escapeHtml(SITE.address.full)}</p>
            <a class="btn btn-outline btn-sm" href="${SITE.address.mapsUrl}" data-maps-link target="_blank" rel="noopener noreferrer">
              افتح الاتجاهات على خرائط جوجل ${icon('arrowLeft')}
            </a>
          </article>`;

  const content = `
    ${renderPageBanner({
      title: 'اتصل بمؤسسة الجلاء',
      subtitle: 'زورنا في فرعنا بكفر صقر أو تواصل معنا مباشرة عبر التليفون، واتساب، أو صفحتنا على فيسبوك.',
      crumbs,
    })}

    <section class="section" aria-labelledby="contact-channels-heading">
      <div class="container contact-layout">
        <div class="contact-cards-stack">
          <h2 id="contact-channels-heading" class="sr-only">قنوات التواصل والعنوان</h2>

          ${addressCardsHtml}

          <article class="info-card">
            <h3>${icon('phone')} التليفون وواتساب</h3>
            <p class="contact-highlight"><bdi>${SITE.contact.phoneDisplay}</bdi></p>
            <div class="contact-btn-row">
              <a class="btn btn-call" href="${SITE.contact.telHref}">
                ${icon('phone')}
                <span>اتصال مباشر</span>
              </a>
              <a class="btn btn-whatsapp" href="${SITE.contact.whatsappHref}" target="_blank" rel="noopener noreferrer">
                ${icon('whatsapp')}
                <span>مراسلة واتساب</span>
              </a>
            </div>
          </article>

          <article class="info-card">
            <h3>${icon('link')} صفحاتنا على السوشيال ميديا</h3>
            <p>تابع أحدث الأخبار والعروض الموسمية على صفحاتنا الرسمية.</p>
            <div class="contact-btn-row">
              ${(SITE.contact.socialLinks || [])
                .map(
                  (link) => `<a class="btn btn-facebook btn-sm" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">
                ${icon(link.platform || 'link')}
                <span>${escapeHtml(link.label)}</span>
              </a>`
                )
                .join('\n              ')}
            </div>
          </article>

          <article class="info-card">
            <h3>${icon('clock')} مواعيد العمل</h3>
            <ul class="hours-list">
              ${hoursRows}
            </ul>
          </article>
        </div>

        <div class="map-column">
          <div class="map-card">
            <h2>موقع مؤسسة الجلاء على الخريطة</h2>
            <p class="map-caption">${escapeHtml(SITE.address.full)}</p>
            <div class="map-frame-wrap">
              <iframe
                title="خريطة موقع مؤسسة الجلاء - شارع الجلاء بجوار عمر أفندي، كفر صقر، الشرقية"
                src="${SITE.address.mapsEmbedUrl}"
                data-maps-embed
                width="600"
                height="450"
                loading="lazy"
                referrerpolicy="no-referrer-when-downgrade"
                allowfullscreen
              ></iframe>
            </div>
            <div class="map-actions">
              <a class="btn btn-primary" href="${SITE.address.mapsUrl}" data-maps-link target="_blank" rel="noopener noreferrer">
                ${icon('location')}
                <span>فتح في خرائط جوجل</span>
              </a>
              <a class="btn btn-outline" href="/complaints">تقديم شكوى للإدارة</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;

  return renderLayout({
    title: `اتصل بنا | ${SITE.name} (مقلة وبقالة الجلاء) - كفر صقر، الشرقية`,
    description: `عنوان مؤسسة الجلاء (مقلة الجلاء وبقالة الجلاء) في الشرقية - كفر صقر - شارع الجلاء بجوار عمر أفندي، رقم التليفون وواتساب ${SITE.contact.phoneDisplay}، خريطة الموقع ومواعيد العمل.`,
    routePath: '/contact',
    activeKey: 'contact',
    content,
    extraSchemas: [buildBreadcrumbSchema(crumbs)],
  });
}
