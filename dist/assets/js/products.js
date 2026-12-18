/**
 * صفحة المنتجات والأسعار — الفكرة 3 (الهجين: بطاقات بالصور + قائمة أسعار سريعة + بحث عربي ذكي + حاسبة مشتريات)
 * متزامنة لحظيًا مع العروض والأقسام وتحديثات لوحة التحكم كل 12 ثانية.
 */
(function () {
  const grid = document.querySelector('[data-products-grid]');
  if (!grid) return;

  const isHomePreview = grid.hasAttribute('data-products-preview');
  const previewLimit = Number(grid.getAttribute('data-limit')) || 0;

  const searchInput = document.getElementById('products-search');
  const countPill = document.getElementById('products-results-count');
  const catTabsWrap = document.getElementById('products-cat-tabs');
  const hideOosInput = document.getElementById('products-hide-oos');
  const emptyState = document.getElementById('products-empty-state');
  const resetBtn = document.getElementById('products-reset-filters');

  // Shopping List Calculator Elements
  const calcBar = document.getElementById('shopping-calc-bar');
  const calcBarCount = document.getElementById('calc-bar-count');
  const calcBarTotal = document.getElementById('calc-bar-total');
  const calcOpenBtn = document.getElementById('calc-open-drawer-btn');
  const calcClearQuickBtn = document.getElementById('calc-clear-quick-btn');
  const calcModal = document.getElementById('shopping-calc-modal');
  const calcCloseBtn = document.getElementById('calc-close-modal-btn');
  const calcItemsWrap = document.getElementById('calc-modal-items');
  const calcModalTotal = document.getElementById('calc-modal-total');
  const calcPrintBtn = document.getElementById('calc-print-btn');
  const calcPrintSheet = document.getElementById('shopping-calc-print-sheet');
  const calcCopyBtn = document.getElementById('calc-copy-btn');
  const calcClearBtn = document.getElementById('calc-clear-btn');
  const calcCopyFeedback = document.getElementById('calc-copy-feedback');

  const CALC_STORAGE_KEY = 'algalaa_shopping_list_v1';

  let products = [];
  let categories = [];
  let offers = [];
  let activeCat = 'all';
  let viewMode = 'cards'; // 'cards' | 'list'
  let searchQuery = '';
  let hideOos = false;
  let lastDataSig = null;
  let syncInFlight = false;

  // Read ?category=... from URL if navigated from /categories
  try {
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get('category');
    if (catParam) activeCat = catParam;
  } catch (_) {}

  // Shopping list: { [productId]: { qty: number } }
  let shoppingList = {};
  try {
    shoppingList = JSON.parse(localStorage.getItem(CALC_STORAGE_KEY) || '{}') || {};
  } catch (_) {
    shoppingList = {};
  }

  function saveShoppingList() {
    try {
      localStorage.setItem(CALC_STORAGE_KEY, JSON.stringify(shoppingList));
    } catch (_) {}
  }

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

  function isOfferActive(offer, today) {
    if (!offer || offer.status === 'ended' || offer.soldOut === true) return false;
    if (offer.startsAt && today < offer.startsAt) return false;
    if (offer.endsAt && today > offer.endsAt) return false;
    return true;
  }

  function isWeightUnit(unit) {
    const u = String(unit || '').trim();
    return u.includes('كيلو') || u.toLowerCase() === 'kg';
  }

  function formatQtyLabel(qty, unit) {
    if (isWeightUnit(unit)) {
      if (qty === 0.25) return 'ربع كيلو';
      if (qty === 0.5) return 'نص كيلو';
      if (qty === 0.75) return 'كيلو إلا ربع';
      if (qty === 1) return '1 كيلو';
      return qty + ' كيلو';
    }
    return qty + ' ' + (unit || 'قطعة');
  }

  function formatPrice(num) {
    const rounded = Math.round(Number(num) * 100) / 100;
    return rounded.toLocaleString('ar-EG') + ' ج.م';
  }

  function getActiveOfferMap() {
    const today = getTodayCairoIso();
    const map = {};
    offers.forEach(function (o) {
      if (o.linkedProductId && isOfferActive(o, today)) {
        map[o.linkedProductId] = o;
      }
    });
    return map;
  }

  function getCategoryName(catId) {
    const found = categories.find(function (c) {
      return c.id === catId;
    });
    return (found && found.name) || 'منتجات الجلاء';
  }

  function getEffectiveUnitPrice(prod, activeOfferMap) {
    const linked = activeOfferMap[prod.id];
    const basePrice = Number(prod.price);
    if (
      prod.status === 'available' &&
      linked &&
      linked.offerPrice !== null &&
      linked.offerPrice !== undefined &&
      Number(linked.offerPrice) >= 0
    ) {
      return {
        current: Number(linked.offerPrice),
        old: basePrice > Number(linked.offerPrice) ? basePrice : null,
        offer: linked,
      };
    }
    return {
      current: basePrice,
      old: null,
      offer: prod.status === 'available' ? linked || null : null,
    };
  }

  function showLiveToast(msg) {
    let t = document.querySelector('[data-products-live-toast]');
    if (!t) {
      t = document.createElement('div');
      t.setAttribute('data-products-live-toast', '');
      t.setAttribute('role', 'status');
      t.style.cssText =
        'position:fixed;bottom:84px;left:50%;transform:translateX(-50%);z-index:1001;' +
        'background:#170f09;color:#f5ebd6;border:1px solid #d2a44c;border-radius:999px;' +
        'padding:0.55rem 1.25rem;font-weight:700;font-size:0.9rem;box-shadow:0 10px 28px rgba(0,0,0,0.28);';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(function () {
      t.hidden = true;
    }, 3500);
  }

  function renderCategoryTabs() {
    if (!catTabsWrap) return;
    catTabsWrap.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'filter-tab' + (activeCat === 'all' ? ' is-active' : '');
    allBtn.setAttribute('role', 'tab');
    allBtn.setAttribute('aria-selected', String(activeCat === 'all'));
    allBtn.setAttribute('data-cat-filter', 'all');
    allBtn.textContent = 'الكل';
    catTabsWrap.appendChild(allBtn);

    categories
      .filter(function (c) {
        return c.id !== 'wholesale-retail';
      })
      .forEach(function (c) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-tab' + (activeCat === c.id ? ' is-active' : '');
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(activeCat === c.id));
        btn.setAttribute('data-cat-filter', c.id);
        btn.textContent = c.name;
        catTabsWrap.appendChild(btn);
      });
  }

  function updateCalculatorUI() {
    if (!calcBar) return;
    const activeOfferMap = getActiveOfferMap();
    const prodMap = {};
    products.forEach(function (p) {
      prodMap[p.id] = p;
    });

    const entries = Object.keys(shoppingList)
      .map(function (id) {
        const prod = prodMap[id];
        if (!prod || prod.status === 'hidden') return null;
        return { prod: prod, qty: Number(shoppingList[id].qty) || 1 };
      })
      .filter(Boolean);

    if (entries.length === 0) {
      calcBar.hidden = true;
      if (calcModal && !calcModal.hidden) calcModal.hidden = true;
      return;
    }

    let total = 0;
    entries.forEach(function (entry) {
      if (entry.prod.status === 'available') {
        const pricing = getEffectiveUnitPrice(entry.prod, activeOfferMap);
        total += pricing.current * entry.qty;
      }
    });

    calcBarCount.textContent = entries.length + (entries.length === 1 ? ' صنف في ورقة مشترياتك' : ' أصناف في ورقة مشترياتك');
    calcBarTotal.textContent = formatPrice(total);
    calcBar.hidden = false;

    if (calcItemsWrap) {
      calcItemsWrap.innerHTML = '';
      entries.forEach(function (entry) {
        const p = entry.prod;
        const pricing = getEffectiveUnitPrice(p, activeOfferMap);
        const isAvailable = p.status === 'available';
        const lineTotal = isAvailable ? pricing.current * entry.qty : 0;

        const row = document.createElement('div');
        row.className = 'calc-item-row' + (isAvailable ? '' : ' is-unavailable');

        const info = document.createElement('div');
        info.className = 'calc-item-info';
        const nameEl = document.createElement('strong');
        nameEl.textContent = p.name;
        const metaEl = document.createElement('span');
        if (!isAvailable) {
          metaEl.className = 'calc-warn-text';
          metaEl.textContent =
            p.status === 'out_of_stock' ? 'نفذت الكمية مؤقتًا من الفرع' : 'جاري تحديث السعر حاليًا';
        } else {
          metaEl.textContent =
            formatQtyLabel(entry.qty, p.unit) +
            ' × ' +
            formatPrice(pricing.current) +
            (pricing.offer ? ' (سعر العرض)' : '');
        }
        info.appendChild(nameEl);
        info.appendChild(metaEl);

        const right = document.createElement('div');
        right.className = 'calc-item-right';

        const qtyControls = document.createElement('div');
        qtyControls.className = 'calc-qty-controls';
        const step = isWeightUnit(p.unit) ? 0.25 : 1;

        const minusBtn = document.createElement('button');
        minusBtn.type = 'button';
        minusBtn.className = 'calc-qty-btn';
        minusBtn.textContent = '−';
        minusBtn.addEventListener('click', function () {
          const next = Math.round((entry.qty - step) * 100) / 100;
          if (next <= 0) {
            delete shoppingList[p.id];
          } else {
            shoppingList[p.id] = { qty: next };
          }
          saveShoppingList();
          updateCalculatorUI();
          renderCatalog();
        });

        const qtyVal = document.createElement('span');
        qtyVal.className = 'calc-qty-val';
        qtyVal.textContent = formatQtyLabel(entry.qty, p.unit);

        const plusBtn = document.createElement('button');
        plusBtn.type = 'button';
        plusBtn.className = 'calc-qty-btn';
        plusBtn.textContent = '+';
        plusBtn.addEventListener('click', function () {
          const next = Math.round((entry.qty + step) * 100) / 100;
          shoppingList[p.id] = { qty: next };
          saveShoppingList();
          updateCalculatorUI();
          renderCatalog();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'calc-remove-btn';
        delBtn.setAttribute('aria-label', 'إزالة');
        delBtn.textContent = '×';
        delBtn.addEventListener('click', function () {
          delete shoppingList[p.id];
          saveShoppingList();
          updateCalculatorUI();
          renderCatalog();
        });

        qtyControls.appendChild(minusBtn);
        qtyControls.appendChild(qtyVal);
        qtyControls.appendChild(plusBtn);

        const sub = document.createElement('strong');
        sub.className = 'calc-item-subtotal';
        sub.textContent = isAvailable ? formatPrice(lineTotal) : '—';

        right.appendChild(qtyControls);
        right.appendChild(sub);
        right.appendChild(delBtn);

        row.appendChild(info);
        row.appendChild(right);
        calcItemsWrap.appendChild(row);
      });
    }

    if (calcModalTotal) {
      calcModalTotal.textContent = formatPrice(total);
    }
  }

  function addProductToCalc(prod, qtyOverride) {
    if (prod.status !== 'available') return;
    const defaultQty = qtyOverride || (isWeightUnit(prod.unit) ? 0.5 : 1);
    if (shoppingList[prod.id]) {
      const step = qtyOverride || (isWeightUnit(prod.unit) ? 0.25 : 1);
      shoppingList[prod.id].qty = Math.round((Number(shoppingList[prod.id].qty) + step) * 100) / 100;
    } else {
      shoppingList[prod.id] = { qty: defaultQty };
    }
    saveShoppingList();
    updateCalculatorUI();
    renderCatalog();
  }

  function renderCatalog() {
    const activeOfferMap = getActiveOfferMap();
    let list = products.filter(function (p) {
      return p.status !== 'hidden';
    });

    if (isHomePreview) {
      list = list
        .filter(function (p) {
          return p.status === 'available';
        })
        .sort(function (a, b) {
          return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
        });
      if (previewLimit > 0) list = list.slice(0, previewLimit);
    } else {
      if (activeCat !== 'all') {
        list = list.filter(function (p) {
          return p.categoryId === activeCat;
        });
      }
      if (hideOos) {
        list = list.filter(function (p) {
          return p.status === 'available';
        });
      }
      if (searchQuery && window.AlgalaaSearch) {
        list = window.AlgalaaSearch.searchItems(list, searchQuery, function (p) {
          return [p.name, getCategoryName(p.categoryId), p.description || '', p.unit || ''];
        });
      } else {
        const rank = { available: 0, paused: 1, out_of_stock: 2 };
        list = list.slice().sort(function (a, b) {
          const ra = rank[a.status] !== undefined ? rank[a.status] : 0;
          const rb = rank[b.status] !== undefined ? rank[b.status] : 0;
          if (ra !== rb) return ra - rb;
          const oa = activeOfferMap[a.id] ? 0 : 1;
          const ob = activeOfferMap[b.id] ? 0 : 1;
          if (oa !== ob) return oa - ob;
          return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
        });
      }
    }

    if (countPill) {
      countPill.textContent = list.length + (list.length === 1 ? ' صنف' : ' صنف');
    }

    grid.className = isHomePreview
      ? 'products-grid'
      : viewMode === 'list'
        ? 'products-list-view'
        : 'products-grid';
    grid.innerHTML = '';

    if (isHomePreview) {
      const homeSection = grid.closest('[data-home-section="products"]');
      if (homeSection && list.length === 0) {
        homeSection.hidden = true;
        return;
      }
      if (homeSection && list.length > 0 && !homeSection.hasAttribute('data-maint-hidden')) {
        homeSection.hidden = false;
      }
    }

    if (list.length === 0) {
      if (emptyState) emptyState.hidden = false;
      return;
    }
    if (emptyState) emptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    list.forEach(function (p) {
      const pricing = getEffectiveUnitPrice(p, activeOfferMap);
      const isOut = p.status === 'out_of_stock';
      const isPaused = p.status === 'paused';
      const isAvailable = p.status === 'available';
      const inList = shoppingList[p.id];

      const card = document.createElement('article');
      card.className =
        (viewMode === 'list' && !isHomePreview ? 'product-row-card' : 'product-card') +
        ' is-' +
        p.status +
        (pricing.offer ? ' has-offer' : '');
      card.setAttribute('data-product-id', p.id);

      if (viewMode === 'cards' || isHomePreview) {
        const media = document.createElement('div');
        media.className = p.image ? 'product-media' : 'product-media product-media-placeholder';
        const img = document.createElement('img');
        img.src = p.image || '/assets/img/logo-algalaa-sm.webp';
        img.alt = p.name + ' — مؤسسة الجلاء';
        img.width = p.image ? 480 : 96;
        img.height = p.image ? 340 : 96;
        img.loading = 'lazy';
        img.decoding = 'async';
        media.appendChild(img);

        const badge = document.createElement('span');
        if (isOut) {
          badge.className = 'status-badge badge-ended';
          badge.textContent = 'نفذت الكمية مؤقتًا';
        } else if (isPaused) {
          badge.className = 'status-badge badge-upcoming';
          badge.textContent = 'جاري تحديث السعر';
        } else if (pricing.offer) {
          badge.className = 'status-badge badge-active';
          badge.textContent = '🔥 عليه عرض الآن';
        } else {
          badge.className = 'status-badge badge-active';
          badge.textContent = 'متوفر';
        }
        media.appendChild(badge);
        card.appendChild(media);
      }

      const body = document.createElement('div');
      body.className = 'product-body';

      const topMeta = document.createElement('div');
      topMeta.className = 'product-meta-line';
      const catLabel = document.createElement('span');
      catLabel.className = 'product-cat-label';
      catLabel.textContent = getCategoryName(p.categoryId);
      topMeta.appendChild(catLabel);

      if (viewMode === 'list' && !isHomePreview) {
        const inlineBadge = document.createElement('span');
        inlineBadge.className =
          'product-inline-status ' +
          (isOut ? 'is-out' : isPaused ? 'is-paused' : pricing.offer ? 'is-offer' : 'is-ok');
        inlineBadge.textContent = isOut
          ? 'نفذت الكمية'
          : isPaused
            ? 'جاري تحديث السعر'
            : pricing.offer
              ? '🔥 عرض'
              : 'متوفر';
        topMeta.appendChild(inlineBadge);
      }
      body.appendChild(topMeta);

      const title = document.createElement('h3');
      title.className = 'product-title';
      title.textContent = p.name;
      body.appendChild(title);

      if (p.description && (viewMode === 'cards' || isHomePreview)) {
        const desc = document.createElement('p');
        desc.className = 'product-desc';
        desc.textContent = p.description;
        body.appendChild(desc);
      }

      const priceRow = document.createElement('div');
      priceRow.className = 'product-price-row';
      if (isPaused) {
        const pausedEl = document.createElement('span');
        pausedEl.className = 'product-price-paused';
        pausedEl.textContent = 'جاري تحديث السعر الآن...';
        priceRow.appendChild(pausedEl);
      } else {
        const pGroup = document.createElement('div');
        pGroup.className = 'product-price-group';
        if (pricing.old) {
          const oldEl = document.createElement('span');
          oldEl.className = 'product-price-old';
          oldEl.textContent = formatPrice(pricing.old);
          pGroup.appendChild(oldEl);
        }
        const nowEl = document.createElement('strong');
        nowEl.className = 'product-price-now';
        nowEl.textContent = formatPrice(pricing.current);
        const unitEl = document.createElement('span');
        unitEl.className = 'product-unit';
        unitEl.textContent = '/ ' + (p.unit || 'كيلو');
        pGroup.appendChild(nowEl);
        pGroup.appendChild(unitEl);
        priceRow.appendChild(pGroup);
      }
      body.appendChild(priceRow);

      if (!isHomePreview) {
        const actions = document.createElement('div');
        actions.className = 'product-card-actions';

        if (!isAvailable) {
          const disabledBtn = document.createElement('button');
          disabledBtn.type = 'button';
          disabledBtn.className = 'btn btn-outline btn-sm';
          disabledBtn.disabled = true;
          disabledBtn.textContent = isOut ? 'غير متوفر حاليًا' : 'قيد التحديث';
          actions.appendChild(disabledBtn);
        } else if (inList) {
          const addedWrap = document.createElement('div');
          addedWrap.className = 'product-in-calc';
          const step = isWeightUnit(p.unit) ? 0.25 : 1;

          const minus = document.createElement('button');
          minus.type = 'button';
          minus.className = 'calc-qty-btn';
          minus.textContent = '−';
          minus.addEventListener('click', function () {
            const next = Math.round((Number(inList.qty) - step) * 100) / 100;
            if (next <= 0) delete shoppingList[p.id];
            else shoppingList[p.id] = { qty: next };
            saveShoppingList();
            updateCalculatorUI();
            renderCatalog();
          });

          const lbl = document.createElement('span');
          lbl.className = 'product-in-calc-qty';
          lbl.textContent = 'في قائمتك: ' + formatQtyLabel(inList.qty, p.unit);

          const plus = document.createElement('button');
          plus.type = 'button';
          plus.className = 'calc-qty-btn';
          plus.textContent = '+';
          plus.addEventListener('click', function () {
            addProductToCalc(p, step);
          });

          addedWrap.appendChild(minus);
          addedWrap.appendChild(lbl);
          addedWrap.appendChild(plus);
          actions.appendChild(addedWrap);
        } else {
          if (isWeightUnit(p.unit) && viewMode === 'cards') {
            const weights = [
              { label: '+ ربع', q: 0.25 },
              { label: '+ نص', q: 0.5 },
              { label: '+ كيلو', q: 1 },
            ];
            weights.forEach(function (w) {
              const wb = document.createElement('button');
              wb.type = 'button';
              wb.className = 'btn btn-outline btn-sm weight-quick-btn';
              wb.textContent = w.label;
              wb.addEventListener('click', function () {
                addProductToCalc(p, w.q);
              });
              actions.appendChild(wb);
            });
          } else {
            const addBtn = document.createElement('button');
            addBtn.type = 'button';
            addBtn.className = 'btn btn-gold btn-sm';
            addBtn.textContent = '+ أضف لقائمة مشترياتي';
            addBtn.addEventListener('click', function () {
              addProductToCalc(p);
            });
            actions.appendChild(addBtn);
          }
        }
        body.appendChild(actions);
      }

      card.appendChild(body);
      fragment.appendChild(card);
    });

    grid.appendChild(fragment);
  }

  // Event bindings
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      searchQuery = searchInput.value.trim();
      renderCatalog();
    });
  }

  if (catTabsWrap) {
    catTabsWrap.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-cat-filter]');
      if (!btn) return;
      activeCat = btn.getAttribute('data-cat-filter') || 'all';
      renderCategoryTabs();
      renderCatalog();
    });
  }

  document.querySelectorAll('[data-view-mode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      viewMode = btn.getAttribute('data-view-mode') || 'cards';
      document.querySelectorAll('[data-view-mode]').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      renderCatalog();
    });
  });

  if (hideOosInput) {
    hideOosInput.addEventListener('change', function () {
      hideOos = hideOosInput.checked;
      renderCatalog();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      activeCat = 'all';
      searchQuery = '';
      hideOos = false;
      if (searchInput) searchInput.value = '';
      if (hideOosInput) hideOosInput.checked = false;
      renderCategoryTabs();
      renderCatalog();
    });
  }

  if (calcOpenBtn && calcModal) {
    calcOpenBtn.addEventListener('click', function () {
      updateCalculatorUI();
      calcModal.hidden = false;
    });
  }
  if (calcCloseBtn && calcModal) {
    calcCloseBtn.addEventListener('click', function () {
      calcModal.hidden = true;
    });
  }
  if (calcModal) {
    calcModal.addEventListener('click', function (e) {
      if (e.target === calcModal) calcModal.hidden = true;
    });
  }
  function clearShoppingList() {
    shoppingList = {};
    saveShoppingList();
    updateCalculatorUI();
    renderCatalog();
  }
  if (calcClearBtn) calcClearBtn.addEventListener('click', clearShoppingList);
  if (calcClearQuickBtn) calcClearQuickBtn.addEventListener('click', clearShoppingList);

  if (calcPrintBtn) {
    calcPrintBtn.addEventListener('click', function () {
      const activeOfferMap = getActiveOfferMap();
      const prodMap = {};
      products.forEach(function (p) {
        prodMap[p.id] = p;
      });
      const rows = [];
      let total = 0;
      Object.keys(shoppingList).forEach(function (id) {
        const p = prodMap[id];
        if (!p || p.status !== 'available') return;
        const qty = Number(shoppingList[id].qty) || 1;
        const pricing = getEffectiveUnitPrice(p, activeOfferMap);
        const sub = pricing.current * qty;
        total += sub;
        rows.push({
          name: p.name,
          qtyLabel: formatQtyLabel(qty, p.unit),
          unitPrice: formatPrice(pricing.current) + (pricing.offer ? ' (عرض)' : ''),
          sub: formatPrice(sub),
        });
      });
      if (rows.length === 0) return;

      if (calcPrintSheet) {
        const dateStr = new Intl.DateTimeFormat('ar-EG', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date());

        calcPrintSheet.innerHTML = '';

        const header = document.createElement('div');
        header.className = 'print-sheet-head';
        const logo = document.createElement('img');
        logo.src = '/assets/img/logo-algalaa-sm.webp';
        logo.alt = 'لوجو مؤسسة الجلاء';
        logo.width = 64;
        logo.height = 64;
        const headText = document.createElement('div');
        const h1 = document.createElement('h2');
        h1.textContent = 'ورقة مشترياتي — مؤسسة الجلاء (مقلة وبقالة الجلاء)';
        const subMeta = document.createElement('p');
        subMeta.textContent =
          'الشرقية - كفر صقر - شارع الجلاء بجوار عمر أفندي  •  01060080105  •  algalaa.com  •  ' + dateStr;
        headText.appendChild(h1);
        headText.appendChild(subMeta);
        header.appendChild(logo);
        header.appendChild(headText);
        calcPrintSheet.appendChild(header);

        const table = document.createElement('table');
        table.className = 'print-sheet-table';
        const thead = document.createElement('thead');
        thead.innerHTML =
          '<tr><th>الصنف</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr>';
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        rows.forEach(function (r) {
          const tr = document.createElement('tr');
          [r.name, r.qtyLabel, r.unitPrice, r.sub].forEach(function (cell) {
            const td = document.createElement('td');
            td.textContent = cell;
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        calcPrintSheet.appendChild(table);

        const totalBox = document.createElement('div');
        totalBox.className = 'print-sheet-total';
        totalBox.textContent = 'الإجمالي التقديري: ' + formatPrice(total);
        calcPrintSheet.appendChild(totalBox);

        const foot = document.createElement('div');
        foot.className = 'print-sheet-note';
        const noteP = document.createElement('p');
        noteP.style.margin = '0 0 0.3rem';
        noteP.textContent =
          'تنبيه هام: هذه الأسعار مسجّلة وقت طباعة هذه الورقة فقط (' +
          dateStr +
          ')، وتخضع للتغيير حسب تحديثات السوق؛ وفي حال وجود أي اختلاف عند الزيارة يكون السعر المعتمد هو السعر الحالي وقت الشراء داخل فرع مؤسسة الجلاء.';
        const domainP = document.createElement('p');
        domainP.className = 'print-sheet-domain';
        domainP.textContent = 'algalaa.com';
        foot.appendChild(noteP);
        foot.appendChild(domainP);
        calcPrintSheet.appendChild(foot);
      }

      window.print();
    });
  }

  if (calcCopyBtn) {
    calcCopyBtn.addEventListener('click', async function () {
      const activeOfferMap = getActiveOfferMap();
      const prodMap = {};
      products.forEach(function (p) {
        prodMap[p.id] = p;
      });
      const lines = ['قائمة مشترياتي — مؤسسة الجلاء (كفر صقر):'];
      let total = 0;
      Object.keys(shoppingList).forEach(function (id) {
        const p = prodMap[id];
        if (!p || p.status !== 'available') return;
        const qty = Number(shoppingList[id].qty) || 1;
        const pricing = getEffectiveUnitPrice(p, activeOfferMap);
        const sub = pricing.current * qty;
        total += sub;
        lines.push('• ' + p.name + ' (' + formatQtyLabel(qty, p.unit) + ') = ' + formatPrice(sub));
      });
      lines.push('الإجمالي التقديري: ' + formatPrice(total));
      lines.push(
        'تنبيه هام: هذه الأسعار مسجّلة وقت إنشاء القائمة فقط، وفي حال وجود أي اختلاف عند الزيارة يكون السعر المعتمد هو السعر الحالي وقت الشراء داخل فرع مؤسسة الجلاء.'
      );
      lines.push('الموقع الرسمي: https://algalaa.com');
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        if (calcCopyFeedback) {
          calcCopyFeedback.textContent = 'تم نسخ ورقة المشتريات بنجاح! تقدر تلصقها في الملاحظات أو تبعتها لأهلك.';
          calcCopyFeedback.hidden = false;
        }
      } catch (_) {
        if (calcCopyFeedback) {
          calcCopyFeedback.textContent = lines.join(' | ');
          calcCopyFeedback.hidden = false;
        }
      }
    });
  }

  // Live sync products + offers + categories every 12 seconds
  async function syncAll(isAutoPoll) {
    if (syncInFlight) return;
    syncInFlight = true;
    try {
      const [pRes, oRes, cRes] = await Promise.all([
        fetch('/data/products.json', { cache: 'no-store' }),
        fetch('/data/offers.json', { cache: 'no-store' }),
        fetch('/data/categories.json', { cache: 'no-store' }),
      ]);
      const pJson = pRes.ok ? await pRes.json() : { items: [] };
      const oJson = oRes.ok ? await oRes.json() : { offers: [] };
      const cJson = cRes.ok ? await cRes.json() : { items: [] };

      const nextProducts = Array.isArray(pJson.items) ? pJson.items : [];
      const nextOffers = Array.isArray(oJson.offers) ? oJson.offers : [];
      const nextCats = Array.isArray(cJson.items) ? cJson.items : [];

      const sig = JSON.stringify([nextProducts, nextOffers, nextCats]);
      if (sig === lastDataSig) return;
      const hadPrev = lastDataSig !== null;
      lastDataSig = sig;

      products = nextProducts;
      offers = nextOffers;
      categories = nextCats;

      renderCategoryTabs();
      renderCatalog();
      updateCalculatorUI();

      if (isAutoPoll && hadPrev && !isHomePreview) {
        showLiveToast('✨ تم تحديث المنتجات والأسعار الآن');
      }
    } catch (_) {
    } finally {
      syncInFlight = false;
    }
  }

  syncAll(false);
  setInterval(function () {
    if (document.visibilityState === 'visible') syncAll(true);
  }, 12000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') syncAll(true);
  });
  window.addEventListener('focus', function () {
    syncAll(true);
  });
})();
