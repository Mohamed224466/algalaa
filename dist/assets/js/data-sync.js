/**
 * مزامنة اختيارية لبيانات الأقسام والأسئلة الشائعة من ملفات JSON أو API لوحة الإدارة
 * تظل الصفحة تعمل بكامل محتواها الثابت في حالة عدم وجود جافاسكريبت أو انقطاع الاتصال.
 */
(function () {
  const config = window.ALGALAA_CONFIG || {};
  const waNumber = config.whatsappNumber || '201060080105';

  // Sync FAQ items if updated on backend
  const faqList = document.querySelector('[data-faq-list]');
  if (faqList) {
    const faqEndpoint = (config.endpoints && config.endpoints.faq) || '/data/faq.json';
    fetch(faqEndpoint, { headers: { Accept: 'application/json' } })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (payload) {
        if (!payload || !Array.isArray(payload.items) || payload.items.length === 0) return;

        const existingIds = Array.from(faqList.querySelectorAll('[data-faq-id]'))
          .map(function (el) {
            return el.getAttribute('data-faq-id');
          })
          .join('|');
        const nextIds = payload.items
          .map(function (i) {
            return i.id || '';
          })
          .join('|');

        if (existingIds === nextIds) return;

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

  // Sync Categories if updated on backend
  const catList = document.querySelector('[data-categories-list]');
  if (catList && document.body.getAttribute('data-page') === 'categories') {
    const catEndpoint =
      (config.endpoints && config.endpoints.categories) || '/data/categories.json';
    fetch(catEndpoint, { headers: { Accept: 'application/json' } })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (payload) {
        if (!payload || !Array.isArray(payload.items) || payload.items.length === 0) return;

        const existingIds = Array.from(catList.querySelectorAll('[data-category-id]'))
          .map(function (el) {
            return el.getAttribute('data-category-id');
          })
          .join('|');
        const nextIds = payload.items
          .map(function (i) {
            return i.id || '';
          })
          .join('|');

        if (existingIds === nextIds) return;

        const fragment = document.createDocumentFragment();
        payload.items.forEach(function (item) {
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
          fragment.appendChild(article);
        });

        catList.innerHTML = '';
        catList.appendChild(fragment);
      })
      .catch(function () {});
  }
})();
