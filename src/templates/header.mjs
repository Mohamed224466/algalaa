import { SITE } from '../config/site.mjs';
import { escapeHtml } from './seo.mjs';
import { icon } from './icons.mjs';

export function renderHeader(activeKey) {
  const navLinks = SITE.nav
    .map((item) => {
      const isCurrent = item.key === activeKey;
      return `<li><a href="${item.href}" class="nav-link${isCurrent ? ' is-active' : ''}"${isCurrent ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a></li>`;
    })
    .join('\n          ');

  return `<a class="skip-link" href="#main-content">انتقل إلى المحتوى الرئيسي</a>

<header class="site-header">
  <div class="header-top-strip">
    <div class="container header-top-inner">
      <p class="header-top-info">
        <span class="strip-year">${escapeHtml(SITE.foundedLabel)}</span>
        <span class="strip-sep" aria-hidden="true">•</span>
        <span>${escapeHtml(SITE.address.full)}</span>
      </p>
      <div class="header-top-cta">
        <a class="strip-link strip-call" href="${SITE.contact.telHref}" aria-label="اتصال مباشر على ${SITE.contact.phoneDisplay}">
          ${icon('phone')}
          <span>اتصال: <bdi>${SITE.contact.phoneDisplay}</bdi></span>
        </a>
        <a class="strip-link strip-wa" href="${SITE.contact.whatsappHref}" target="_blank" rel="noopener noreferrer" aria-label="واتساب مؤسسة الجلاء">
          ${icon('whatsapp')}
          <span>واتساب</span>
        </a>
      </div>
    </div>
  </div>

  <div class="header-main">
    <div class="container header-inner">
      <a class="brand-link" href="/" aria-label="${escapeHtml(SITE.name)} - الصفحة الرئيسية">
        <img
          src="${SITE.images.logoSmall}"
          alt="لوجو ${escapeHtml(SITE.name)}"
          width="48"
          height="48"
          class="brand-logo"
          decoding="async"
        >
        <span class="brand-text">
          <span class="brand-name">${escapeHtml(SITE.name)}</span>
          <span class="brand-tagline">${escapeHtml(SITE.tagline)}</span>
        </span>
      </a>

      <nav id="primary-nav" class="site-nav" aria-label="التنقل الرئيسي">
        <ul class="nav-list">
          ${navLinks}
        </ul>
      </nav>

      <div class="header-actions">
        <a class="btn btn-call btn-sm header-desktop-call" href="${SITE.contact.telHref}">
          ${icon('phone')}
          <span><bdi>${SITE.contact.phoneDisplay}</bdi></span>
        </a>
        <a class="btn btn-whatsapp btn-sm header-desktop-wa" href="${SITE.contact.whatsappHref}" target="_blank" rel="noopener noreferrer">
          ${icon('whatsapp')}
          <span>واتساب</span>
        </a>
        <button
          type="button"
          class="nav-toggle"
          aria-expanded="false"
          aria-controls="primary-nav"
          aria-label="فتح القائمة الرئيسية"
        >
          <span class="nav-toggle-open">${icon('menu')}</span>
          <span class="nav-toggle-close" hidden>${icon('close')}</span>
        </button>
      </div>
    </div>
  </div>
  <div class="temple-trim" aria-hidden="true"></div>
</header>`;
}
