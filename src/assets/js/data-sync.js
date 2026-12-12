/**
 * مزامنة مباشرة لبيانات الأقسام، الأسئلة الشائعة، الإعدادات، وبيانات المطور من Cloudflare D1
 * تظل الصفحة تعمل بكامل محتواها الثابت للـ SEO في حالة عدم وجود جافاسكريبت أو انقطاع الاتصال.
 */
(function () {
  const config = window.ALGALAA_CONFIG || {};

  // 1. Sync FAQ items (including edits to question/answer)
  const faqList = document.querySelector('[data-faq-list]');
  if (faqList) {
    const faqEndpoint = (config.endpoints && config.endpoints.faq) || '/data/faq.json';
    fetch(faqEndpoint, { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (payload) {
        if (!payload || !Array.isArray(payload.items)) return;

        const fragment = document.createDocumentFragment();
        payload.items.forEach(function (item, idx) {
          const isFirst = idx === 0;
          const panelId = 'faq-panel-' + (item.id || idx);
          const article = document.createElement('article');
          article.className = 'faq-item' + (isFirst ? ' is-open' : '');
          article.id = 'faq-' + (item.id || idx);
          article.setAttribute('data-faq-id', item.id || '');

          const q = document.createElement('h3');
          q.className = 'faq-question';

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'faq-trigger';
          btn.setAttribute('aria-expanded', String(isFirst));
          btn.setAttribute('aria-controls', panelId);

          const labelSpan = document.createElement('span');
          labelSpan.textContent = item.question || '';
          const iconSpan = document.createElement('span');
          iconSpan.className = 'faq-toggle-icon';
          iconSpan.setAttribute('aria-hidden', 'true');
          iconSpan.textContent = isFirst ? '−' : '+';

          btn.appendChild(labelSpan);
          btn.appendChild(iconSpan);
          q.appendChild(btn);

          const panel = document.createElement('div');
          panel.id = panelId;
          panel.className = 'faq-panel';
          panel.hidden = !isFirst;

          const a = document.createElement('p');
          a.textContent = item.answer || '';
          panel.appendChild(a);

          article.appendChild(q);
          article.appendChild(panel);
          fragment.appendChild(article);
        });

        faqList.innerHTML = '';
        faqList.appendChild(fragment);
      })
      .catch(function () {});
  }

  // 2. Sync Categories on both Home and Categories pages
  const catList = document.querySelector('[data-categories-list]');
  if (catList) {
    const isHome = document.body.getAttribute('data-page') === 'home';
    const catEndpoint =
      (config.endpoints && config.endpoints.categories) || '/data/categories.json';
    fetch(catEndpoint, { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (payload) {
        if (!payload || !Array.isArray(payload.items)) return;

        const existingMap = {};
        Array.from(catList.querySelectorAll('[data-category-id]')).forEach(function (el) {
          existingMap[el.getAttribute('data-category-id')] = el;
        });

        const fragment = document.createDocumentFragment();
        payload.items.forEach(function (item) {
          const prev = existingMap[item.id || ''];
          if (prev) {
            const titleEl = prev.querySelector('.category-title');
            const descEl = prev.querySelector('.category-desc');
            if (titleEl) titleEl.textContent = item.name || '';
            if (descEl) descEl.textContent = item.description || '';
            fragment.appendChild(prev);
            return;
          }

          const article = document.createElement('article');
          article.className = 'category-card';
          article.id = 'cat-' + (item.id || '');
          article.setAttribute('data-category-id', item.id || '');

          const head = document.createElement('div');
          head.className = 'category-card-head';

          const title = document.createElement('h3');
          title.className = 'category-title';
          title.textContent = item.name || '';
          head.appendChild(title);

          const desc = document.createElement('p');
          desc.className = 'category-desc';
          desc.textContent = item.description || '';

          article.appendChild(head);
          article.appendChild(desc);

          if (isHome) {
            const link = document.createElement('a');
            link.className = 'category-link';
            link.href = '/categories#cat-' + (item.id || '');
            link.textContent = 'تفاصيل القسم';
            article.appendChild(link);
          }

          fragment.appendChild(article);
        });

        catList.innerHTML = '';
        catList.appendChild(fragment);
      })
      .catch(function () {});
  }

  // 3. Sync Site Settings (hours, phone, whatsapp, address, maps, social links)
  function normalizeEgyptIntl(num) {
    const d = String(num || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.startsWith('00')) return d.slice(2);
    if (d.startsWith('20')) return d;
    if (d.startsWith('0')) return '2' + d;
    return d;
  }

  fetch('/data/settings.json', { cache: 'no-store', headers: { Accept: 'application/json' } })
    .then(function (res) {
      return res.ok ? res.json() : null;
    })
    .then(function (s) {
      if (!s || typeof s !== 'object') return;

      if (s.phoneDisplay) {
        const callIntl = normalizeEgyptIntl(s.phoneDisplay);
        const telHref = callIntl ? 'tel:+' + callIntl : 'tel:' + s.phoneDisplay;
        document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
          a.href = telHref;
          const bdi = a.querySelector('bdi');
          if (bdi) bdi.textContent = s.phoneDisplay;
        });
        document.querySelectorAll('.contact-highlight bdi').forEach(function (bdi) {
          bdi.textContent = s.phoneDisplay;
        });
      }

      if (s.whatsappNumber) {
        const waClean = normalizeEgyptIntl(s.whatsappNumber);
        if (waClean) {
          document.querySelectorAll('a[href^="https://wa.me/"]').forEach(function (a) {
            a.href = 'https://wa.me/' + waClean;
          });
        }
      }

      if (s.addressFull) {
        const footerAddr = document.querySelector('.footer-contact-list li:first-child span');
        if (footerAddr) footerAddr.textContent = s.addressFull;
        const mapCaption = document.querySelector('.map-caption');
        if (mapCaption) mapCaption.textContent = s.addressFull;
      }

      if (s.mapsUrl) {
        document.querySelectorAll('a[href*="google.com/maps"]').forEach(function (a) {
          a.href = s.mapsUrl;
        });
      }

      if (Array.isArray(s.openingHoursDisplay) && s.openingHoursDisplay.length > 0) {
        document.querySelectorAll('.footer-hours, .hours-list').forEach(function (hoursUl) {
          if (hoursUl.closest('.info-card') && hoursUl.querySelector('a[href^="tel:"]')) return;
          hoursUl.innerHTML = '';
          s.openingHoursDisplay.forEach(function (row) {
            const li = document.createElement('li');
            const sp = document.createElement('span');
            sp.textContent = row.days || '';
            const st = document.createElement('strong');
            st.textContent = row.hours || '';
            li.appendChild(sp);
            li.appendChild(st);
            hoursUl.appendChild(li);
          });
        });
      }
    })
    .catch(function () {});

  // 4. Sync Developer Credit (Hook Media name & Facebook link from /dev-hookmedia)
  fetch('/data/developer.json', { cache: 'no-store', headers: { Accept: 'application/json' } })
    .then(function (res) {
      return res.ok ? res.json() : null;
    })
    .then(function (dev) {
      if (!dev || typeof dev !== 'object') return;
      const el = document.querySelector('a.dev-brand');
      if (!el) return;
      if (dev.facebookHref) el.href = dev.facebookHref;
      const strong = el.querySelector('strong');
      if (strong && dev.name) strong.textContent = dev.name;
      const ar = el.querySelector('.dev-brand-ar');
      if (ar && dev.arabicName) ar.textContent = '(' + dev.arabicName + ')';
    })
    .catch(function () {});
})();
