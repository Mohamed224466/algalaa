import { SITE } from '../config/site.mjs';
import { escapeHtml } from './seo.mjs';
import { icon } from './icons.mjs';

export function renderFooter() {
  const year = new Date().getFullYear();

  const quickLinks = SITE.nav
    .map((item) => `<li><a href="${item.href}">${escapeHtml(item.label)}</a></li>`)
    .join('\n          ');

  const hoursList = SITE.openingHours.display
    .map(
      (row) =>
        `<li><span>${escapeHtml(row.days)}</span><strong>${escapeHtml(row.hours)}</strong></li>`
    )
    .join('\n          ');

  return `<footer class="site-footer">
  <div class="temple-trim" aria-hidden="true"></div>
  <div class="container footer-grid">
    <div class="footer-brand">
      <a href="/" class="footer-logo-wrap">
        <img
          src="${SITE.images.logoSmall}"
          alt="لوجو ${escapeHtml(SITE.name)}"
          width="68"
          height="68"
          loading="lazy"
          decoding="async"
        >
        <div>
          <p class="footer-brand-name">${escapeHtml(SITE.name)}</p>
          <p class="footer-brand-slogan">${escapeHtml(SITE.tagline)} • ${escapeHtml(SITE.foundedLabel)}</p>
        </div>
      </a>
      <p class="footer-desc">${escapeHtml(SITE.copy.homeShortDescription)}</p>
      <div class="footer-social-row">
        <a class="btn btn-whatsapp btn-sm" href="${SITE.contact.whatsappHref}" target="_blank" rel="noopener noreferrer">
          ${icon('whatsapp')}
          <span>واتساب</span>
        </a>
        ${(SITE.contact.socialLinks || [])
          .map(
            (link) => `<a class="btn btn-outline-gold btn-sm" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">
          ${icon(link.platform || 'link')}
          <span>${escapeHtml(link.label)}</span>
        </a>`
          )
          .join('\n        ')}
      </div>
    </div>

    <div class="footer-col">
      <h2 class="footer-heading">روابط سريعة</h2>
      <ul class="footer-links">
          ${quickLinks}
      </ul>
    </div>

    <div class="footer-col">
      <h2 class="footer-heading">العنوان ومواعيد العمل</h2>
      <ul class="footer-contact-list">
        <li>
          ${icon('location')}
          <span>${escapeHtml(SITE.address.full)}</span>
        </li>
        <li>
          ${icon('phone')}
          <a href="${SITE.contact.telHref}"><bdi>${SITE.contact.phoneDisplay}</bdi></a>
        </li>
      </ul>
      <ul class="footer-hours">
          ${hoursList}
      </ul>
    </div>
  </div>

  <div class="footer-bottom">
    <div class="container footer-bottom-inner">
      <p>© ${year} ${escapeHtml(SITE.name)} — جميع الحقوق محفوظة.</p>
      <p class="footer-developer">
        <span>تصميم وتطوير</span>
        <a
          class="dev-brand"
          href="${SITE.developer.facebookHref}"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="صفحة ${escapeHtml(SITE.developer.name)} (${escapeHtml(SITE.developer.arabicName)}) على فيسبوك"
        >
          <svg class="dev-logo-mark" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
            <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" stroke="currentColor" stroke-width="1.8"/>
            <path d="M7.5 6.5v11M16.5 6.5v7.5a3 3 0 0 1-3 3h-1.5M7.5 12h9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <strong>${escapeHtml(SITE.developer.name)}</strong>
          <span class="dev-brand-ar">(${escapeHtml(SITE.developer.arabicName)})</span>
        </a>
      </p>
    </div>
  </div>
</footer>`;
}
