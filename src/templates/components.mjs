import { SITE } from '../config/site.mjs';
import { escapeHtml } from './seo.mjs';
import { icon } from './icons.mjs';

export const OFFER_STATUS_META = {
  active: { label: 'شغال', className: 'badge-active' },
  upcoming: { label: 'قريبًا', className: 'badge-upcoming' },
  ended: { label: 'خلص', className: 'badge-ended' },
};

export function getTodayIsoEgypt() {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

export function computeOfferStatus(offer, todayIso = getTodayIsoEgypt()) {
  // Manual early end (e.g. sold out before endsAt) ALWAYS overrides dates
  if (offer.status === 'ended' || offer.soldOut === true) {
    return 'ended';
  }
  if (offer.startsAt && todayIso < offer.startsAt) {
    return 'upcoming';
  }
  if (offer.endsAt && todayIso > offer.endsAt) {
    return 'ended';
  }
  if (offer.status && OFFER_STATUS_META[offer.status]) {
    return offer.status;
  }
  return 'active';
}

export function formatArabicDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function renderCategoryCard(item, { headingTag = 'h3', showLink = false } = {}) {
  const safeId = escapeHtml(item.id);
  const safeName = escapeHtml(item.name);
  const safeDesc = escapeHtml(item.description);
  const targetHref =
    item.id === 'wholesale-retail' ? '/products' : `/products?category=${encodeURIComponent(item.id)}`;

  return `<article class="category-card" id="cat-${safeId}" data-category-id="${safeId}">
  <div class="category-card-head">
    <span class="category-icon" aria-hidden="true">${icon(item.icon)}</span>
    <${headingTag} class="category-title">${safeName}</${headingTag}>
  </div>
  <p class="category-desc">${safeDesc}</p>
  <div class="category-actions">
    <a class="text-link" href="${targetHref}" data-category-products-link>تصفح المنتجات والأسعار ${icon('arrowLeft')}</a>
  </div>
</article>`;
}

export function renderOfferCard(offer, { headingTag = 'h3', todayIso = getTodayIsoEgypt() } = {}) {
  const status = computeOfferStatus(offer, todayIso);
  const meta = OFFER_STATUS_META[status] || OFFER_STATUS_META.active;
  const safeId = escapeHtml(offer.id);
  const safeTitle = escapeHtml(offer.title);
  const safeDesc = escapeHtml(offer.description);
  const startLabel = formatArabicDate(offer.startsAt);
  const endLabel = formatArabicDate(offer.endsAt);

  const isSoldOut = offer.soldOut === true || offer.endedReason === 'sold_out';
  const badgeLabel = status === 'ended' && isSoldOut ? 'خلص (نفذت الكمية)' : meta.label;
  const availabilityNote =
    status === 'ended'
      ? isSoldOut
        ? 'نفذت الكمية'
        : 'انتهت مدة العرض'
      : status === 'upcoming'
        ? 'يبدأ قريبًا في الفرع'
        : offer.untilStockLasts
          ? 'متوفر حتى نفاذ الكمية'
          : 'متوفر في الفرع';

  let dateLineHtml = '';
  if (offer.startsAt && offer.endsAt) {
    dateLineHtml = `من <time datetime="${escapeHtml(offer.startsAt)}">${escapeHtml(startLabel)}</time> إلى <time datetime="${escapeHtml(offer.endsAt)}">${escapeHtml(endLabel)}</time>${offer.untilStockLasts ? ' أو حتى نفاذ الكمية' : ''}`;
  } else if (offer.startsAt) {
    dateLineHtml = `يبدأ <time datetime="${escapeHtml(offer.startsAt)}">${escapeHtml(startLabel)}</time> — حتى نفاذ الكمية`;
  } else {
    dateLineHtml = 'ساري حتى نفاذ الكمية';
  }

  const imageMarkup = offer.image
    ? `<div class="offer-media">
        <img
          src="${escapeHtml(offer.image)}"
          alt="${safeTitle} — عرض من ${escapeHtml(SITE.name)}"
          width="640"
          height="480"
          loading="lazy"
          decoding="async"
        >
        <span class="status-badge ${meta.className}" data-offer-badge>${badgeLabel}</span>
      </div>`
    : `<div class="offer-media offer-media-placeholder">
        <img
          src="${SITE.images.logoSmall}"
          alt="لوجو ${escapeHtml(SITE.name)}"
          width="96"
          height="96"
          loading="lazy"
          decoding="async"
        >
        <span class="status-badge ${meta.className}" data-offer-badge>${badgeLabel}</span>
      </div>`;

  return `<article
  class="offer-card is-${status}"
  data-offer-id="${safeId}"
  data-starts-at="${escapeHtml(offer.startsAt || '')}"
  data-ends-at="${escapeHtml(offer.endsAt || '')}"
  data-manual-ended="${offer.status === 'ended' || isSoldOut ? 'true' : 'false'}"
  data-sold-out="${isSoldOut ? 'true' : 'false'}"
  data-status="${status}"
>
  ${imageMarkup}
  <div class="offer-body">
    <div class="offer-dates">
      ${icon('calendar')}
      <span>${dateLineHtml}</span>
    </div>
    <${headingTag} class="offer-title">${safeTitle}</${headingTag}>
    <p class="offer-desc">${safeDesc}</p>
    <div class="offer-footer">
      ${
        offer.price
          ? `<span class="offer-price">${icon('tag')}<span>${escapeHtml(offer.price)}</span></span>`
          : `<span class="offer-price offer-price-muted">${status === 'ended' ? 'انتهت مدة العرض' : 'متوفر داخل الفرع'}</span>`
      }
      <span class="offer-ended-note">${availabilityNote}</span>
    </div>
  </div>
</article>`;
}

export function renderBreadcrumb(crumbs) {
  const items = crumbs
    .map((crumb, idx) => {
      const isLast = idx === crumbs.length - 1;
      if (isLast) {
        return `<li aria-current="page">${escapeHtml(crumb.name)}</li>`;
      }
      return `<li><a href="${crumb.path}">${escapeHtml(crumb.name)}</a></li>`;
    })
    .join('');

  return `<nav class="breadcrumb" aria-label="مسار التنقل">
  <ol>${items}</ol>
</nav>`;
}

export function renderPageBanner({ title, subtitle, crumbs }) {
  return `<section class="page-banner">
  <div class="container">
    ${renderBreadcrumb(crumbs)}
    <h1>${escapeHtml(title)}</h1>
    <p class="page-banner-lead">${escapeHtml(subtitle)}</p>
    <div class="pharaonic-divider" aria-hidden="true">${icon('pharaonicDivider')}</div>
  </div>
</section>`;
}

export function renderComplaintsFormCard({ formId = 'complaints-form' } = {}) {
  const branches = SITE.branches && SITE.branches.length > 1 ? SITE.branches : [];
  const branchFieldHtml =
    branches.length > 1
      ? `<div class="form-field">
      <label for="${escapeHtml(formId)}-branch">الفرع <span class="required-mark" aria-hidden="true">*</span></label>
      <select id="${escapeHtml(formId)}-branch" name="branch" required>
        <option value="">اختر الفرع...</option>
        ${branches
          .map((b) => `<option value="${escapeHtml(b.name)}">${escapeHtml(b.name)} — ${escapeHtml(b.address)}</option>`)
          .join('\n        ')}
      </select>
    </div>`
      : '';

  return `<div class="surface-card complaints-card">
  <form id="${escapeHtml(formId)}" class="complaints-form" data-complaints-form action="${SITE.endpoints.complaints}" method="post" novalidate>
    <div class="form-field">
      <label for="${escapeHtml(formId)}-name">الاسم <span class="required-mark" aria-hidden="true">*</span></label>
      <input
        type="text"
        id="${escapeHtml(formId)}-name"
        name="name"
        autocomplete="name"
        required
        minlength="2"
        maxlength="100"
        placeholder="مثال: أحمد محمد"
      >
    </div>

    <div class="form-field">
      <label for="${escapeHtml(formId)}-phone">رقم الموبايل <span class="required-mark" aria-hidden="true">*</span></label>
      <input
        type="tel"
        id="${escapeHtml(formId)}-phone"
        name="phone"
        autocomplete="tel"
        dir="ltr"
        inputmode="tel"
        required
        placeholder="010XXXXXXXX"
      >
    </div>

    ${branchFieldHtml}

    <div class="form-field">
      <label for="${escapeHtml(formId)}-message">نص الشكوى <span class="required-mark" aria-hidden="true">*</span></label>
      <textarea
        id="${escapeHtml(formId)}-message"
        name="message"
        rows="5"
        required
        minlength="8"
        maxlength="1500"
        placeholder="اكتب تفاصيل الشكوى أو الملاحظة..."
      ></textarea>
    </div>

    <div class="form-field">
      <label for="${escapeHtml(formId)}-photos">
        إرفاق صور (اختياري — حتى 10 صور مثل الفاتورة أو المنتج)
        <span class="upload-counter" data-photos-counter>0 / 10</span>
      </label>
      <input
        type="file"
        id="${escapeHtml(formId)}-photos"
        name="photos"
        accept="image/*"
        multiple
        data-photos-input
      >
      <div class="upload-previews" data-photos-preview hidden></div>
    </div>

    <div class="form-feedback" data-complaint-feedback role="status" aria-live="polite" hidden></div>

    <button type="submit" class="btn btn-primary btn-lg" data-complaint-submit>
      إرسال الشكوى للإدارة
    </button>
    <p class="form-note">تصل شكوتك مباشرة إلى لوحة تحكم إدارة ${escapeHtml(SITE.name)} للمراجعة والمتابعة.</p>
  </form>
</div>`;
}
