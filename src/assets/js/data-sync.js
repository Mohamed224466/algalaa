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
            link.className = 'text-link';
            link.href =
              item.id === 'wholesale-retail'
                ? '/products'
                : '/products?category=' + encodeURIComponent(item.id || '');
            link.setAttribute('data-category-products-link', '');
            link.textContent = 'تصفح المنتجات والأسعار';
            article.appendChild(link);
          }

          fragment.appendChild(article);
        });

        catList.innerHTML = '';
        catList.appendChild(fragment);
        hydrateCategoryProductCounts();
      })
      .catch(function () {});
  }

  function hydrateCategoryProductCounts() {
    const cards = Array.from(document.querySelectorAll('[data-category-id]'));
    if (cards.length === 0) return;
    fetch('/data/products.json', { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (payload) {
        if (!payload || !Array.isArray(payload.items)) return;
        const visible = payload.items.filter(function (p) {
          return p.status !== 'hidden';
        });
        const counts = {};
        visible.forEach(function (p) {
          counts[p.categoryId] = (counts[p.categoryId] || 0) + 1;
        });
        cards.forEach(function (card) {
          const cid = card.getAttribute('data-category-id');
          const link = card.querySelector('[data-category-products-link]');
          if (!link) return;
          const cnt = cid === 'wholesale-retail' ? visible.length : counts[cid] || 0;
          if (cnt > 0) {
            link.textContent = 'تصفح منتجات القسم (' + cnt + ' صنف) ←';
          }
        });
      })
      .catch(function () {});
  }
  hydrateCategoryProductCounts();

  // 3. Sync Site Settings + Live Maintenance / Per-Page Lock Overlay
  function normalizeEgyptIntl(num) {
    const d = String(num || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.startsWith('00')) return d.slice(2);
    if (d.startsWith('20')) return d;
    if (d.startsWith('0')) return '2' + d;
    return d;
  }

  const PAGE_LOCK_TITLES = {
    products: 'صفحة المنتجات والأسعار تحت التحديث الآن',
    offers: 'صفحة العروض تحت التحديث الآن',
    categories: 'صفحة الأقسام تحت التحديث الآن',
    faq: 'صفحة الأسئلة الشائعة تحت التحديث الآن',
    complaints: 'صفحة الشكاوى تحت التحديث الآن',
    contact: 'صفحة التواصل تحت التحديث الآن',
  };

  function applyMaintenanceOverlay(s) {
    const pageKey = document.body.getAttribute('data-page') || 'home';
    const m = (s && s.maintenance) || {};
    const closedPages = Array.isArray(m.closedPages) ? m.closedPages : [];

    // Sync Home preview sections: if /products, /offers, or /categories is locked, hide its section on Home too!
    if (pageKey === 'home') {
      document.querySelectorAll('[data-home-section]').forEach(function (sec) {
        const key = sec.getAttribute('data-home-section');
        const locked = closedPages.indexOf(key) !== -1;
        if (locked) {
          sec.setAttribute('data-maint-hidden', 'true');
          sec.hidden = true;
        } else {
          sec.removeAttribute('data-maint-hidden');
          // Keep products section hidden only if it still has 0 items
          if (key === 'products') {
            const pGrid = sec.querySelector('[data-products-grid]');
            sec.hidden = !pGrid || pGrid.children.length === 0;
          } else {
            sec.hidden = false;
          }
        }
      });
    }

    const isLocked = Boolean(m.siteClosed) || closedPages.indexOf(pageKey) !== -1;

    let overlay = document.getElementById('algalaa-maintenance-overlay');
    if (!isLocked) {
      if (overlay) overlay.remove();
      document.documentElement.style.overflow = '';
      return;
    }

    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'algalaa-maintenance-overlay';
      overlay.className = 'maintenance-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      document.body.appendChild(overlay);
    }

    const phoneDisplay = (s && s.phoneDisplay) || '01060080105';
    const callIntl = normalizeEgyptIntl(phoneDisplay);
    const waClean = normalizeEgyptIntl((s && s.whatsappNumber) || phoneDisplay);
    const addressFull =
      (s && s.addressFull) || 'الشرقية - كفر صقر - شارع الجلاء بجوار عمر أفندي';
    const mapsUrl =
      (s && s.mapsUrl) ||
      'https://www.google.com/maps/search/?api=1&query=%D8%B4%D8%A7%D8%B1%D8%B9+%D8%A7%D9%84%D8%AC%D9%84%D8%A7%D8%A1+%D8%A8%D8%AC%D9%88%D8%A7%D8%B1+%D8%B9%D9%85%D8%B1+%D8%A3%D9%81%D9%86%D8%AF%D9%8A+%D9%83%D9%81%D8%B1+%D8%B5%D9%82%D8%B1+%D8%A7%D9%84%D8%B4%D8%B1%D9%82%D9%8A%D8%A9+%D9%85%D8%B5%D8%B1';
    const mapsEmbedUrl =
      (s && s.mapsEmbedUrl) ||
      'https://www.google.com/maps?q=%D8%B4%D8%A7%D8%B1%D8%B9+%D8%A7%D9%84%D8%AC%D9%84%D8%A7%D8%A1+%D8%A8%D8%AC%D9%88%D8%A7%D8%B1+%D8%B9%D9%85%D8%B1+%D8%A3%D9%81%D9%86%D8%AF%D9%8A+%D9%83%D9%81%D8%B1+%D8%B5%D9%82%D8%B1+%D8%A7%D9%84%D8%B4%D8%B1%D9%82%D9%8A%D8%A9&hl=ar&z=16&output=embed';

    const titleText =
      (m.title && m.title.trim()) ||
      (m.siteClosed
        ? 'الموقع تحت الصيانة مؤقتًا'
        : PAGE_LOCK_TITLES[pageKey] || 'هذه الصفحة تحت التحديث مؤقتًا');
    const msgText =
      (m.message && m.message.trim()) ||
      'جاري تحديث الأسعار والمنتجات الآن — نعود خلال دقائق، وفرعنا مفتوح كالمعتاد في كفر صقر.';

    const overlaySig = JSON.stringify([titleText, msgText, addressFull, mapsUrl, phoneDisplay, waClean, m.siteClosed, pageKey]);
    if (overlay.getAttribute('data-maint-sig') === overlaySig) return;
    overlay.setAttribute('data-maint-sig', overlaySig);

    overlay.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'maintenance-card';

    const logo = document.createElement('img');
    logo.src = '/assets/img/logo-algalaa-sm.webp';
    logo.alt = 'لوجو مؤسسة الجلاء';
    logo.width = 80;
    logo.height = 80;
    logo.className = 'maintenance-logo';

    const h2 = document.createElement('h2');
    h2.textContent = titleText;

    const p = document.createElement('p');
    p.className = 'maintenance-msg';
    p.textContent = msgText;

    const locBox = document.createElement('div');
    locBox.className = 'maintenance-location-box';

    const addrLine = document.createElement('p');
    addrLine.className = 'maintenance-address';
    addrLine.textContent = '📍 العنوان: ' + addressFull;
    locBox.appendChild(addrLine);

    const mapFrame = document.createElement('iframe');
    mapFrame.className = 'maintenance-map-frame';
    mapFrame.title = 'موقع مؤسسة الجلاء على خرائط جوجل';
    mapFrame.src = mapsEmbedUrl;
    mapFrame.loading = 'lazy';
    mapFrame.referrerPolicy = 'no-referrer-when-downgrade';
    locBox.appendChild(mapFrame);

    const actions = document.createElement('div');
    actions.className = 'maintenance-actions';

    const mapA = document.createElement('a');
    mapA.className = 'btn btn-outline-gold';
    mapA.href = mapsUrl;
    mapA.target = '_blank';
    mapA.rel = 'noopener noreferrer';
    mapA.textContent = '📍 فتح الموقع على خرائط جوجل';
    actions.appendChild(mapA);

    const callA = document.createElement('a');
    callA.className = 'btn btn-gold';
    callA.href = callIntl ? 'tel:+' + callIntl : 'tel:' + phoneDisplay;
    callA.textContent = 'اتصل الآن: ' + phoneDisplay;
    actions.appendChild(callA);

    if (waClean) {
      const waA = document.createElement('a');
      waA.className = 'btn btn-whatsapp';
      waA.href = 'https://wa.me/' + waClean;
      waA.target = '_blank';
      waA.rel = 'noopener noreferrer';
      waA.textContent = 'تواصل عبر واتساب';
      actions.appendChild(waA);
    }

    if (!m.siteClosed && pageKey !== 'home') {
      const homeA = document.createElement('a');
      homeA.className = 'btn btn-outline-gold';
      homeA.href = '/';
      homeA.textContent = 'العودة للصفحة الرئيسية';
      actions.appendChild(homeA);
    }

    box.appendChild(logo);
    box.appendChild(h2);
    box.appendChild(p);
    box.appendChild(locBox);
    box.appendChild(actions);
    overlay.appendChild(box);
    document.documentElement.style.overflow = 'hidden';
  }

  function syncSettingsAndMaintenance() {
    fetch('/data/settings.json', { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (s) {
        if (!s || typeof s !== 'object') return;
        applyMaintenanceOverlay(s);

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
  }

  syncSettingsAndMaintenance();
  setInterval(function () {
    if (document.visibilityState === 'visible') syncSettingsAndMaintenance();
  }, 15000);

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
