import { SITE } from '../config/site.mjs';
import { icon } from '../templates/icons.mjs';
import { renderLayout } from '../templates/layout.mjs';

export function renderNotFoundPage() {
  const content = `
    <section class="section not-found-section">
      <div class="container container-narrow not-found-box">
        <img
          src="${SITE.images.logoSmall}"
          alt="شعار ${SITE.name}"
          width="96"
          height="96"
          decoding="async"
        >
        <p class="not-found-code">404</p>
        <h1>الصفحة غير موجودة</h1>
        <p>الرابط اللي فتحته غير متاح أو تم نقله. تقدر ترجع للصفحة الرئيسية أو تتصفح العروض والأقسام من هنا.</p>
        <div class="cta-box-actions">
          <a class="btn btn-primary" href="/">العودة للرئيسية</a>
          <a class="btn btn-outline" href="/offers">تصفح العروض</a>
          <a class="btn btn-whatsapp" href="${SITE.contact.whatsappHref}" target="_blank" rel="noopener noreferrer">
            ${icon('whatsapp')}
            <span>تواصل معنا</span>
          </a>
        </div>
      </div>
    </section>
  `;

  return renderLayout({
    title: `الصفحة غير موجودة | ${SITE.name}`,
    description: `الصفحة المطلوبة غير موجودة على موقع ${SITE.name}.`,
    routePath: '/404',
    activeKey: '',
    content,
    noindex: true,
  });
}
