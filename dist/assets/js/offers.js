(function () {
  const grid = document.querySelector('[data-offers-grid]');
  if (!grid) return;

  const config = window.ALGALAA_CONFIG || {};
  const endpoint = (config.endpoints && config.endpoints.offers) || '/data/offers.json';
  const limit = Number(grid.getAttribute('data-limit')) || 0;
  const emptyState = document.querySelector('[data-offers-empty]');
  const filterTabs = Array.from(document.querySelectorAll('.filter-tab'));

  const STATUS_META = {
    active: { label: 'شغال', className: 'badge-active', rank: 0 },
    upcoming: { label: 'قريبًا', className: 'badge-upcoming', rank: 1 },
    ended: { label: 'خلص', className: 'badge-ended', rank: 2 },
  };

  function getTodayCairoIso() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Cairo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function computeStatus(offer, todayIso) {
    if (offer.status === 'ended' || offer.soldOut === true) return 'ended';
    if (offer.startsAt && todayIso < offer.startsAt) return 'upcoming';
    if (offer.endsAt && todayIso > offer.endsAt) return 'ended';
    if (offer.status && STATUS_META[offer.status]) return offer.status;
    return 'active';
  }

  function formatArabicDate(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3) return isoDate;
    const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date);
    } catch (_) {
      return isoDate;
    }
  }

  function refreshStaticCardStatuses() {
    const today = getTodayCairoIso();
    const cards = Array.from(grid.querySelectorAll('.offer-card'));
    cards.forEach(function (card) {
      const startsAt = card.getAttribute('data-starts-at') || '';
      const endsAt = card.getAttribute('data-ends-at') || '';
      const manualEnded = card.getAttribute('data-manual-ended') === 'true';
      const soldOut = card.getAttribute('data-sold-out') === 'true';
      const currentStatus = manualEnded ? 'ended' : (card.getAttribute('data-status') || 'active');
      const nextStatus = computeStatus({ startsAt, endsAt, status: currentStatus, soldOut }, today);
      const meta = STATUS_META[nextStatus] || STATUS_META.active;

      card.setAttribute('data-status', nextStatus);
      card.classList.remove('is-active', 'is-upcoming', 'is-ended');
      card.classList.add('is-' + nextStatus);

      const badge = card.querySelector('[data-offer-badge]');
      if (badge) {
        badge.textContent = nextStatus === 'ended' && soldOut ? 'خلص (نفذت الكمية)' : meta.label;
        badge.className = 'status-badge ' + meta.className;
      }
    });
  }

  function createOfferElement(offer, today) {
    const status = computeStatus(offer, today);
    const meta = STATUS_META[status] || STATUS_META.active;
    const isSoldOut = offer.soldOut === true || offer.endedReason === 'sold_out';

    const article = document.createElement('article');
    article.className = 'offer-card is-' + status;
    article.setAttribute('data-offer-id', offer.id || '');
    article.setAttribute('data-starts-at', offer.startsAt || '');
    article.setAttribute('data-ends-at', offer.endsAt || '');
    article.setAttribute('data-manual-ended', offer.status === 'ended' || isSoldOut ? 'true' : 'false');
    article.setAttribute('data-sold-out', isSoldOut ? 'true' : 'false');
    article.setAttribute('data-status', status);

    const media = document.createElement('div');
    media.className = offer.image ? 'offer-media' : 'offer-media offer-media-placeholder';

    const img = document.createElement('img');
    img.src = offer.image || '/assets/img/logo-algalaa-sm.webp';
    img.alt = (offer.title || 'عرض') + ' — عرض من مؤسسة الجلاء';
    img.width = offer.image ? 640 : 96;
    img.height = offer.image ? 480 : 96;
    img.loading = 'lazy';
    img.decoding = 'async';
    media.appendChild(img);

    const badge = document.createElement('span');
    badge.className = 'status-badge ' + meta.className;
    badge.setAttribute('data-offer-badge', '');
    badge.textContent = status === 'ended' && isSoldOut ? 'خلص (نفذت الكمية)' : meta.label;
    media.appendChild(badge);
    article.appendChild(media);

    const body = document.createElement('div');
    body.className = 'offer-body';

    const dates = document.createElement('div');
    dates.className = 'offer-dates';
    if (offer.startsAt && offer.endsAt) {
      dates.textContent =
        'من ' + formatArabicDate(offer.startsAt) + ' إلى ' + formatArabicDate(offer.endsAt) +
        (offer.untilStockLasts ? ' أو حتى نفاذ الكمية' : '');
    } else if (offer.startsAt) {
      dates.textContent = 'يبدأ ' + formatArabicDate(offer.startsAt) + ' — حتى نفاذ الكمية';
    } else {
      dates.textContent = 'ساري حتى نفاذ الكمية';
    }
    body.appendChild(dates);

    const title = document.createElement('h3');
    title.className = 'offer-title';
    title.textContent = offer.title || '';
    body.appendChild(title);

    const desc = document.createElement('p');
    desc.className = 'offer-desc';
    desc.textContent = offer.description || '';
    body.appendChild(desc);

    const footer = document.createElement('div');
    footer.className = 'offer-footer';

    const price = document.createElement('span');
    if (offer.price) {
      price.className = 'offer-price';
      price.textContent = offer.price;
    } else {
      price.className = 'offer-price offer-price-muted';
      price.textContent = status === 'ended' ? 'انتهت مدة العرض' : 'متوفر داخل الفرع';
    }
    footer.appendChild(price);

    const note = document.createElement('span');
    note.className = 'offer-ended-note';
    note.textContent =
      status === 'ended'
        ? (isSoldOut ? 'نفذت الكمية' : 'انتهت مدة العرض')
        : status === 'upcoming'
          ? 'يبدأ قريبًا في الفرع'
          : offer.untilStockLasts
            ? 'متوفر حتى نفاذ الكمية'
            : 'متوفر في الفرع';
    footer.appendChild(note);

    body.appendChild(footer);
    article.appendChild(body);
    return article;
  }

  let activeFilter = 'all';

  function updateCountsAndFilter() {
    const cards = Array.from(grid.querySelectorAll('.offer-card'));
    const counts = { all: cards.length, active: 0, upcoming: 0, ended: 0 };
    let visibleCount = 0;

    cards.forEach(function (card) {
      const st = card.getAttribute('data-status') || 'active';
      counts[st] = (counts[st] || 0) + 1;
      const shouldShow = activeFilter === 'all' || st === activeFilter;
      card.hidden = !shouldShow;
      if (shouldShow) visibleCount += 1;
    });

    Object.keys(counts).forEach(function (key) {
      const el = document.querySelector('[data-count="' + key + '"]');
      if (el) el.textContent = String(counts[key]);
    });

    if (emptyState) {
      emptyState.hidden = visibleCount > 0;
    }
  }

  filterTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      activeFilter = tab.getAttribute('data-filter') || 'all';
      filterTabs.forEach(function (btn) {
        const selected = btn === tab;
        btn.classList.toggle('is-active', selected);
        btn.setAttribute('aria-selected', String(selected));
      });
      updateCountsAndFilter();
    });
  });

  refreshStaticCardStatuses();
  updateCountsAndFilter();

  let lastRenderedPayloadSig = null;
  let offersSyncInFlight = false;

  function showLiveUpdateToast() {
    let toast = document.querySelector('[data-offers-live-toast]');
    if (!toast) {
      toast = document.createElement('div');
      toast.setAttribute('data-offers-live-toast', '');
      toast.setAttribute('role', 'status');
      toast.style.cssText =
        'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:999;' +
        'background:#170f09;color:#f5ebd6;border:1px solid #d2a44c;border-radius:999px;' +
        'padding:0.55rem 1.25rem;font-weight:700;font-size:0.9rem;box-shadow:0 10px 28px rgba(0,0,0,0.28);';
      document.body.appendChild(toast);
    }
    toast.textContent = '✨ تم تحديث العروض الآن';
    toast.hidden = false;
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(function () {
      toast.hidden = true;
    }, 4000);
  }

  function syncOffers(isAutoPoll) {
    if (offersSyncInFlight) return;
    offersSyncInFlight = true;
    fetch(endpoint, { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (payload) {
        if (!payload || !Array.isArray(payload.offers)) return;
        const today = getTodayCairoIso();
        let list = payload.offers.slice().sort(function (a, b) {
          const ra = (STATUS_META[computeStatus(a, today)] || STATUS_META.active).rank;
          const rb = (STATUS_META[computeStatus(b, today)] || STATUS_META.active).rank;
          return ra - rb;
        });
        if (limit > 0) list = list.slice(0, limit);

        const sig = JSON.stringify(list) + '|' + today;
        if (sig === lastRenderedPayloadSig) return;
        const hadPreviousSync = lastRenderedPayloadSig !== null;
        lastRenderedPayloadSig = sig;

        const fragment = document.createDocumentFragment();
        list.forEach(function (offer) {
          fragment.appendChild(createOfferElement(offer, today));
        });
        grid.innerHTML = '';
        if (list.length > 0) {
          grid.appendChild(fragment);
        } else if (!emptyState) {
          const emptyMsg = document.createElement('p');
          emptyMsg.className = 'section-subtitle';
          emptyMsg.textContent = 'لا توجد عروض متاحة حاليًا — تابعنا قريبًا لأحدث العروض.';
          grid.appendChild(emptyMsg);
        }
        updateCountsAndFilter();
        if (isAutoPoll && hadPreviousSync) {
          showLiveUpdateToast();
        }
      })
      .catch(function () {})
      .finally(function () {
        offersSyncInFlight = false;
      });
  }

  syncOffers(false);

  // Auto-refresh offers live every 12 seconds while tab is visible (and on tab focus)
  setInterval(function () {
    if (document.visibilityState === 'visible') {
      syncOffers(true);
    }
  }, 12000);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      syncOffers(true);
    }
  });
  window.addEventListener('focus', function () {
    syncOffers(true);
  });
})();
