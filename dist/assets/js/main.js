(function () {
  // 1. Mobile Navigation Drawer
  const toggleBtn = document.querySelector('.nav-toggle');
  const nav = document.getElementById('primary-nav');
  if (toggleBtn && nav) {
    const iconOpen = toggleBtn.querySelector('.nav-toggle-open');
    const iconClose = toggleBtn.querySelector('.nav-toggle-close');

    function setMenuState(open) {
      nav.classList.toggle('is-open', open);
      toggleBtn.setAttribute('aria-expanded', String(open));
      toggleBtn.setAttribute('aria-label', open ? 'إغلاق القائمة الرئيسية' : 'فتح القائمة الرئيسية');
      if (iconOpen) iconOpen.hidden = open;
      if (iconClose) iconClose.hidden = !open;
    }

    toggleBtn.addEventListener('click', function () {
      setMenuState(!nav.classList.contains('is-open'));
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setMenuState(false);
        toggleBtn.focus();
      }
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setMenuState(false);
    });
  }

  // 2. Calm FAQ Accordion (+ / -) — keeps all answers visible in static HTML for SEO
  function bindFaqAccordion(root) {
    const list = root || document.querySelector('[data-faq-list]');
    if (!list) return;

    list.querySelectorAll('[data-collapsed-init]').forEach(function (panel) {
      panel.hidden = true;
      panel.removeAttribute('data-collapsed-init');
    });

    list.addEventListener('click', function (event) {
      const btn = event.target.closest('.faq-trigger');
      if (!btn) return;
      const item = btn.closest('.faq-item');
      const panelId = btn.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      if (!item || !panel) return;

      const willOpen = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(willOpen));
      item.classList.toggle('is-open', willOpen);
      panel.hidden = !willOpen;
      const iconEl = btn.querySelector('.faq-toggle-icon');
      if (iconEl) iconEl.textContent = willOpen ? '−' : '+';
    });
  }

  bindFaqAccordion();
})();
