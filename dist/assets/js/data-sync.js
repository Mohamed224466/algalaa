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
    const mapsUrl = (s && s.mapsUrl) || 'https://maps.app.goo.gl/7o2EgbtqVnmgEjYi8';
    const mapsEmbedUrl =
      (s && s.mapsEmbedUrl) ||
      'https://www.google.com/maps?q=30.792941,31.627766&hl=ar&z=18&output=embed';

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

  function buildHangingPropSvg(theme, side) {
    if (theme === 'ramadan') {
      return (
        '<svg viewBox="0 0 110 210" width="104" height="198" aria-hidden="true">' +
        '<line x1="55" y1="0" x2="55" y2="54" stroke="#e5be6d" stroke-width="2.2" stroke-dasharray="4 3"/>' +
        '<circle cx="55" cy="58" r="5" fill="#ffe299"/>' +
        '<path d="M36 74 Q55 56 74 74 L82 92 L28 92 Z" fill="#c9933b" stroke="#ffe599" stroke-width="1.5"/>' +
        '<path d="M32 92 L78 92 L71 154 L39 154 Z" fill="url(#lanGlow' + side + ')" stroke="#f5d07a" stroke-width="2"/>' +
        '<path d="M46 92 L48 154 M64 92 L62 154" stroke="#c9933b" stroke-width="1.4" opacity="0.8"/>' +
        '<path d="M35 154 L75 154 L66 170 L44 170 Z" fill="#b8812d" stroke="#ffe599" stroke-width="1.5"/>' +
        '<path d="M55 170 L55 190" stroke="#e5be6d" stroke-width="2"/>' +
        '<circle cx="55" cy="194" r="5.5" fill="#ffe299"/>' +
        '<defs><radialGradient id="lanGlow' + side + '" cx="50%" cy="48%" r="55%">' +
        '<stop offset="0%" stop-color="#fff8d6"/><stop offset="55%" stop-color="#f5bc49"/><stop offset="100%" stop-color="#9e6318"/>' +
        '</radialGradient></defs></svg>'
      );
    }
    if (theme === 'eid') {
      const c1 = side === 'r' ? '#e7c270' : '#34d399';
      const c2 = side === 'r' ? '#ff7a45' : '#f5d07a';
      return (
        '<svg viewBox="0 0 120 200" width="110" height="185" aria-hidden="true">' +
        '<ellipse cx="42" cy="70" rx="28" ry="35" fill="' + c1 + '" opacity="0.92"/>' +
        '<ellipse cx="34" cy="56" rx="7" ry="11" fill="#ffffff" opacity="0.35"/>' +
        '<path d="M42 105 Q38 145 48 188" stroke="#f5d07a" stroke-width="1.8" fill="none"/>' +
        '<ellipse cx="82" cy="54" rx="24" ry="30" fill="' + c2 + '" opacity="0.9"/>' +
        '<ellipse cx="75" cy="43" rx="6" ry="9" fill="#ffffff" opacity="0.35"/>' +
        '<path d="M82 84 Q88 130 76 178" stroke="#f5d07a" stroke-width="1.8" fill="none"/>' +
        '</svg>'
      );
    }
    // New Year 2027 & Custom: Luxury golden dangling star-burst + 2027 medallion
    const label = theme === 'new_year' ? '2027' : '★';
    return (
      '<svg viewBox="0 0 120 210" width="112" height="196" aria-hidden="true">' +
      '<line x1="60" y1="0" x2="60" y2="74" stroke="#f0ca72" stroke-width="2" stroke-dasharray="3 3"/>' +
      '<line x1="28" y1="0" x2="28" y2="42" stroke="#f0ca72" stroke-width="1.5" opacity="0.8"/>' +
      '<line x1="92" y1="0" x2="92" y2="54" stroke="#f0ca72" stroke-width="1.5" opacity="0.8"/>' +
      '<path d="M28 34 L31 42 L39 45 L31 48 L28 56 L25 48 L17 45 L25 42 Z" fill="#ffe699"/>' +
      '<path d="M92 46 L95 54 L103 57 L95 60 L92 68 L89 60 L81 57 L89 54 Z" fill="#ffe699"/>' +
      '<circle cx="60" cy="112" r="36" fill="url(#nyMed' + side + ')" stroke="#ffe8a3" stroke-width="2.4"/>' +
      '<circle cx="60" cy="112" r="29" fill="none" stroke="rgba(255,232,163,0.55)" stroke-width="1.2" stroke-dasharray="3 3"/>' +
      '<text x="60" y="119" text-anchor="middle" fill="#ffe699" font-family="Tajawal, sans-serif" font-weight="800" font-size="' + (label.length > 2 ? '20' : '26') + '">' + label + '</text>' +
      '<path d="M60 150 L64 160 L74 164 L64 168 L60 178 L56 168 L46 164 L56 160 Z" fill="#f7d377"/>' +
      '<defs><radialGradient id="nyMed' + side + '" cx="35%" cy="30%" r="70%">' +
      '<stop offset="0%" stop-color="#4e3015"/><stop offset="100%" stop-color="#1a0f07"/>' +
      '</radialGradient></defs></svg>'
    );
  }

  function playFestiveOverlayFx(occ) {
    if (window.__algalaaFxPlayed) return;
    window.__algalaaFxPlayed = true;
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
    } catch (_) {}

    const theme = occ.theme || 'new_year';
    const root = document.createElement('div');
    root.id = 'algalaa-festive-fx';
    root.className = 'festive-fx-overlay is-' + theme;
    root.setAttribute('aria-hidden', 'true');

    // 1. Full-screen 60fps Fireworks & Golden Glitter Canvas
    const canvas = document.createElement('canvas');
    canvas.className = 'fx-canvas';
    root.appendChild(canvas);

    // 2. MBC-Style Hanging / Floating Side Props (drop in, sway joyfully, retract smoothly)
    const propRight = document.createElement('div');
    propRight.className = 'fx-prop fx-prop-right';
    propRight.innerHTML = buildHangingPropSvg(theme, 'r');
    root.appendChild(propRight);

    const propLeft = document.createElement('div');
    propLeft.className = 'fx-prop fx-prop-left';
    propLeft.innerHTML = buildHangingPropSvg(theme, 'l');
    root.appendChild(propLeft);

    // 3. Photorealistic Studio 2027 Algalaa Seeds Tower with live twinkling fairy-lights, chrome 2027 glints & golden spotlight rays
    if (theme === 'new_year') {
      const towerWrap = document.createElement('div');
      towerWrap.className = 'fx-tower-stage';

      const rays = document.createElement('div');
      rays.className = 'fx-tower-rays';

      const glow = document.createElement('div');
      glow.className = 'fx-tower-glow';

      const figure = document.createElement('div');
      figure.className = 'fx-tower-figure';

      const towerImg = document.createElement('img');
      towerImg.src = '/assets/img/tower-2027-3d.webp';
      towerImg.alt = 'تورتة لب مؤسسة الجلاء 2027';
      towerImg.width = 440;
      towerImg.height = 640;
      towerImg.className = 'fx-tower-img';
      towerImg.decoding = 'async';
      figure.appendChild(towerImg);

      // 5 live twinkling warm fairy-light glows mapped directly onto the real white pearl bulbs
      [
        { x: 71.5, y: 28.5, d: 0.0 },
        { x: 76.5, y: 38.5, d: 0.25 },
        { x: 81.5, y: 49.0, d: 0.5 },
        { x: 87.0, y: 58.0, d: 0.75 },
        { x: 91.0, y: 69.5, d: 1.0 },
      ].forEach(function (b) {
        const led = document.createElement('span');
        led.className = 'fx-tower-bulb-glow';
        led.style.left = b.x + '%';
        led.style.top = b.y + '%';
        led.style.animationDelay = b.d + 's';
        figure.appendChild(led);
      });

      // Live shimmering chrome star-glints on the silver 2027 foil balloons & gold ornaments
      [
        { x: 43, y: 7, d: 0.15 },
        { x: 56, y: 6, d: 0.85 },
        { x: 64, y: 9, d: 1.45 },
        { x: 39, y: 35, d: 0.6 },
        { x: 27, y: 63, d: 1.2 },
      ].forEach(function (g) {
        const glint = document.createElement('span');
        glint.className = 'fx-tower-glint';
        glint.style.left = g.x + '%';
        glint.style.top = g.y + '%';
        glint.style.animationDelay = g.d + 's';
        figure.appendChild(glint);
      });

      const towerTag = document.createElement('span');
      towerTag.className = 'fx-tower-caption';
      towerTag.textContent = '✨ تورتة الجلاء 2027 ✨';

      towerWrap.appendChild(rays);
      towerWrap.appendChild(glow);
      towerWrap.appendChild(figure);
      towerWrap.appendChild(towerTag);
      root.appendChild(towerWrap);
    }

    // 4. Floating Broadcast Celebration Bumper (non-blocking, auto-fades out)
    const bumper = document.createElement('div');
    bumper.className = 'fx-bumper';

    const logo = document.createElement('img');
    logo.src = '/assets/img/logo-algalaa-sm.webp';
    logo.alt = '';
    logo.width = 48;
    logo.height = 48;
    logo.className = 'fx-bumper-logo';

    const textWrap = document.createElement('div');
    textWrap.className = 'fx-bumper-text';

    const headline = document.createElement('strong');
    headline.className = 'fx-bumper-title';
    if (theme === 'new_year') {
      headline.textContent = '✨ كل عام وأنتم بخير — 2027 ✨';
    } else if (theme === 'ramadan') {
      headline.textContent = '🌙 رمضان كريم — مؤسسة الجلاء 🌙';
    } else if (theme === 'eid') {
      headline.textContent = '🎉 عيد سعيد — كل عام وأنتم بخير 🎉';
    } else {
      headline.textContent = '✨ ' + (occ.badgeText || 'مؤسسة الجلاء ترحب بكم') + ' ✨';
    }

    const sub = document.createElement('span');
    sub.className = 'fx-bumper-sub';
    sub.textContent =
      theme === 'new_year'
        ? 'مؤسسة الجلاء • 67 عامًا من الجودة والأصالة منذ 1960'
        : occ.badgeText || 'مؤسسة الجلاء • كفر صقر منذ 1960';

    textWrap.appendChild(headline);
    textWrap.appendChild(sub);
    bumper.appendChild(logo);
    bumper.appendChild(textWrap);
    root.appendChild(bumper);

    document.body.appendChild(root);

    // Canvas particle & fireworks engine
    const ctx = canvas.getContext && canvas.getContext('2d');
    let rafId = 0;
    if (ctx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      function resizeCanvas() {
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);

      const palettes = {
        new_year: ['#ffe799', '#e5b84b', '#fff8df', '#ff8c42', '#34d399', '#f7c948'],
        ramadan: ['#ffe799', '#f5b841', '#fff4cc', '#e59a24', '#ffd166'],
        eid: ['#ffe799', '#34d399', '#ff7a59', '#f7c948', '#fff7e0'],
        custom: ['#ffe799', '#e5b84b', '#fff8df', '#ff9f43'],
      };
      const colors = palettes[theme] || palettes.new_year;
      const sparks = [];
      const confetti = [];
      const w = function () { return window.innerWidth; };
      const h = function () { return window.innerHeight; };

      // Spawn joyous falling confetti ribbons / golden sparkles
      const confCount = theme === 'ramadan' ? 52 : 90;
      for (let i = 0; i < confCount; i++) {
        confetti.push({
          x: Math.random() * w(),
          y: -20 - Math.random() * h() * 0.65,
          vx: (Math.random() - 0.5) * 1.6,
          vy: 1.5 + Math.random() * 2.8,
          size: 5 + Math.random() * 7.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.18,
          color: colors[i % colors.length],
          shape: theme === 'ramadan' ? 'star' : i % 3 === 0 ? 'star' : 'ribbon',
          alpha: 0.95,
        });
      }

      function spawnFireworkBurst(rx, ry, count) {
        const cx = w() * rx;
        const cy = h() * ry;
        const baseColor = colors[Math.floor(Math.random() * colors.length)];
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
          const speed = 2.4 + Math.random() * 6.5;
          sparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.7,
            life: 1,
            decay: 0.011 + Math.random() * 0.011,
            size: 2.6 + Math.random() * 3.4,
            color: i % 4 === 0 ? '#ffffff' : i % 2 === 0 ? baseColor : colors[(i + 1) % colors.length],
          });
        }
      }

      const burstSchedule =
        theme === 'ramadan'
          ? [
              { t: 180, rx: 0.2, ry: 0.22, n: 26 },
              { t: 700, rx: 0.8, ry: 0.24, n: 26 },
              { t: 1600, rx: 0.5, ry: 0.18, n: 32 },
              { t: 2600, rx: 0.25, ry: 0.3, n: 24 },
              { t: 3200, rx: 0.76, ry: 0.28, n: 24 },
            ]
          : [
              { t: 120, rx: 0.16, ry: 0.48, n: 46 },
              { t: 480, rx: 0.82, ry: 0.24, n: 44 },
              { t: 980, rx: 0.5, ry: 0.2, n: 52 },
              { t: 1620, rx: 0.24, ry: 0.34, n: 42 },
              { t: 2220, rx: 0.74, ry: 0.3, n: 42 },
              { t: 2950, rx: 0.5, ry: 0.26, n: 48 },
            ];
      let nextBurst = 0;
      const startTs = performance.now();

      function drawStar(x, y, r, color, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.translate(x, y);
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.35), Math.sin(a + Math.PI / 4) * (r * 0.35));
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      function tick(now) {
        const elapsed = now - startTs;
        while (nextBurst < burstSchedule.length && elapsed >= burstSchedule[nextBurst].t) {
          const b = burstSchedule[nextBurst++];
          spawnFireworkBurst(b.rx, b.ry, b.n);
        }

        ctx.clearRect(0, 0, w(), h());

        const globalFade = elapsed > 4700 ? Math.max(0, 1 - (elapsed - 4700) / 1300) : 1;

        for (let i = confetti.length - 1; i >= 0; i--) {
          const c = confetti[i];
          c.x += c.vx + Math.sin(elapsed * 0.003 + i) * 0.55;
          c.y += c.vy;
          c.rot += c.vrot;
          if (c.y > h() + 24 && elapsed < 3600) {
            c.y = -15;
            c.x = Math.random() * w();
          }
          const a = Math.max(0, c.alpha * globalFade);
          if (a <= 0.01) continue;
          if (c.shape === 'star') {
            drawStar(c.x, c.y, c.size * 0.85, c.color, a);
          } else {
            ctx.save();
            ctx.globalAlpha = a;
            ctx.translate(c.x, c.y);
            ctx.rotate(c.rot);
            ctx.fillStyle = c.color;
            ctx.fillRect(-c.size * 0.5, -c.size * 0.25, c.size, c.size * 0.5);
            ctx.restore();
          }
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.972;
          p.vy = p.vy * 0.972 + 0.065;
          p.life -= p.decay;
          if (p.life <= 0) {
            sparks.splice(i, 1);
            continue;
          }
          const a = Math.max(0, p.life * globalFade);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (elapsed < 6100) {
          rafId = requestAnimationFrame(tick);
        } else {
          window.removeEventListener('resize', resizeCanvas);
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    // Smooth exit at 5.4s, complete DOM cleanup at 6.6s
    setTimeout(function () {
      root.classList.add('is-leaving');
    }, 5400);

    setTimeout(function () {
      if (rafId) cancelAnimationFrame(rafId);
      root.remove();
    }, 6600);
  }

  function applySeasonalOccasion(s) {
    const occ = (s && s.occasion) || {};
    const m = (s && s.maintenance) || {};
    const pageKey = document.body.getAttribute('data-page') || 'home';
    const isLocked =
      Boolean(m.siteClosed) || (Array.isArray(m.closedPages) && m.closedPages.indexOf(pageKey) !== -1);

    const enabled = Boolean(occ.enabled) && occ.theme && occ.theme !== 'none';
    document.body.setAttribute('data-occasion', enabled ? occ.theme : 'none');

    // 0. MBC-Style Joyful Floating Broadcast Celebration Overlay (on EVERY page load/reload, auto-fades out)
    if (enabled && occ.overlayFxEnabled !== false && !isLocked) {
      playFestiveOverlayFx(occ);
    }

    // 1. Top Occasion Ribbon (above header, dismissible per session)
    const dismissKey = 'algalaa_occ_ribbon_' + (occ.theme || '') + '_' + (occ.bannerText || '').slice(0, 24);
    let ribbon = document.getElementById('algalaa-occasion-ribbon');
    if (!enabled || !occ.bannerText || sessionStorage.getItem(dismissKey) === '1') {
      if (ribbon) ribbon.remove();
    } else {
      const sig = JSON.stringify([occ.theme, occ.bannerText, occ.ctaLabel, occ.ctaHref]);
      if (!ribbon || ribbon.getAttribute('data-occ-sig') !== sig) {
        if (!ribbon) {
          ribbon = document.createElement('div');
          ribbon.id = 'algalaa-occasion-ribbon';
          ribbon.className = 'occasion-ribbon is-' + occ.theme;
          document.body.insertBefore(ribbon, document.body.firstChild);
        } else {
          ribbon.className = 'occasion-ribbon is-' + occ.theme;
        }
        ribbon.setAttribute('data-occ-sig', sig);
        ribbon.innerHTML = '';

        const inner = document.createElement('div');
        inner.className = 'container occasion-ribbon-inner';

        const textSpan = document.createElement('span');
        textSpan.className = 'occasion-ribbon-text';
        textSpan.textContent = occ.bannerText;
        inner.appendChild(textSpan);

        const rightGroup = document.createElement('div');
        rightGroup.className = 'occasion-ribbon-actions';
        if (occ.ctaLabel && occ.ctaHref) {
          const cta = document.createElement('a');
          cta.className = 'occasion-ribbon-cta';
          cta.href = occ.ctaHref;
          cta.textContent = occ.ctaLabel;
          rightGroup.appendChild(cta);
        }
        if (occ.overlayFxEnabled !== false) {
          const replayBtn = document.createElement('button');
          replayBtn.type = 'button';
          replayBtn.className = 'occasion-ribbon-replay';
          replayBtn.textContent = '🎉 احتفال';
          replayBtn.title = 'إعادة عرض مؤثرات البهجة';
          replayBtn.addEventListener('click', function () {
            const existingFx = document.getElementById('algalaa-festive-fx');
            if (existingFx) existingFx.remove();
            window.__algalaaFxPlayed = false;
            playFestiveOverlayFx(occ);
          });
          rightGroup.appendChild(replayBtn);
        }
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'occasion-ribbon-close';
        closeBtn.setAttribute('aria-label', 'إغلاق الشريط');
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', function () {
          try {
            sessionStorage.setItem(dismissKey, '1');
          } catch (_) {}
          ribbon.remove();
        });
        rightGroup.appendChild(closeBtn);
        inner.appendChild(rightGroup);
        ribbon.appendChild(inner);
      }
    }

    // 2. Hero Festive Pill + Subtle Golden Sparkles (Home page only)
    const heroMeta = document.querySelector('.hero-meta-row');
    const heroBackdrop = document.querySelector('.hero-backdrop');
    let heroPill = document.getElementById('algalaa-hero-occasion-pill');
    let sparkles = document.getElementById('algalaa-hero-sparkles');

    if (enabled && heroMeta && occ.badgeText) {
      if (!heroPill) {
        heroPill = document.createElement('span');
        heroPill.id = 'algalaa-hero-occasion-pill';
        heroPill.className = 'hero-occasion-pill';
        heroMeta.insertBefore(heroPill, heroMeta.firstChild);
      }
      heroPill.textContent = '✨ ' + occ.badgeText;
    } else if (heroPill) {
      heroPill.remove();
    }

    if (enabled && heroBackdrop) {
      if (!sparkles) {
        sparkles = document.createElement('div');
        sparkles.id = 'algalaa-hero-sparkles';
        sparkles.className = 'hero-sparkles';
        sparkles.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 14; i++) {
          const dot = document.createElement('span');
          dot.className = 'hero-sparkle';
          dot.style.left = ((i * 7.3 + 4) % 94) + '%';
          dot.style.top = ((i * 17.5 + 8) % 86) + '%';
          dot.style.animationDelay = ((i % 6) * 0.65).toFixed(2) + 's';
          dot.style.animationDuration = (3.6 + (i % 4) * 0.9).toFixed(2) + 's';
          sparkles.appendChild(dot);
        }
        heroBackdrop.appendChild(sparkles);
      }
    } else if (sparkles) {
      sparkles.remove();
    }

    // 3. Once-Per-Session Greeting Card Modal (only on Home and when site is not locked)
    const popupKey = 'algalaa_occ_popup_' + (occ.theme || '') + '_' + (occ.popupTitle || '').slice(0, 24);
    if (
      enabled &&
      occ.popupEnabled &&
      occ.popupTitle &&
      pageKey === 'home' &&
      !isLocked &&
      !document.getElementById('algalaa-occasion-modal') &&
      sessionStorage.getItem(popupKey) !== '1'
    ) {
      try {
        sessionStorage.setItem(popupKey, '1');
      } catch (_) {}
      const backdrop = document.createElement('div');
      backdrop.id = 'algalaa-occasion-modal';
      backdrop.className = 'occasion-modal-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');

      const card = document.createElement('div');
      card.className = 'occasion-modal-card';

      const closeX = document.createElement('button');
      closeX.type = 'button';
      closeX.className = 'occasion-modal-x';
      closeX.setAttribute('aria-label', 'إغلاق');
      closeX.textContent = '×';
      closeX.addEventListener('click', function () {
        backdrop.remove();
      });

      const logo = document.createElement('img');
      logo.src = '/assets/img/logo-algalaa-sm.webp';
      logo.alt = 'لوجو مؤسسة الجلاء';
      logo.width = 84;
      logo.height = 84;
      logo.className = 'occasion-modal-logo';

      const tag = document.createElement('span');
      tag.className = 'occasion-modal-tag';
      tag.textContent = occ.badgeText || 'مؤسسة الجلاء — منذ 1960';

      const h2 = document.createElement('h2');
      h2.textContent = occ.popupTitle;

      const bodyP = document.createElement('p');
      bodyP.className = 'occasion-modal-body';
      bodyP.textContent = occ.popupBody || '';

      const btnRow = document.createElement('div');
      btnRow.className = 'occasion-modal-actions';
      if (occ.ctaLabel && occ.ctaHref) {
        const goBtn = document.createElement('a');
        goBtn.className = 'btn btn-gold';
        goBtn.href = occ.ctaHref;
        goBtn.textContent = occ.ctaLabel;
        btnRow.appendChild(goBtn);
      }
      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'btn btn-outline-gold';
      okBtn.textContent = 'دخول للموقع';
      okBtn.addEventListener('click', function () {
        backdrop.remove();
      });
      btnRow.appendChild(okBtn);

      card.appendChild(closeX);
      card.appendChild(logo);
      card.appendChild(tag);
      card.appendChild(h2);
      card.appendChild(bodyP);
      card.appendChild(btnRow);
      backdrop.appendChild(card);
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) backdrop.remove();
      });
      document.body.appendChild(backdrop);
    }
  }

  function syncSettingsAndMaintenance() {
    fetch('/data/settings.json', { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (s) {
        if (!s || typeof s !== 'object') return;
        applyMaintenanceOverlay(s);
        applySeasonalOccasion(s);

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
          document
            .querySelectorAll('a[data-maps-link], a[href*="google.com/maps"], a[href*="maps.app.goo.gl"]')
            .forEach(function (a) {
              a.href = s.mapsUrl;
            });
        }
        if (s.mapsEmbedUrl) {
          document.querySelectorAll('iframe[data-maps-embed]').forEach(function (fr) {
            if (fr.src !== s.mapsEmbedUrl) fr.src = s.mapsEmbedUrl;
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
