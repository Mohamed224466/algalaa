(function () {
  const portalMode = document.body.getAttribute('data-portal-mode') === 'developer' ? 'developer' : 'admin';
  const isDevPortal = portalMode === 'developer';
  const authBase = isDevPortal ? '/api/developer' : '/api/admin';

  const loginView = document.getElementById('admin-login-view');
  const dashView = document.getElementById('admin-dashboard-view');
  const loginForm = document.getElementById('admin-login-form');
  const loginError = document.getElementById('admin-login-error');
  const logoutBtn = document.getElementById('admin-logout-btn');
  const roleBadgeEl = document.getElementById('admin-role-badge');
  const toastEl = document.getElementById('admin-toast');

  const state = {
    role: portalMode,
    complaints: [],
    products: [],
    offers: [],
    categories: [],
    faq: [],
    settings: {},
    notifications: {},
    developer: null,
  };

  const baseDocumentTitle = document.title;
  let lastSeenMaxComplaintId = null;
  let lastComplaintsSig = '';
  let lastProductsSig = '';
  let lastOffersSig = '';
  let lastCategoriesSig = '';
  let lastFaqSig = '';
  let pollTimer = null;
  let swRegistration = null;
  let sharedAudioCtx = null;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(function (reg) {
        swRegistration = reg;
      })
      .catch(function () {});
  }

  function unlockAudio() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
      if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(function () {});
      }
      return sharedAudioCtx;
    } catch (_) {
      return null;
    }
  }

  document.addEventListener(
    'pointerdown',
    function () {
      unlockAudio();
    },
    { once: true, passive: true }
  );

  function playAlertSound() {
    try {
      if (navigator.vibrate) {
        navigator.vibrate([220, 100, 220]);
      }
      const ctx = unlockAudio();
      if (!ctx) return;
      [880, 1174.66].forEach(function (freq, idx) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = ctx.currentTime + idx * 0.16;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.24, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } catch (_) {}
  }

  function updateBrowserAlertButton() {
    const btn = document.getElementById('enable-browser-alerts-btn');
    if (!btn) return;
    if (!('Notification' in window)) {
      btn.textContent = '🔔 التنبيه الصوتي والاهتزاز مفعّل';
      return;
    }
    if (Notification.permission === 'granted') {
      btn.textContent = '🔔 إشعارات المتصفح والموبايل مفعّلة ✓';
      btn.className = 'btn btn-whatsapp btn-sm';
    } else if (Notification.permission === 'denied') {
      btn.textContent = '🔕 إشعارات المتصفح محظورة (الصوت شغال)';
      btn.className = 'btn btn-outline btn-sm';
    } else {
      btn.textContent = '🔔 تفعيل إشعارات المتصفح والصوت';
      btn.className = 'btn btn-gold btn-sm';
    }
  }

  async function showSystemNotification(title, body, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opts = {
      body: body,
      icon: '/assets/img/favicon-192.png',
      badge: '/assets/img/favicon-96.png',
      dir: 'rtl',
      lang: 'ar',
      tag: tag || 'algalaa-complaint',
      renotify: true,
      vibrate: [220, 100, 220],
      data: { url: isDevPortal ? '/dev-hookmedia' : '/admin' },
    };
    try {
      const reg = swRegistration || (navigator.serviceWorker && (await navigator.serviceWorker.ready));
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, opts);
        return;
      }
    } catch (_) {}
    try {
      const n = new Notification(title, opts);
      n.onclick = function () {
        window.focus();
        n.close();
      };
    } catch (_) {}
  }

  function triggerNewComplaintAlert(newItems) {
    if (!Array.isArray(newItems) || newItems.length === 0) return;
    playAlertSound();
    const latest = newItems[0];
    const banner = document.getElementById('new-complaint-banner');
    const bannerText = document.getElementById('new-complaint-banner-text');
    if (banner && bannerText) {
      bannerText.textContent =
        newItems.length === 1
          ? '🔔 وصلت شكوى جديدة #' + latest.id + ' من ' + latest.name + ' (' + latest.phone + ')'
          : '🔔 وصلت ' + newItems.length + ' شكاوى جديدة في لوحة التحكم!';
      banner.hidden = false;
    }
    const title =
      newItems.length === 1
        ? 'شكوى جديدة #' + latest.id + ' — مؤسسة الجلاء'
        : newItems.length + ' شكاوى جديدة — مؤسسة الجلاء';
    const body =
      latest.name + ' (' + latest.phone + '): ' + String(latest.message || '').slice(0, 120);
    showSystemNotification(title, body, 'algalaa-complaint-' + latest.id);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  let pollInFlight = false;
  async function syncDashboardSilently() {
    if (dashView.hidden || pollInFlight) return;
    pollInFlight = true;
    try {
      const data = await api('/api/admin/overview');
      const nextComplaints = data.complaints || [];
      const nextProducts = data.products || [];
      const nextOffers = data.offers || [];
      const nextCategories = data.categories || [];
      const nextFaq = data.faq || [];

      const maxId = nextComplaints.reduce(function (m, c) {
        const n = Number(c.id) || 0;
        return n > m ? n : m;
      }, 0);

      const added =
        lastSeenMaxComplaintId !== null && maxId > lastSeenMaxComplaintId
          ? nextComplaints.filter(function (c) {
              return (Number(c.id) || 0) > lastSeenMaxComplaintId;
            })
          : [];

      if (maxId > (lastSeenMaxComplaintId || 0)) {
        lastSeenMaxComplaintId = maxId;
      }

      const activeEl = document.activeElement;
      const isEditingInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT');

      const nextCompSig = JSON.stringify(nextComplaints);
      if (nextCompSig !== lastComplaintsSig) {
        lastComplaintsSig = nextCompSig;
        state.complaints = nextComplaints;
        const typingInComplaints =
          isEditingInput && activeEl.closest && activeEl.closest('#panel-complaints');
        if (!typingInComplaints) {
          renderComplaints();
        }
      }

      const nextProdSig = JSON.stringify(nextProducts);
      if (nextProdSig !== lastProductsSig) {
        lastProductsSig = nextProdSig;
        state.products = nextProducts;
        const typingInProducts =
          isEditingInput && activeEl.closest && activeEl.closest('#panel-products');
        if (!typingInProducts) {
          renderProducts();
          populateOfferProductDropdown();
        }
      }

      const nextOffSig = JSON.stringify(nextOffers);
      if (nextOffSig !== lastOffersSig) {
        lastOffersSig = nextOffSig;
        state.offers = nextOffers;
        renderOffers();
      }

      const nextCatSig = JSON.stringify(nextCategories);
      if (nextCatSig !== lastCategoriesSig) {
        lastCategoriesSig = nextCatSig;
        state.categories = nextCategories;
        renderCategories();
      }

      const nextFaqSig = JSON.stringify(nextFaq);
      if (nextFaqSig !== lastFaqSig) {
        lastFaqSig = nextFaqSig;
        state.faq = nextFaq;
        renderFaq();
      }

      updateStats();
      if (added.length > 0) {
        triggerNewComplaintAlert(added);
      }
    } catch (_) {
    } finally {
      pollInFlight = false;
    }
  }

  function startPolling() {
    stopPolling();
    pollTimer = setInterval(function () {
      if (document.visibilityState === 'visible') {
        syncDashboardSilently();
      }
    }, 8000);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && !dashView.hidden) {
      syncDashboardSilently();
    }
  });
  window.addEventListener('focus', function () {
    if (!dashView.hidden) {
      syncDashboardSilently();
    }
  });

  let toastTimer = null;
  function showToast(msg, isError) {
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.className = 'admin-toast ' + (isError ? 'is-err' : 'is-ok');
    toastEl.hidden = false;
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 3500);
  }

  async function api(url, options) {
    const res = await fetch(
      url,
      Object.assign(
        {
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          credentials: 'same-origin',
        },
        options || {}
      )
    );
    const data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok) {
      if (res.status === 401) showLogin();
      throw new Error(data.error || 'حدث خطأ أثناء الاتصال بالخادم');
    }
    return data;
  }

  function showLogin() {
    stopPolling();
    document.title = baseDocumentTitle;
    loginView.hidden = false;
    dashView.hidden = true;
    logoutBtn.hidden = true;
    if (roleBadgeEl) roleBadgeEl.hidden = true;
  }

  function showDashboard() {
    loginView.hidden = true;
    dashView.hidden = false;
    logoutBtn.hidden = false;
    if (roleBadgeEl) {
      roleBadgeEl.textContent = isDevPortal ? 'صلاحية: المطور (Hook & Code)' : 'صلاحية: إدارة المحل';
      roleBadgeEl.hidden = false;
    }
    updateBrowserAlertButton();
    startPolling();
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch (_) {
      return iso;
    }
  }

  function normalizeEgyptWhatsApp(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('00')) return digits.slice(2);
    if (digits.startsWith('20')) return digits;
    if (digits.startsWith('0')) return '2' + digits;
    return digits;
  }

  function buildComplaintReplyWhatsAppUrl(item, solutionText, selectedStatus) {
    const waPhone = normalizeEgyptWhatsApp(item.phone);
    const effectiveStatus = selectedStatus || item.status || 'in_progress';
    const isResolved = effectiveStatus === 'resolved';
    const statusLine = isResolved
      ? '✅ *حالة الشكوى:* تم الحل'
      : '⏳ *حالة الشكوى:* قيد المراجعة';
    const solution = (solutionText || '').trim();

    let replyLine = '';
    if (isResolved) {
      replyLine = solution
        ? '✨ *الرد والحل:* ' + solution
        : '✨ *الرد والحل:* تمت معالجة شكوى حضرتك وحلها بنجاح.';
    } else {
      replyLine = solution
        ? '💬 *رد الإدارة:* ' +
          solution +
          '\n📌 سيتم التواصل معك فور التأكد والانتهاء من المراجعة.'
        : '💬 *التحديث:* شكوى حضرتك قيد المراجعة حاليًا، وسيتم التواصل معك فور التأكد والانتهاء من المراجعة.';
    }

    const closingLine = isResolved
      ? '🙏 شكرًا لتواصلك مع مؤسسة الجلاء، ونسعد دائمًا بخدمتك.'
      : '🤝 شكرًا لتفهمك وثقتك في مؤسسة الجلاء.';

    const lines = [
      '👋 السلام عليكم أستاذ ' + item.name + '،',
      'نتواصل معك من إدارة *مؤسسة الجلاء* بخصوص شكوى حضرتك.',
      '',
      '📋 *رقم الشكوى:* #' + item.id,
      item.branch ? '📍 *الفرع:* ' + item.branch : null,
      statusLine,
      '📝 *تفاصيل الشكوى:* ' + item.message,
      replyLine,
      '',
      closingLine,
    ].filter(function (line) {
      return line !== null;
    });
    return 'https://wa.me/' + waPhone + '?text=' + encodeURIComponent(lines.join('\n'));
  }

  function updateStats() {
    const newCount = state.complaints.filter(function (c) {
      return c.status === 'new';
    }).length;
    document.getElementById('stat-new-complaints').textContent = String(newCount);
    document.getElementById('stat-total-complaints').textContent = String(state.complaints.length);
    const prodStatEl = document.getElementById('stat-products');
    if (prodStatEl) prodStatEl.textContent = String(state.products.length);
    const prodBadgeEl = document.getElementById('tab-badge-products');
    if (prodBadgeEl) prodBadgeEl.textContent = String(state.products.length);
    document.getElementById('stat-offers').textContent = String(state.offers.length);
    const offersBadgeEl = document.getElementById('tab-badge-offers');
    if (offersBadgeEl) offersBadgeEl.textContent = String(state.offers.length);
    document.getElementById('stat-categories').textContent = String(state.categories.length);
    document.getElementById('stat-faq').textContent = String(state.faq.length);
    document.getElementById('tab-badge-complaints').textContent = String(newCount);
    document.title =
      newCount > 0 ? '(' + newCount + ') شكوى جديدة | ' + baseDocumentTitle : baseDocumentTitle;
  }

  // ---- Complaints ----
  const STATUS_LABELS = {
    new: 'جديدة',
    in_progress: 'قيد المراجعة',
    resolved: 'تم الحل',
  };

  function renderComplaints() {
    const container = document.getElementById('complaints-admin-list');
    const filter = document.getElementById('complaints-status-filter').value;
    const list = state.complaints.filter(function (c) {
      return filter === 'all' || c.status === filter;
    });

    container.innerHTML = '';
    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'لا توجد شكاوى في هذا التصنيف حاليًا.';
      container.appendChild(empty);
      return;
    }

    list.forEach(function (item) {
      const card = document.createElement('article');
      card.className = 'admin-item-card' + (item.status === 'new' ? ' is-new' : '');

      const top = document.createElement('div');
      top.className = 'admin-item-top';

      const title = document.createElement('span');
      title.className = 'admin-item-title';
      title.textContent = 'شكوى #' + item.id + ' — ' + item.name;

      const pill = document.createElement('span');
      pill.className = 'admin-status-pill pill-' + (item.status || 'new');
      pill.textContent = STATUS_LABELS[item.status] || 'جديدة';

      top.appendChild(title);
      top.appendChild(pill);
      card.appendChild(top);

      const meta = document.createElement('div');
      meta.className = 'admin-item-meta';
      const phoneSpan = document.createElement('span');
      phoneSpan.textContent = 'الموبايل: ' + item.phone;
      const timeSpan = document.createElement('span');
      timeSpan.textContent = formatDateTime(item.createdAt);
      meta.appendChild(phoneSpan);
      if (item.branch) {
        const branchBadge = document.createElement('span');
        branchBadge.className = 'admin-branch-badge';
        branchBadge.textContent = 'الفرع: ' + item.branch;
        meta.appendChild(branchBadge);
      }
      meta.appendChild(timeSpan);
      card.appendChild(meta);

      const body = document.createElement('p');
      body.className = 'admin-item-body';
      body.textContent = item.message;
      card.appendChild(body);

      if (Array.isArray(item.images) && item.images.length > 0) {
        const gallery = document.createElement('div');
        gallery.className = 'admin-complaint-photos';
        item.images.forEach(function (url, idx) {
          const a = document.createElement('a');
          a.className = 'admin-complaint-photo';
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.title = 'عرض الصورة ' + (idx + 1) + ' بالحجم الكامل';
          const img = document.createElement('img');
          img.src = url;
          img.alt = 'مرفق شكوى #' + item.id + ' - صورة ' + (idx + 1);
          img.loading = 'lazy';
          a.appendChild(img);
          gallery.appendChild(a);
        });
        card.appendChild(gallery);
      }

      const hasSavedSolution = Boolean((item.adminNote || '').trim()) || item.status === 'resolved';

      if (hasSavedSolution) {
        const savedBox = document.createElement('div');
        savedBox.className = 'admin-saved-solution';
        const savedTitle = document.createElement('strong');
        savedTitle.textContent =
          'رد وحل الإدارة المحفوظ (' + (STATUS_LABELS[item.status] || 'تم الحفظ') + '):';
        const savedText = document.createElement('span');
        savedText.textContent = (item.adminNote || '').trim() || 'تم إغلاق الشكوى بدون ملاحظة نصية.';
        savedBox.appendChild(savedTitle);
        savedBox.appendChild(savedText);
        card.appendChild(savedBox);
      }

      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.className = 'admin-note-input';
      noteInput.placeholder = 'اكتب الحل / رد الإدارة (يُضاف تلقائيًا لرسالة الواتساب)...';
      noteInput.value = item.adminNote || '';

      // Direct Reply Row: Call Customer + WhatsApp Reply + Edit toggle if already saved
      const replyRow = document.createElement('div');
      replyRow.className = 'admin-reply-row';

      const callBtn = document.createElement('a');
      callBtn.className = 'btn btn-gold btn-sm';
      callBtn.href = 'tel:' + item.phone;
      callBtn.textContent = 'اتصال بالعميل (' + item.phone + ')';

      const select = document.createElement('select');
      select.className = 'admin-note-input';
      select.style.flex = '0 0 auto';
      ['new', 'in_progress', 'resolved'].forEach(function (st) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = STATUS_LABELS[st];
        if (item.status === st) opt.selected = true;
        select.appendChild(opt);
      });

      const waBtn = document.createElement('a');
      waBtn.className = 'btn btn-whatsapp btn-sm';
      waBtn.href = buildComplaintReplyWhatsAppUrl(item, noteInput.value, select.value);
      waBtn.target = '_blank';
      waBtn.rel = 'noopener noreferrer';
      waBtn.textContent = 'رد عبر واتساب (رسالة جاهزة)';

      function syncWaHref() {
        waBtn.href = buildComplaintReplyWhatsAppUrl(item, noteInput.value, select.value);
      }
      noteInput.addEventListener('input', syncWaHref);
      select.addEventListener('change', syncWaHref);

      replyRow.appendChild(waBtn);
      replyRow.appendChild(callBtn);

      const controls = document.createElement('div');
      controls.className = 'admin-item-controls';
      if (hasSavedSolution) {
        controls.hidden = true;
        const editToggleBtn = document.createElement('button');
        editToggleBtn.type = 'button';
        editToggleBtn.className = 'btn btn-outline btn-sm';
        editToggleBtn.textContent = 'تعديل الحل / الحالة';
        editToggleBtn.addEventListener('click', function () {
          controls.hidden = !controls.hidden;
          if (!controls.hidden) noteInput.focus();
        });
        replyRow.appendChild(editToggleBtn);

        const quickDelBtn = document.createElement('button');
        quickDelBtn.type = 'button';
        quickDelBtn.className = 'btn btn-danger btn-sm';
        quickDelBtn.textContent = 'حذف';
        quickDelBtn.addEventListener('click', async function () {
          if (!confirm('حذف الشكوى #' + item.id + ' نهائيًا؟')) return;
          try {
            await api('/api/admin/complaints/' + encodeURIComponent(item.id), { method: 'DELETE' });
            showToast('تم حذف الشكوى.');
            await loadAll();
          } catch (err) {
            showToast(err.message, true);
          }
        });
        replyRow.appendChild(quickDelBtn);
      }

      card.appendChild(replyRow);

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn btn-primary btn-sm';
      saveBtn.textContent = 'حفظ الحل والحالة';
      saveBtn.addEventListener('click', async function () {
        try {
          await api('/api/admin/complaints/' + encodeURIComponent(item.id), {
            method: 'PATCH',
            body: JSON.stringify({ status: select.value, adminNote: noteInput.value }),
          });
          showToast('تم حفظ الحل وتحديث حالة الشكوى #' + item.id);
          await loadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'حذف';
      delBtn.addEventListener('click', async function () {
        if (!confirm('حذف الشكوى #' + item.id + ' نهائيًا؟')) return;
        try {
          await api('/api/admin/complaints/' + encodeURIComponent(item.id), { method: 'DELETE' });
          showToast('تم حذف الشكوى.');
          await loadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      controls.appendChild(select);
      controls.appendChild(noteInput);
      controls.appendChild(saveBtn);
      controls.appendChild(delBtn);
      card.appendChild(controls);
      container.appendChild(card);
    });
  }

  // ---- Products Manager (Smart Fuzzy Search + Inline Price + Bulk Lock + CSV Import/Export) ----
  const prodForm = document.getElementById('admin-product-form');
  const prodCancelBtn = document.getElementById('prod-cancel-btn');
  const prodImageFileInput = document.getElementById('prod-image-file');
  const prodImagePreviewWrap = document.getElementById('prod-image-preview-wrap');
  const prodImagePreview = document.getElementById('prod-image-preview');
  const prodImageClearBtn = document.getElementById('prod-image-clear');
  const prodSearchInput = document.getElementById('admin-products-search');
  const prodCatFilter = document.getElementById('admin-products-cat-filter');
  const prodStatusFilter = document.getElementById('admin-products-status-filter');
  const prodSelectAll = document.getElementById('prod-select-all');
  const prodSelectedCountEl = document.getElementById('prod-selected-count');
  const prodExportCsvBtn = document.getElementById('prod-export-csv-btn');
  const prodImportCsvInput = document.getElementById('prod-import-csv-file');

  const selectedProductIds = new Set();
  let pendingProdImageData = null;
  let existingUploadedProdImageUrl = null;

  const PRODUCT_STATUS_LABELS = {
    available: 'متوفر',
    out_of_stock: 'نفذت الكمية',
    paused: 'معلّق للتحديث',
    hidden: 'مخفي',
  };

  function setProdPreview(src) {
    if (!prodImagePreviewWrap || !prodImagePreview) return;
    if (src) {
      prodImagePreview.src = src;
      prodImagePreviewWrap.hidden = false;
    } else {
      prodImagePreview.src = '';
      prodImagePreviewWrap.hidden = true;
    }
  }

  function populateProductCategoryDropdowns() {
    const formSel = document.getElementById('prod-category');
    const cats = state.categories.filter(function (c) {
      return c.id !== 'wholesale-retail';
    });
    if (formSel) {
      const prev = formSel.value;
      formSel.innerHTML = '';
      cats.forEach(function (c) {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        formSel.appendChild(opt);
      });
      if (prev && cats.some(function (c) { return c.id === prev; })) formSel.value = prev;
    }
    if (prodCatFilter) {
      const prevF = prodCatFilter.value || 'all';
      prodCatFilter.innerHTML = '<option value="all">كل الأقسام</option>';
      cats.forEach(function (c) {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        prodCatFilter.appendChild(opt);
      });
      prodCatFilter.value = prevF;
    }
  }

  function populateOfferProductDropdown() {
    const sel = document.getElementById('offer-linkedProductId');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="">عرض عام (غير مربوط بمنتج واحد)</option>';
    state.products.forEach(function (p) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name + ' (' + p.price + ' ج.م / ' + (p.unit || 'كيلو') + ')';
      sel.appendChild(opt);
    });
    if (prev) sel.value = prev;
  }

  function getAdminCatName(catId) {
    const found = state.categories.find(function (c) {
      return c.id === catId;
    });
    return (found && found.name) || catId;
  }

  function updateSelectedProdCounter() {
    if (prodSelectedCountEl) prodSelectedCountEl.textContent = String(selectedProductIds.size);
  }

  function resetProdForm() {
    if (!prodForm) return;
    prodForm.reset();
    document.getElementById('prod-id').value = '';
    document.getElementById('prod-unit').value = 'كيلو';
    document.getElementById('prod-status').value = 'available';
    document.getElementById('prod-featured').checked = false;
    document.getElementById('prod-form-title').textContent = 'إضافة منتج جديد';
    pendingProdImageData = null;
    existingUploadedProdImageUrl = null;
    if (prodImageFileInput) prodImageFileInput.value = '';
    setProdPreview('');
    if (prodCancelBtn) prodCancelBtn.hidden = true;
  }

  if (prodCancelBtn) prodCancelBtn.addEventListener('click', resetProdForm);

  if (prodImageFileInput) {
    prodImageFileInput.addEventListener('change', async function () {
      const file = prodImageFileInput.files && prodImageFileInput.files[0];
      if (!file) return;
      if (!file.type || !file.type.startsWith('image/')) {
        showToast('من فضلك اختر ملف صورة صحيح.', true);
        prodImageFileInput.value = '';
        return;
      }
      try {
        const compressed = await compressOfferPhoto(file);
        pendingProdImageData = compressed;
        existingUploadedProdImageUrl = null;
        setProdPreview(compressed);
        showToast('تم تجهيز صورة المنتج للرفع.');
      } catch (err) {
        showToast(err.message || 'تعذر تجهيز الصورة.', true);
      }
    });
  }

  if (prodImageClearBtn) {
    prodImageClearBtn.addEventListener('click', function () {
      pendingProdImageData = null;
      existingUploadedProdImageUrl = null;
      if (prodImageFileInput) prodImageFileInput.value = '';
      setProdPreview('');
    });
  }

  if (prodForm) {
    prodForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const id = document.getElementById('prod-id').value.trim();
      const selectedPreset = document.getElementById('prod-image').value || null;
      const payload = {
        name: document.getElementById('prod-name').value.trim(),
        categoryId: document.getElementById('prod-category').value,
        unit: document.getElementById('prod-unit').value.trim() || 'كيلو',
        price: Number(document.getElementById('prod-price').value),
        status: document.getElementById('prod-status').value,
        description: document.getElementById('prod-description').value.trim(),
        featured: document.getElementById('prod-featured').checked,
        image: existingUploadedProdImageUrl || selectedPreset,
        imageData: pendingProdImageData || null,
      };
      try {
        if (id) {
          await api('/api/admin/products/' + encodeURIComponent(id), {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          showToast('تم تعديل المنتج وتحديث الموقع بنجاح.');
        } else {
          await api('/api/admin/products', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          showToast('تم إضافة المنتج ونشره في الموقع.');
        }
        resetProdForm();
        await loadAll();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  function getFilteredAdminProducts() {
    const q = prodSearchInput ? prodSearchInput.value.trim() : '';
    const cat = prodCatFilter ? prodCatFilter.value : 'all';
    const st = prodStatusFilter ? prodStatusFilter.value : 'all';

    let list = state.products.filter(function (p) {
      if (cat !== 'all' && p.categoryId !== cat) return false;
      if (st !== 'all' && p.status !== st) return false;
      return true;
    });

    if (q && window.AlgalaaSearch) {
      list = window.AlgalaaSearch.searchItems(list, q, function (p) {
        return [p.name, getAdminCatName(p.categoryId), p.description || '', p.unit || ''];
      });
    }
    return list;
  }

  function renderProducts() {
    const container = document.getElementById('products-admin-list');
    if (!container) return;
    populateProductCategoryDropdowns();
    populateOfferProductDropdown();

    const list = getFilteredAdminProducts();
    const badge = document.getElementById('admin-products-count-badge');
    if (badge) badge.textContent = list.length + ' / ' + state.products.length + ' منتج';

    container.innerHTML = '';
    if (list.length === 0) {
      container.innerHTML = '<div class="empty-state">لا توجد منتجات مطابقة للبحث أو التصفية الحالية.</div>';
      updateSelectedProdCounter();
      return;
    }

    list.forEach(function (prod) {
      const card = document.createElement('article');
      card.className = 'admin-item-card' + (prod.status === 'out_of_stock' || prod.status === 'paused' ? ' is-new' : '');

      const top = document.createElement('div');
      top.className = 'admin-item-top';

      const leftHead = document.createElement('div');
      leftHead.className = 'admin-prod-head-left';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selectedProductIds.has(prod.id);
      cb.setAttribute('aria-label', 'تحديد ' + prod.name);
      cb.addEventListener('change', function () {
        if (cb.checked) selectedProductIds.add(prod.id);
        else selectedProductIds.delete(prod.id);
        updateSelectedProdCounter();
      });

      const title = document.createElement('span');
      title.className = 'admin-item-title';
      title.textContent = prod.name;

      leftHead.appendChild(cb);
      leftHead.appendChild(title);

      const pill = document.createElement('span');
      pill.className =
        'admin-status-pill ' +
        (prod.status === 'available'
          ? 'pill-resolved'
          : prod.status === 'out_of_stock'
            ? 'pill-new'
            : 'pill-in_progress');
      pill.textContent = PRODUCT_STATUS_LABELS[prod.status] || prod.status;

      top.appendChild(leftHead);
      top.appendChild(pill);
      card.appendChild(top);

      const meta = document.createElement('div');
      meta.className = 'admin-item-meta';
      const catSpan = document.createElement('span');
      catSpan.className = 'admin-branch-badge';
      catSpan.textContent = getAdminCatName(prod.categoryId);
      const unitSpan = document.createElement('span');
      unitSpan.textContent = 'الوحدة: ' + (prod.unit || 'كيلو');
      meta.appendChild(catSpan);
      meta.appendChild(unitSpan);
      const linkedOffer = state.offers.find(function (o) {
        return o.linkedProductId === prod.id && o.status !== 'ended';
      });
      if (linkedOffer) {
        const offSpan = document.createElement('span');
        offSpan.className = 'admin-branch-badge';
        offSpan.textContent = '🔥 مربوط بعرض: ' + linkedOffer.title;
        meta.appendChild(offSpan);
      }
      card.appendChild(meta);

      if (prod.image) {
        const thumb = document.createElement('img');
        thumb.src = prod.image;
        thumb.alt = prod.name;
        thumb.className = 'admin-offer-thumb';
        thumb.loading = 'lazy';
        card.appendChild(thumb);
      }

      // Quick Inline Price Update Row
      const inlinePriceRow = document.createElement('div');
      inlinePriceRow.className = 'admin-prod-inline-price';
      const pLabel = document.createElement('span');
      pLabel.textContent = 'السعر:';
      const pInput = document.createElement('input');
      pInput.type = 'number';
      pInput.step = '0.5';
      pInput.min = '0';
      pInput.value = String(prod.price);
      const savePriceBtn = document.createElement('button');
      savePriceBtn.type = 'button';
      savePriceBtn.className = 'btn btn-primary btn-sm';
      savePriceBtn.textContent = 'حفظ السعر';
      savePriceBtn.addEventListener('click', async function () {
        const nextPrice = Number(pInput.value);
        if (!Number.isFinite(nextPrice) || nextPrice < 0) {
          showToast('اكتب سعرًا صحيحًا.', true);
          return;
        }
        try {
          await api('/api/admin/products/' + encodeURIComponent(prod.id), {
            method: 'PUT',
            body: JSON.stringify({ price: nextPrice }),
          });
          showToast('تم تحديث سعر "' + prod.name + '" فورًا.');
          await loadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });
      inlinePriceRow.appendChild(pLabel);
      inlinePriceRow.appendChild(pInput);
      inlinePriceRow.appendChild(savePriceBtn);
      card.appendChild(inlinePriceRow);

      // Quick 1-click Status Controls + Full Edit + Delete
      const controls = document.createElement('div');
      controls.className = 'admin-item-controls';

      const statusSelect = document.createElement('select');
      statusSelect.className = 'admin-note-input';
      statusSelect.style.flex = '0 0 auto';
      ['available', 'out_of_stock', 'paused', 'hidden'].forEach(function (st) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = PRODUCT_STATUS_LABELS[st];
        if (prod.status === st) opt.selected = true;
        statusSelect.appendChild(opt);
      });
      statusSelect.addEventListener('change', async function () {
        try {
          await api('/api/admin/products/' + encodeURIComponent(prod.id), {
            method: 'PUT',
            body: JSON.stringify({ status: statusSelect.value }),
          });
          showToast(
            statusSelect.value === 'out_of_stock'
              ? 'تم تحويل المنتج إلى "نفذت الكمية" وإغلاق أي عرض مربوط به تلقائيًا.'
              : 'تم تحديث حالة المنتج فورًا.'
          );
          await loadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-outline btn-sm';
      editBtn.textContent = 'تعديل كامل';
      editBtn.addEventListener('click', function () {
        document.getElementById('prod-id').value = prod.id;
        document.getElementById('prod-name').value = prod.name;
        document.getElementById('prod-category').value = prod.categoryId || 'grocery';
        document.getElementById('prod-unit').value = prod.unit || 'كيلو';
        document.getElementById('prod-price').value = String(prod.price);
        document.getElementById('prod-status').value = prod.status || 'available';
        document.getElementById('prod-description').value = prod.description || '';
        document.getElementById('prod-featured').checked = Boolean(prod.featured);
        const imgSel = document.getElementById('prod-image');
        const isCustomUploaded = prod.image && prod.image.indexOf('/api/offer-images/') === 0;
        pendingProdImageData = null;
        if (prodImageFileInput) prodImageFileInput.value = '';
        if (isCustomUploaded) {
          existingUploadedProdImageUrl = prod.image;
          imgSel.value = '';
          setProdPreview(prod.image);
        } else {
          existingUploadedProdImageUrl = null;
          imgSel.value = prod.image || '';
          setProdPreview('');
        }
        document.getElementById('prod-form-title').textContent = 'تعديل منتج: ' + prod.name;
        if (prodCancelBtn) prodCancelBtn.hidden = false;
        prodForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'حذف';
      delBtn.addEventListener('click', async function () {
        if (!confirm('حذف المنتج "' + prod.name + '" نهائيًا؟')) return;
        try {
          await api('/api/admin/products/' + encodeURIComponent(prod.id), { method: 'DELETE' });
          selectedProductIds.delete(prod.id);
          showToast('تم حذف المنتج وتحديث الموقع.');
          await loadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      controls.appendChild(statusSelect);
      controls.appendChild(editBtn);
      controls.appendChild(delBtn);
      card.appendChild(controls);
      container.appendChild(card);
    });

    updateSelectedProdCounter();
  }

  if (prodSearchInput) prodSearchInput.addEventListener('input', renderProducts);
  if (prodCatFilter) prodCatFilter.addEventListener('change', renderProducts);
  if (prodStatusFilter) prodStatusFilter.addEventListener('change', renderProducts);

  if (prodSelectAll) {
    prodSelectAll.addEventListener('change', function () {
      const visible = getFilteredAdminProducts();
      visible.forEach(function (p) {
        if (prodSelectAll.checked) selectedProductIds.add(p.id);
        else selectedProductIds.delete(p.id);
      });
      renderProducts();
    });
  }

  document.querySelectorAll('[data-bulk-status]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      const ids = Array.from(selectedProductIds);
      if (ids.length === 0) {
        showToast('حدّد منتجًا واحدًا على الأقل من القائمة أولًا.', true);
        return;
      }
      const nextStatus = btn.getAttribute('data-bulk-status');
      try {
        await api('/api/admin/products/bulk', {
          method: 'POST',
          body: JSON.stringify({ action: 'status', status: nextStatus, ids: ids }),
        });
        selectedProductIds.clear();
        if (prodSelectAll) prodSelectAll.checked = false;
        showToast('تم تحديث حالة ' + ids.length + ' منتج دفعة واحدة.');
        await loadAll();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  const prodBulkDelBtn = document.getElementById('prod-bulk-delete-btn');
  if (prodBulkDelBtn) {
    prodBulkDelBtn.addEventListener('click', async function () {
      const ids = Array.from(selectedProductIds);
      if (ids.length === 0) {
        showToast('حدّد منتجًا واحدًا على الأقل أولًا.', true);
        return;
      }
      if (!confirm('حذف ' + ids.length + ' منتج محدد نهائيًا؟')) return;
      try {
        await api('/api/admin/products/bulk', {
          method: 'POST',
          body: JSON.stringify({ action: 'delete', ids: ids }),
        });
        selectedProductIds.clear();
        if (prodSelectAll) prodSelectAll.checked = false;
        showToast('تم حذف المنتجات المحددة.');
        await loadAll();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  // CSV Export (UTF-8 BOM for Arabic Excel)
  if (prodExportCsvBtn) {
    prodExportCsvBtn.addEventListener('click', function () {
      function csvCell(v) {
        const s = String(v === null || v === undefined ? '' : v).replace(/"/g, '""');
        return '"' + s + '"';
      }
      const header = ['الاسم', 'القسم', 'الوحدة', 'السعر', 'الحالة', 'الوصف'].map(csvCell).join(',');
      const rows = state.products.map(function (p) {
        return [
          p.name,
          p.categoryId,
          p.unit || 'كيلو',
          p.price,
          p.status || 'available',
          p.description || '',
        ]
          .map(csvCell)
          .join(',');
      });
      const blob = new Blob(['\uFEFF' + [header].concat(rows).join('\r\n')], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'algalaa-products.csv';
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
    });
  }

  // CSV Import
  if (prodImportCsvInput) {
    prodImportCsvInput.addEventListener('change', async function () {
      const file = prodImportCsvInput.files && prodImportCsvInput.files[0];
      prodImportCsvInput.value = '';
      if (!file) return;
      try {
        const text = (await file.text()).replace(/^\uFEFF/, '');
        const lines = text.split(/\r?\n/).filter(function (l) {
          return l.trim().length > 0;
        });
        if (lines.length < 2) {
          showToast('الملف فارغ أو لا يحتوي على صفوف منتجات.', true);
          return;
        }
        function parseCsvLine(line) {
          const out = [];
          let cur = '';
          let inQ = false;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (inQ) {
              if (ch === '"' && line[i + 1] === '"') {
                cur += '"';
                i++;
              } else if (ch === '"') {
                inQ = false;
              } else {
                cur += ch;
              }
            } else if (ch === '"') {
              inQ = true;
            } else if (ch === ',' || ch === ';') {
              out.push(cur.trim());
              cur = '';
            } else {
              cur += ch;
            }
          }
          out.push(cur.trim());
          return out;
        }
        const items = [];
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          if (!cols[0] || isNaN(Number(cols[3]))) continue;
          items.push({
            name: cols[0],
            categoryId: cols[1] || 'grocery',
            unit: cols[2] || 'كيلو',
            price: Number(cols[3]),
            status: cols[4] || 'available',
            description: cols[5] || '',
          });
        }
        if (items.length === 0) {
          showToast('لم يتم العثور على صفوف صالحة في الملف.', true);
          return;
        }
        const res = await api('/api/admin/products/import', {
          method: 'POST',
          body: JSON.stringify({ items: items }),
        });
        showToast('تم الاستيراد بنجاح: أُضيف ' + res.added + ' وتحدّث ' + res.updated + ' منتج.');
        await loadAll();
      } catch (err) {
        showToast(err.message || 'تعذر قراءة الملف.', true);
      }
    });
  }

  // ---- Offers ----
  const offerForm = document.getElementById('admin-offer-form');
  const offerCancelBtn = document.getElementById('offer-cancel-btn');
  const offerImageFileInput = document.getElementById('offer-image-file');
  const offerImagePreviewWrap = document.getElementById('offer-image-preview-wrap');
  const offerImagePreview = document.getElementById('offer-image-preview');
  const offerImageClearBtn = document.getElementById('offer-image-clear');
  let pendingOfferImageData = null;
  let existingUploadedOfferImageUrl = null;

  function compressOfferPhoto(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = function () {
        reject(new Error('تعذر قراءة الصورة'));
      };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () {
          reject(new Error('ملف الصورة غير صالح'));
        };
        img.onload = function () {
          const maxDim = 1000;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          try {
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          } catch (err) {
            reject(err);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function setOfferPreview(src) {
    if (!offerImagePreviewWrap || !offerImagePreview) return;
    if (src) {
      offerImagePreview.src = src;
      offerImagePreviewWrap.hidden = false;
    } else {
      offerImagePreview.src = '';
      offerImagePreviewWrap.hidden = true;
    }
  }

  if (offerImageFileInput) {
    offerImageFileInput.addEventListener('change', async function () {
      const file = offerImageFileInput.files && offerImageFileInput.files[0];
      if (!file) return;
      if (!file.type || !file.type.startsWith('image/')) {
        showToast('من فضلك اختر ملف صورة صحيح.', true);
        offerImageFileInput.value = '';
        return;
      }
      try {
        const compressed = await compressOfferPhoto(file);
        pendingOfferImageData = compressed;
        existingUploadedOfferImageUrl = null;
        setOfferPreview(compressed);
        showToast('تم تجهيز صورة العرض للرفع.');
      } catch (err) {
        showToast(err.message || 'تعذر تجهيز الصورة.', true);
      }
    });
  }

  if (offerImageClearBtn) {
    offerImageClearBtn.addEventListener('click', function () {
      pendingOfferImageData = null;
      existingUploadedOfferImageUrl = null;
      if (offerImageFileInput) offerImageFileInput.value = '';
      setOfferPreview('');
    });
  }

  function resetOfferForm() {
    offerForm.reset();
    document.getElementById('offer-id').value = '';
    document.getElementById('offer-untilStockLasts').checked = true;
    document.getElementById('offer-soldOut').checked = false;
    document.getElementById('offer-form-title').textContent = 'إضافة عرض جديد';
    pendingOfferImageData = null;
    existingUploadedOfferImageUrl = null;
    if (offerImageFileInput) offerImageFileInput.value = '';
    setOfferPreview('');
    offerCancelBtn.hidden = true;
  }

  offerCancelBtn.addEventListener('click', resetOfferForm);

  offerForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const id = document.getElementById('offer-id').value.trim();
    const soldOut = document.getElementById('offer-soldOut').checked;
    const selectedPreset = document.getElementById('offer-image').value || null;
    const payload = {
      title: document.getElementById('offer-title').value.trim(),
      description: document.getElementById('offer-description').value.trim(),
      startsAt: document.getElementById('offer-startsAt').value,
      endsAt: document.getElementById('offer-endsAt').value || null,
      untilStockLasts: document.getElementById('offer-untilStockLasts').checked,
      soldOut: soldOut,
      status: soldOut ? 'ended' : 'active',
      endedReason: soldOut ? 'sold_out' : null,
      price: document.getElementById('offer-price').value.trim() || null,
      linkedProductId: (document.getElementById('offer-linkedProductId') && document.getElementById('offer-linkedProductId').value) || null,
      offerPrice:
        document.getElementById('offer-offerPrice') && document.getElementById('offer-offerPrice').value.trim() !== ''
          ? Number(document.getElementById('offer-offerPrice').value)
          : null,
      image: existingUploadedOfferImageUrl || selectedPreset,
      imageData: pendingOfferImageData || null,
    };
    try {
      if (id) {
        await api('/api/admin/offers/' + encodeURIComponent(id), {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('تم تعديل العرض وتحديث الموقع بنجاح.');
      } else {
        await api('/api/admin/offers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('تم إضافة العرض ونشره في الموقع.');
      }
      resetOfferForm();
      await loadAll();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  function renderOffers() {
    const container = document.getElementById('offers-admin-list');
    container.innerHTML = '';
    if (state.offers.length === 0) {
      container.innerHTML = '<div class="empty-state">لا توجد عروض مسجلة حاليًا.</div>';
      return;
    }

    state.offers.forEach(function (offer) {
      const isEnded = offer.status === 'ended' || offer.soldOut === true;
      const isSoldOut = offer.soldOut === true || offer.endedReason === 'sold_out';

      const card = document.createElement('article');
      card.className = 'admin-item-card';

      const top = document.createElement('div');
      top.className = 'admin-item-top';
      const title = document.createElement('span');
      title.className = 'admin-item-title';
      title.textContent = offer.title;

      const statusBadge = document.createElement('span');
      statusBadge.className = 'admin-status-pill ' + (isEnded ? 'pill-new' : 'pill-resolved');
      statusBadge.textContent = isEnded
        ? isSoldOut
          ? 'خلص (نفذت الكمية)'
          : 'خلص'
        : offer.status === 'upcoming'
          ? 'قريبًا'
          : 'شغال';

      top.appendChild(title);
      top.appendChild(statusBadge);
      card.appendChild(top);

      const meta = document.createElement('div');
      meta.className = 'admin-item-meta';
      const dateStr = offer.endsAt
        ? (offer.startsAt || '') + ' → ' + offer.endsAt + (offer.untilStockLasts ? ' (أو حتى نفاذ الكمية)' : '')
        : (offer.startsAt ? 'يبدأ ' + offer.startsAt + ' — ' : '') + 'حتى نفاذ الكمية';
      meta.textContent = dateStr;
      card.appendChild(meta);

      if (offer.image) {
        const thumb = document.createElement('img');
        thumb.src = offer.image;
        thumb.alt = offer.title;
        thumb.className = 'admin-offer-thumb';
        thumb.loading = 'lazy';
        card.appendChild(thumb);
      }

      const body = document.createElement('p');
      body.className = 'admin-item-body';
      const linkedProd = offer.linkedProductId
        ? state.products.find(function (p) { return p.id === offer.linkedProductId; })
        : null;
      body.textContent =
        offer.description +
        (offer.price ? '\nالسعر: ' + offer.price : '') +
        (linkedProd
          ? '\nمربوط بالمنتج: ' +
            linkedProd.name +
            (offer.offerPrice !== null && offer.offerPrice !== undefined
              ? ' (سعر العرض: ' + offer.offerPrice + ' ج.م)'
              : '')
          : '');
      card.appendChild(body);

      const controls = document.createElement('div');
      controls.className = 'admin-item-controls';

      const toggleEndBtn = document.createElement('button');
      toggleEndBtn.type = 'button';
      toggleEndBtn.className = isEnded ? 'btn btn-whatsapp btn-sm' : 'btn btn-gold btn-sm';
      toggleEndBtn.textContent = isEnded ? 'إعادة تفعيل العرض' : 'إنهاء العرض (نفذت الكمية)';
      toggleEndBtn.addEventListener('click', async function () {
        const nextSoldOut = !isEnded;
        try {
          await api('/api/admin/offers/' + encodeURIComponent(offer.id), {
            method: 'PUT',
            body: JSON.stringify({
              title: offer.title,
              description: offer.description,
              startsAt: offer.startsAt,
              endsAt: offer.endsAt || null,
              untilStockLasts: Boolean(offer.untilStockLasts),
              soldOut: nextSoldOut,
              status: nextSoldOut ? 'ended' : 'active',
              endedReason: nextSoldOut ? 'sold_out' : null,
              price: offer.price || null,
              linkedProductId: offer.linkedProductId || null,
              offerPrice: offer.offerPrice !== undefined ? offer.offerPrice : null,
              image: offer.image || null,
            }),
          });
          showToast(
            nextSoldOut
              ? 'تم إنهاء العرض فورًا (نفذت الكمية) وتحديث الموقع.'
              : 'تم إعادة تفعيل العرض وتحديث الموقع.'
          );
          await loadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-outline btn-sm';
      editBtn.textContent = 'تعديل';
      editBtn.addEventListener('click', function () {
        document.getElementById('offer-id').value = offer.id;
        document.getElementById('offer-title').value = offer.title;
        document.getElementById('offer-description').value = offer.description;
        document.getElementById('offer-startsAt').value = offer.startsAt || '';
        document.getElementById('offer-endsAt').value = offer.endsAt || '';
        document.getElementById('offer-untilStockLasts').checked = Boolean(offer.untilStockLasts);
        document.getElementById('offer-soldOut').checked = isEnded;
        document.getElementById('offer-price').value = offer.price || '';
        const lpEl = document.getElementById('offer-linkedProductId');
        const opEl = document.getElementById('offer-offerPrice');
        if (lpEl) lpEl.value = offer.linkedProductId || '';
        if (opEl) opEl.value = offer.offerPrice !== null && offer.offerPrice !== undefined ? String(offer.offerPrice) : '';
        const imgSel = document.getElementById('offer-image');
        const isCustomUploaded = offer.image && offer.image.indexOf('/api/offer-images/') === 0;
        pendingOfferImageData = null;
        if (offerImageFileInput) offerImageFileInput.value = '';
        if (isCustomUploaded) {
          existingUploadedOfferImageUrl = offer.image;
          imgSel.value = '';
          setOfferPreview(offer.image);
        } else {
          existingUploadedOfferImageUrl = null;
          imgSel.value = offer.image || '';
          setOfferPreview('');
        }
        document.getElementById('offer-form-title').textContent = 'تعديل العرض';
        offerCancelBtn.hidden = false;
        offerForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'حذف';
      delBtn.addEventListener('click', async function () {
        if (!confirm('حذف العرض "' + offer.title + '"؟')) return;
        try {
          await api('/api/admin/offers/' + encodeURIComponent(offer.id), { method: 'DELETE' });
          showToast('تم حذف العرض وتحديث الموقع.');
          await loadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      controls.appendChild(toggleEndBtn);
      controls.appendChild(editBtn);
      controls.appendChild(delBtn);
      card.appendChild(controls);
      container.appendChild(card);
    });
  }

  // ---- Categories ----
  const catForm = document.getElementById('admin-cat-form');
  const catCancelBtn = document.getElementById('cat-cancel-btn');

  function resetCatForm() {
    catForm.reset();
    document.getElementById('cat-id').value = '';
    document.getElementById('cat-form-title').textContent = 'إضافة / تعديل قسم';
    catCancelBtn.hidden = true;
  }

  catCancelBtn.addEventListener('click', resetCatForm);

  catForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const id = document.getElementById('cat-id').value.trim();
    const payload = {
      name: document.getElementById('cat-name').value.trim(),
      description: document.getElementById('cat-description').value.trim(),
      icon: document.getElementById('cat-icon').value,
    };
    try {
      if (id) {
        await api('/api/admin/categories/' + encodeURIComponent(id), {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('تم تعديل القسم وتحديث الموقع.');
      } else {
        await api('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('تم إضافة القسم ونشره في الموقع.');
      }
      resetCatForm();
      await loadAll();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  function renderCategories() {
    const container = document.getElementById('categories-admin-list');
    container.innerHTML = '';
    state.categories.forEach(function (cat) {
      const card = document.createElement('article');
      card.className = 'admin-item-card';

      const title = document.createElement('div');
      title.className = 'admin-item-title';
      title.style.marginBottom = '0.35rem';
      title.textContent = cat.name;
      card.appendChild(title);

      const desc = document.createElement('p');
      desc.className = 'admin-item-body';
      desc.textContent = cat.description;
      card.appendChild(desc);

      const controls = document.createElement('div');
      controls.className = 'admin-item-controls';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-outline btn-sm';
      editBtn.textContent = 'تعديل';
      editBtn.addEventListener('click', function () {
        document.getElementById('cat-id').value = cat.id;
        document.getElementById('cat-name').value = cat.name;
        document.getElementById('cat-description').value = cat.description;
        document.getElementById('cat-icon').value = cat.icon || 'grocery';
        document.getElementById('cat-form-title').textContent = 'تعديل قسم: ' + cat.name;
        catCancelBtn.hidden = false;
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'حذف';
      delBtn.addEventListener('click', async function () {
        if (!confirm('حذف قسم "' + cat.name + '"؟')) return;
        try {
          await api('/api/admin/categories/' + encodeURIComponent(cat.id), { method: 'DELETE' });
          showToast('تم حذف القسم وتحديث الموقع.');
          await loadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      controls.appendChild(editBtn);
      controls.appendChild(delBtn);
      card.appendChild(controls);
      container.appendChild(card);
    });
  }

  // ---- FAQ ----
  const faqForm = document.getElementById('admin-faq-form');
  const faqCancelBtn = document.getElementById('faq-cancel-btn');

  function resetFaqForm() {
    faqForm.reset();
    document.getElementById('faq-id').value = '';
    document.getElementById('faq-form-title').textContent = 'إضافة سؤال شائع';
    faqCancelBtn.hidden = true;
  }

  faqCancelBtn.addEventListener('click', resetFaqForm);

  faqForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const id = document.getElementById('faq-id').value.trim();
    const payload = {
      question: document.getElementById('faq-question').value.trim(),
      answer: document.getElementById('faq-answer').value.trim(),
    };
    try {
      if (id) {
        await api('/api/admin/faq/' + encodeURIComponent(id), {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('تم تعديل السؤال وتحديث الموقع.');
      } else {
        await api('/api/admin/faq', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('تم إضافة السؤال ونشره في الموقع.');
      }
      resetFaqForm();
      await loadAll();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  function renderFaq() {
    const container = document.getElementById('faq-admin-list');
    container.innerHTML = '';
    state.faq.forEach(function (item) {
      const card = document.createElement('article');
      card.className = 'admin-item-card';

      const q = document.createElement('div');
      q.className = 'admin-item-title';
      q.style.marginBottom = '0.35rem';
      q.textContent = item.question;
      card.appendChild(q);

      const a = document.createElement('p');
      a.className = 'admin-item-body';
      a.textContent = item.answer;
      card.appendChild(a);

      const controls = document.createElement('div');
      controls.className = 'admin-item-controls';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-outline btn-sm';
      editBtn.textContent = 'تعديل';
      editBtn.addEventListener('click', function () {
        document.getElementById('faq-id').value = item.id;
        document.getElementById('faq-question').value = item.question;
        document.getElementById('faq-answer').value = item.answer;
        document.getElementById('faq-form-title').textContent = 'تعديل السؤال';
        faqCancelBtn.hidden = false;
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'حذف';
      delBtn.addEventListener('click', async function () {
        if (!confirm('حذف هذا السؤال؟')) return;
        try {
          await api('/api/admin/faq/' + encodeURIComponent(item.id), { method: 'DELETE' });
          showToast('تم حذف السؤال وتحديث الموقع.');
          await loadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      controls.appendChild(editBtn);
      controls.appendChild(delBtn);
      card.appendChild(controls);
      container.appendChild(card);
    });
  }

  // ---- Settings, Social Links, Opening Hours & Branches ----
  const settingsForm = document.getElementById('admin-settings-form');
  const socialListEl = document.getElementById('social-editor-list');
  const addSocialBtn = document.getElementById('add-social-row-btn');
  const hoursListEl = document.getElementById('hours-editor-list');
  const addHoursBtn = document.getElementById('add-hours-row-btn');
  const branchesListEl = document.getElementById('branches-admin-list');
  const branchAddForm = document.getElementById('admin-branch-add-form');

  const SOCIAL_PLATFORMS = [
    { value: 'facebook', defaultLabel: 'فيسبوك' },
    { value: 'instagram', defaultLabel: 'إنستجرام' },
    { value: 'tiktok', defaultLabel: 'تيك توك' },
    { value: 'youtube', defaultLabel: 'يوتيوب' },
    { value: 'link', defaultLabel: 'رابط آخر' },
  ];

  function createSocialRow(item) {
    const row = document.createElement('div');
    row.className = 'admin-social-row';

    const topRow = document.createElement('div');
    topRow.className = 'admin-social-top';

    const platWrap = document.createElement('div');
    platWrap.className = 'admin-mini-field';
    const platLbl = document.createElement('label');
    platLbl.textContent = 'المنصة';
    const platSel = document.createElement('select');
    platSel.className = 'admin-note-input';
    platSel.setAttribute('data-social-platform', '');
    SOCIAL_PLATFORMS.forEach(function (p) {
      const opt = document.createElement('option');
      opt.value = p.value;
      opt.textContent = p.defaultLabel;
      if ((item && item.platform) === p.value) opt.selected = true;
      platSel.appendChild(opt);
    });
    platWrap.appendChild(platLbl);
    platWrap.appendChild(platSel);

    const labelWrap = document.createElement('div');
    labelWrap.className = 'admin-mini-field';
    const lblText = document.createElement('label');
    lblText.textContent = 'الاسم الظاهر للعميل';
    const labelIn = document.createElement('input');
    labelIn.type = 'text';
    labelIn.className = 'admin-note-input';
    labelIn.placeholder = 'مثال: فيسبوك أو إنستجرام';
    labelIn.value = (item && item.label) || 'إنستجرام';
    labelIn.setAttribute('data-social-label', '');
    labelWrap.appendChild(lblText);
    labelWrap.appendChild(labelIn);

    platSel.addEventListener('change', function () {
      const found = SOCIAL_PLATFORMS.find(function (p) { return p.value === platSel.value; });
      if (found) labelIn.value = found.defaultLabel;
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger btn-sm admin-row-remove-btn';
    delBtn.textContent = '×';
    delBtn.title = 'حذف الرابط';
    delBtn.setAttribute('aria-label', 'حذف الرابط');
    delBtn.addEventListener('click', function () {
      row.remove();
    });

    topRow.appendChild(platWrap);
    topRow.appendChild(labelWrap);
    topRow.appendChild(delBtn);

    const urlWrap = document.createElement('div');
    urlWrap.className = 'admin-mini-field';
    const urlLbl = document.createElement('label');
    urlLbl.textContent = 'الرابط الكامل (URL)';
    const urlIn = document.createElement('input');
    urlIn.type = 'url';
    urlIn.dir = 'ltr';
    urlIn.className = 'admin-note-input';
    urlIn.placeholder = 'https://www.facebook.com/...';
    urlIn.value = (item && item.url) || '';
    urlIn.setAttribute('data-social-url', '');
    urlWrap.appendChild(urlLbl);
    urlWrap.appendChild(urlIn);

    row.appendChild(topRow);
    row.appendChild(urlWrap);
    return row;
  }

  addSocialBtn.addEventListener('click', function () {
    socialListEl.appendChild(createSocialRow({ platform: 'instagram', label: 'إنستجرام', url: '' }));
  });

  function collectSocialRows() {
    return Array.from(socialListEl.querySelectorAll('.admin-social-row'))
      .map(function (row, idx) {
        return {
          id: 'social-' + (idx + 1),
          platform: row.querySelector('[data-social-platform]').value,
          label: row.querySelector('[data-social-label]').value.trim(),
          url: row.querySelector('[data-social-url]').value.trim(),
        };
      })
      .filter(function (r) {
        return r.label && r.url;
      });
  }

  function createHoursRow(daysVal, hoursVal) {
    const row = document.createElement('div');
    row.className = 'admin-hours-row';

    const daysWrap = document.createElement('div');
    daysWrap.className = 'admin-mini-field';
    const daysLbl = document.createElement('label');
    daysLbl.textContent = 'الأيام';
    const daysIn = document.createElement('input');
    daysIn.type = 'text';
    daysIn.className = 'admin-note-input';
    daysIn.placeholder = 'مثال: السبت – الخميس';
    daysIn.value = daysVal || '';
    daysIn.setAttribute('data-hours-days', '');
    daysWrap.appendChild(daysLbl);
    daysWrap.appendChild(daysIn);

    const hoursWrap = document.createElement('div');
    hoursWrap.className = 'admin-mini-field';
    const hoursLbl = document.createElement('label');
    hoursLbl.textContent = 'ساعات العمل';
    const hoursIn = document.createElement('input');
    hoursIn.type = 'text';
    hoursIn.className = 'admin-note-input';
    hoursIn.placeholder = 'مثال: 9:00 صباحًا – 11:00 مساءً';
    hoursIn.value = hoursVal || '';
    hoursIn.setAttribute('data-hours-time', '');
    hoursWrap.appendChild(hoursLbl);
    hoursWrap.appendChild(hoursIn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger btn-sm admin-row-remove-btn';
    delBtn.textContent = '×';
    delBtn.title = 'حذف الموعد';
    delBtn.setAttribute('aria-label', 'حذف الصف');
    delBtn.addEventListener('click', function () {
      row.remove();
    });

    row.appendChild(daysWrap);
    row.appendChild(hoursWrap);
    row.appendChild(delBtn);
    return row;
  }

  addHoursBtn.addEventListener('click', function () {
    hoursListEl.appendChild(createHoursRow('', ''));
  });

  function collectHoursRows() {
    return Array.from(hoursListEl.querySelectorAll('.admin-hours-row'))
      .map(function (row) {
        return {
          days: row.querySelector('[data-hours-days]').value.trim(),
          hours: row.querySelector('[data-hours-time]').value.trim(),
        };
      })
      .filter(function (r) {
        return r.days && r.hours;
      });
  }

  const branchEditIndexEl = document.getElementById('branch-edit-index');
  const branchFormTitleEl = document.getElementById('branch-form-title');
  const branchSubmitBtnEl = document.getElementById('branch-submit-btn');
  const branchCancelBtnEl = document.getElementById('branch-cancel-btn');

  function resetBranchForm() {
    if (branchAddForm) branchAddForm.reset();
    if (branchEditIndexEl) branchEditIndexEl.value = '';
    if (branchFormTitleEl) branchFormTitleEl.textContent = '➕ إضافة فرع جديد';
    if (branchSubmitBtnEl) branchSubmitBtnEl.textContent = 'إضافة الفرع وتحديث الموقع';
    if (branchCancelBtnEl) branchCancelBtnEl.hidden = true;
  }

  if (branchCancelBtnEl) {
    branchCancelBtnEl.addEventListener('click', resetBranchForm);
  }

  function renderBranches() {
    const branches = (state.settings && state.settings.branches) || [];
    const countBadge = document.getElementById('admin-branches-count-badge');
    if (countBadge) {
      countBadge.textContent = branches.length === 1 ? 'فرع واحد' : branches.length + ' فروع';
    }
    branchesListEl.innerHTML = '';
    if (branches.length === 0) {
      branchesListEl.innerHTML = '<div class="empty-state">لا توجد فروع مضافة بعد.</div>';
      return;
    }

    branches.forEach(function (branch, idx) {
      const card = document.createElement('article');
      card.className = 'admin-branch-card' + (idx === 0 ? ' is-primary' : '');

      const top = document.createElement('div');
      top.className = 'admin-item-top';
      const nameEl = document.createElement('span');
      nameEl.className = 'admin-item-title';
      nameEl.textContent = branch.name;
      top.appendChild(nameEl);
      if (idx === 0) {
        const badge = document.createElement('span');
        badge.className = 'admin-branch-badge';
        badge.textContent = 'الفرع الرئيسي';
        top.appendChild(badge);
      }
      card.appendChild(top);

      const metaList = document.createElement('div');
      metaList.className = 'admin-branch-meta-list';

      const addrRow = document.createElement('div');
      addrRow.className = 'admin-branch-meta-row';
      addrRow.textContent = '📍 ' + (branch.address || '');
      metaList.appendChild(addrRow);

      if (branch.phone) {
        const phoneRow = document.createElement('div');
        phoneRow.className = 'admin-branch-meta-row';
        const phoneIcon = document.createTextNode('📞 ');
        const bdi = document.createElement('bdi');
        bdi.dir = 'ltr';
        bdi.textContent = branch.phone;
        phoneRow.appendChild(phoneIcon);
        phoneRow.appendChild(bdi);
        metaList.appendChild(phoneRow);
      }

      if (branch.mapsUrl) {
        const mapRow = document.createElement('div');
        mapRow.className = 'admin-branch-meta-row';
        const mapA = document.createElement('a');
        mapA.href = branch.mapsUrl;
        mapA.target = '_blank';
        mapA.rel = 'noopener noreferrer';
        mapA.textContent = '🗺️ فتح الموقع على خرائط جوجل ↗';
        mapA.style.color = '#875e1c';
        mapA.style.fontWeight = '700';
        mapRow.appendChild(mapA);
        metaList.appendChild(mapRow);
      }

      card.appendChild(metaList);

      const controls = document.createElement('div');
      controls.className = 'admin-item-controls';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-outline btn-sm';
      editBtn.textContent = 'تعديل الفرع';
      editBtn.addEventListener('click', function () {
        if (branchEditIndexEl) branchEditIndexEl.value = String(idx);
        document.getElementById('branch-name').value = branch.name || '';
        document.getElementById('branch-address').value = branch.address || '';
        document.getElementById('branch-phone').value = branch.phone || '';
        document.getElementById('branch-mapsUrl').value = branch.mapsUrl || '';
        if (branchFormTitleEl) branchFormTitleEl.textContent = '✏️ تعديل: ' + branch.name;
        if (branchSubmitBtnEl) branchSubmitBtnEl.textContent = 'حفظ تعديل الفرع';
        if (branchCancelBtnEl) branchCancelBtnEl.hidden = false;
        branchAddForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      controls.appendChild(editBtn);

      if (branches.length > 1) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger btn-sm';
        delBtn.textContent = 'حذف الفرع';
        delBtn.addEventListener('click', async function () {
          if (!confirm('حذف فرع "' + branch.name + '"؟')) return;
          const nextBranches = branches.filter(function (_b, i) {
            return i !== idx;
          });
          try {
            await api('/api/admin/settings', {
              method: 'PUT',
              body: JSON.stringify({ branches: nextBranches }),
            });
            resetBranchForm();
            showToast('تم حذف الفرع وتحديث الموقع.');
            await loadAll();
          } catch (err) {
            showToast(err.message, true);
          }
        });
        controls.appendChild(delBtn);
      }

      card.appendChild(controls);
      branchesListEl.appendChild(card);
    });
  }

  function renderSettings() {
    const s = state.settings || {};
    document.getElementById('set-phoneDisplay').value = s.phoneDisplay || '';
    document.getElementById('set-whatsappNumber').value = s.whatsappNumber || '';
    document.getElementById('set-addressFull').value = s.addressFull || '';
    document.getElementById('set-streetAddress').value = s.streetAddress || '';
    document.getElementById('set-mapsUrl').value = s.mapsUrl || '';

    socialListEl.innerHTML = '';
    const socials = Array.isArray(s.socialLinks) && s.socialLinks.length > 0
      ? s.socialLinks
      : s.facebookHref
        ? [{ platform: 'facebook', label: 'فيسبوك', url: s.facebookHref }]
        : [];
    socials.forEach(function (link) {
      socialListEl.appendChild(createSocialRow(link));
    });

    hoursListEl.innerHTML = '';
    const hours = Array.isArray(s.openingHoursDisplay) ? s.openingHoursDisplay : [];
    hours.forEach(function (h) {
      hoursListEl.appendChild(createHoursRow(h.days, h.hours));
    });
    if (hours.length === 0) {
      hoursListEl.appendChild(createHoursRow('السبت – الخميس', '9:00 صباحًا – 11:00 مساءً'));
    }

    renderBranches();
  }

  settingsForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const phoneDisplay = document.getElementById('set-phoneDisplay').value.trim();
    const whatsappNumber = normalizeEgyptWhatsApp(
      document.getElementById('set-whatsappNumber').value.trim()
    );
    const phoneIntlDigits = normalizeEgyptWhatsApp(phoneDisplay);
    const socialLinks = collectSocialRows();
    const fbLink = socialLinks.find(function (l) { return l.platform === 'facebook'; });
    const payload = {
      phoneDisplay: phoneDisplay,
      phoneIntl: phoneIntlDigits ? '+' + phoneIntlDigits : '+2' + phoneDisplay.replace(/\D/g, ''),
      whatsappNumber: whatsappNumber,
      addressFull: document.getElementById('set-addressFull').value.trim(),
      streetAddress: document.getElementById('set-streetAddress').value.trim(),
      facebookHref: (fbLink && fbLink.url) || '',
      mapsUrl: document.getElementById('set-mapsUrl').value.trim(),
      socialLinks: socialLinks,
      openingHoursDisplay: collectHoursRows(),
    };
    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('تم حفظ البيانات ومواعيد العمل وإعادة بناء الموقع بالكامل.');
      await loadAll();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  branchAddForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const name = document.getElementById('branch-name').value.trim();
    const address = document.getElementById('branch-address').value.trim();
    const phone = document.getElementById('branch-phone').value.trim();
    const mapsUrl = document.getElementById('branch-mapsUrl').value.trim();
    if (!name || !address) return;

    const currentBranches = ((state.settings && state.settings.branches) || []).slice();
    const editIdxRaw = branchEditIndexEl ? branchEditIndexEl.value.trim() : '';
    const isEditing = editIdxRaw !== '' && currentBranches[Number(editIdxRaw)];

    if (isEditing) {
      const idx = Number(editIdxRaw);
      currentBranches[idx] = {
        id: currentBranches[idx].id || 'branch-' + (idx + 1),
        name: name,
        address: address,
        phone: phone,
        mapsUrl: mapsUrl,
      };
    } else {
      currentBranches.push({
        id: 'branch-' + Date.now().toString(36),
        name: name,
        address: address,
        phone: phone,
        mapsUrl: mapsUrl,
      });
    }

    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ branches: currentBranches }),
      });
      resetBranchForm();
      showToast(
        isEditing
          ? 'تم حفظ تعديل الفرع وتحديث الموقع تلقائيًا.'
          : 'تم إضافة الفرع وتحديث صفحة اتصل بنا ونموذج الشكاوى تلقائيًا.'
      );
      await loadAll();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // ---- Notifications Settings (ntfy, Web3Forms Email, Telegram) ----
  const notifForm = document.getElementById('admin-notifications-form');
  const testNotifBtn = document.getElementById('test-notifications-btn');

  function renderNotifications() {
    const n = state.notifications || {};
    const ntfyEl = document.getElementById('notif-ntfyTopic');
    const w3El = document.getElementById('notif-web3formsKey');
    const tgTokenEl = document.getElementById('notif-tgToken');
    const tgChatEl = document.getElementById('notif-tgChatId');
    if (ntfyEl) ntfyEl.value = n.ntfyTopic || '';
    if (w3El) w3El.value = n.web3formsKey || '';
    if (tgTokenEl) tgTokenEl.value = n.telegramBotToken || '';
    if (tgChatEl) tgChatEl.value = n.telegramChatId || '';
  }

  if (notifForm) {
    notifForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        await api('/api/admin/notifications', {
          method: 'PUT',
          body: JSON.stringify({
            ntfyTopic: document.getElementById('notif-ntfyTopic').value.trim(),
            web3formsKey: document.getElementById('notif-web3formsKey').value.trim(),
            telegramBotToken: document.getElementById('notif-tgToken').value.trim(),
            telegramChatId: document.getElementById('notif-tgChatId').value.trim(),
          }),
        });
        showToast('تم حفظ إعدادات تنبيهات الشكاوى بنجاح.');
        await loadAll();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  if (testNotifBtn) {
    testNotifBtn.addEventListener('click', async function () {
      try {
        testNotifBtn.disabled = true;
        const res = await api('/api/admin/notifications/test', { method: 'POST' });
        const okList = (res.results || [])
          .filter(function (r) {
            return r.ok;
          })
          .map(function (r) {
            return r.channel;
          });
        showToast('تم إرسال التنبيه التجريبي بنجاح (' + okList.join(', ') + ').');
      } catch (err) {
        showToast(err.message || 'تعذر إرسال التنبيه التجريبي.', true);
      } finally {
        testNotifBtn.disabled = false;
      }
    });
  }

  // ---- Browser Alerts Enable & Banner Actions ----
  const enableAlertsBtn = document.getElementById('enable-browser-alerts-btn');
  if (enableAlertsBtn) {
    enableAlertsBtn.addEventListener('click', async function () {
      playAlertSound();
      if ('Notification' in window && Notification.permission !== 'granted') {
        try {
          await Notification.requestPermission();
        } catch (_) {}
      }
      updateBrowserAlertButton();
      if ('Notification' in window && Notification.permission === 'granted') {
        await showSystemNotification(
          'تم تفعيل الإشعارات بنجاح — مؤسسة الجلاء',
          'ستصلك تنبيهات الشكاوى الجديدة فورًا على هذا الجهاز.',
          'algalaa-alerts-enabled'
        );
      }
      showToast('تم تفعيل التنبيه الصوتي وإشعارات المتصفح والموبايل للشكاوى الجديدة.');
    });
  }

  const newBannerBtn = document.getElementById('new-complaint-banner-btn');
  if (newBannerBtn) {
    newBannerBtn.addEventListener('click', function () {
      const banner = document.getElementById('new-complaint-banner');
      if (banner) banner.hidden = true;
      const compTab = document.querySelector('.admin-tab[data-tab="complaints"]');
      if (compTab) compTab.click();
      loadAll();
    });
  }

  // ---- Seasonal Occasions Manager (2027 New Year, Ramadan, Eid, Custom) ----
  const occForm = document.getElementById('admin-occasion-form');
  const occThemeEl = document.getElementById('occ-theme');
  const occEnabledEl = document.getElementById('occ-enabled');
  const occOverlayFxEl = document.getElementById('occ-overlayFxEnabled');
  const occBannerEl = document.getElementById('occ-bannerText');
  const occBadgeEl = document.getElementById('occ-badgeText');
  const occPopupEnabledEl = document.getElementById('occ-popupEnabled');
  const occPopupTitleEl = document.getElementById('occ-popupTitle');
  const occPopupBodyEl = document.getElementById('occ-popupBody');
  const occCtaLabelEl = document.getElementById('occ-ctaLabel');
  const occCtaHrefEl = document.getElementById('occ-ctaHref');
  const occDisableBtn = document.getElementById('occ-disable-btn');

  const OCCASION_PRESETS = {
    new_year: {
      bannerText: '✨ كل عام وأنتم بخير بمناسبة العام الجديد 2027 — 67 عامًا من الجودة والثقة في كفر صقر منذ 1960 ✨',
      badgeText: 'عام جديد سعيد 2027 • 67 عامًا منذ 1960',
      popupTitle: 'كل عام وأنتم بخير — عام جديد سعيد 2027',
      popupBody: 'نستقبل معكم عام 2027 بكل حب وثقة، ونواصل رحلة 67 عامًا من الجودة والأصالة في كفر صقر منذ 1960. شرّفونا في فرعنا وتصفحوا أحدث العروض.',
      ctaLabel: 'تصفح عروض 2027',
      ctaHref: '/offers',
    },
    ramadan: {
      bannerText: '🌙 رمضان كريم — ياميش ومكسرات وتمور رمضان الطازجة وصلت فرع مؤسسة الجلاء بكفر صقر 🌙',
      badgeText: 'رمضان كريم • ياميش ومكسرات طازجة',
      popupTitle: 'رمضان كريم من مؤسسة الجلاء',
      popupBody: 'كل عام وأنتم بخير بمناسبة شهر رمضان المبارك — أجود التمور، الزبيب، قمر الدين، المكسرات المحمصة يوميًا، والبقوليات المنقاة متوفرة الآن في فرعنا بكفر صقر.',
      ctaLabel: 'تصفح المنتجات والأسعار',
      ctaHref: '/products',
    },
    eid: {
      bannerText: '🎉 عيد سعيد — كل عام وأنتم بخير، مكسرات وتسالي العيد الطازجة متوفرة الآن في مؤسسة الجلاء 🎉',
      badgeText: 'عيد سعيد • تسالي ومكسرات العيد',
      popupTitle: 'عيد سعيد وكل عام وأنتم بخير',
      popupBody: 'يسعدنا استقبالكم في فرع مؤسسة الجلاء بكفر صقر بأجود تشكيلة مكسرات محمصة يوميًا وتسالي الضيافة للعيد.',
      ctaLabel: 'تصفح العروض',
      ctaHref: '/offers',
    },
  };

  if (occThemeEl) {
    occThemeEl.addEventListener('change', function () {
      const t = occThemeEl.value;
      if (t === 'none') {
        if (occEnabledEl) occEnabledEl.checked = false;
        return;
      }
      if (occEnabledEl) occEnabledEl.checked = true;
      const p = OCCASION_PRESETS[t];
      if (p) {
        if (occBannerEl) occBannerEl.value = p.bannerText;
        if (occBadgeEl) occBadgeEl.value = p.badgeText;
        if (occPopupTitleEl) occPopupTitleEl.value = p.popupTitle;
        if (occPopupBodyEl) occPopupBodyEl.value = p.popupBody;
        if (occCtaLabelEl) occCtaLabelEl.value = p.ctaLabel;
        if (occCtaHrefEl) occCtaHrefEl.value = p.ctaHref;
      }
    });
  }

  function renderOccasion() {
    const o = (state.settings && state.settings.occasion) || {};
    if (occThemeEl) occThemeEl.value = o.theme || 'new_year';
    if (occEnabledEl) occEnabledEl.checked = Boolean(o.enabled);
    if (occOverlayFxEl) occOverlayFxEl.checked = o.overlayFxEnabled !== false;
    if (occBannerEl) occBannerEl.value = o.bannerText || '';
    if (occBadgeEl) occBadgeEl.value = o.badgeText || '';
    if (occPopupEnabledEl) occPopupEnabledEl.checked = Boolean(o.popupEnabled);
    if (occPopupTitleEl) occPopupTitleEl.value = o.popupTitle || '';
    if (occPopupBodyEl) occPopupBodyEl.value = o.popupBody || '';
    if (occCtaLabelEl) occCtaLabelEl.value = o.ctaLabel || '';
    if (occCtaHrefEl) occCtaHrefEl.value = o.ctaHref || '/offers';
  }

  if (occForm) {
    occForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        await api('/api/admin/occasion', {
          method: 'PUT',
          body: JSON.stringify({
            theme: occThemeEl ? occThemeEl.value : 'new_year',
            enabled: occEnabledEl ? occEnabledEl.checked : false,
            overlayFxEnabled: occOverlayFxEl ? occOverlayFxEl.checked : true,
            bannerText: occBannerEl ? occBannerEl.value.trim() : '',
            badgeText: occBadgeEl ? occBadgeEl.value.trim() : '',
            popupEnabled: occPopupEnabledEl ? occPopupEnabledEl.checked : false,
            popupTitle: occPopupTitleEl ? occPopupTitleEl.value.trim() : '',
            popupBody: occPopupBodyEl ? occPopupBodyEl.value.trim() : '',
            ctaLabel: occCtaLabelEl ? occCtaLabelEl.value.trim() : '',
            ctaHref: occCtaHrefEl ? occCtaHrefEl.value : '/offers',
          }),
        });
        showToast('تم حفظ وتحديث أجواء المناسبة على الموقع فورًا.');
        await loadAll();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  if (occDisableBtn) {
    occDisableBtn.addEventListener('click', async function () {
      try {
        await api('/api/admin/occasion', {
          method: 'PUT',
          body: JSON.stringify({ theme: 'none', enabled: false, popupEnabled: false }),
        });
        showToast('تم إيقاف المناسبة وعاد الموقع للوضع العادي.');
        await loadAll();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  // ---- Site Maintenance & Per-Page Locks ----
  const maintForm = document.getElementById('admin-maintenance-form');
  const maintOpenAllBtn = document.getElementById('maint-open-all-btn');
  const maintBanner = document.getElementById('maintenance-active-banner');
  const maintBannerText = document.getElementById('maintenance-active-banner-text');
  const maintUnlockAllBtn = document.getElementById('maintenance-unlock-all-btn');

  const MAINT_PAGE_NAMES = {
    products: 'المنتجات والأسعار',
    offers: 'العروض',
    categories: 'الأقسام',
    faq: 'الأسئلة الشائعة',
    complaints: 'الشكاوى',
    contact: 'اتصل بنا',
  };

  const MAINT_PRESETS = {
    prices: {
      title: 'جاري تحديث الأسعار والمنتجات الآن',
      message: 'جاري تحديث الأسعار والمنتجات الآن — نعود خلال دقائق، وفرعنا مفتوح كالمعتاد في كفر صقر.',
    },
    maintenance: {
      title: 'الموقع تحت الصيانة مؤقتًا',
      message: 'نعمل حاليًا على صيانة وتطوير الموقع لتقديم خدمة أفضل — نعود قريبًا، ونسعد باستقبالكم في فرعنا بكفر صقر.',
    },
    offers_prep: {
      title: 'جاري تجهيز عروض وتخفيضات جديدة',
      message: 'بنجهزلكم عروض جديدة ومميزة حاليًا — تابعونا بعد قليل أو شرّفونا في الفرع مباشرة.',
    },
    inventory: {
      title: 'جاري تحديث المخزون والمنتجات',
      message: 'نراجع حاليًا توافر المنتجات والأصناف الجديدة — نعود خلال وقت قصير، وفرعنا شغال كالمعتاد.',
    },
  };

  const maintPresetEl = document.getElementById('maint-preset');
  const maintTitleEl = document.getElementById('maint-title');
  const maintMsgEl = document.getElementById('maint-message');

  if (maintPresetEl) {
    maintPresetEl.addEventListener('change', function () {
      const p = MAINT_PRESETS[maintPresetEl.value];
      if (p) {
        if (maintTitleEl) maintTitleEl.value = p.title;
        if (maintMsgEl) maintMsgEl.value = p.message;
      } else if (maintTitleEl) {
        maintTitleEl.focus();
      }
    });
  }

  function renderMaintenance() {
    const m = (state.settings && state.settings.maintenance) || {};
    const closedPages = Array.isArray(m.closedPages) ? m.closedPages : [];
    const siteClosedEl = document.getElementById('maint-siteClosed');
    if (siteClosedEl) siteClosedEl.checked = Boolean(m.siteClosed);
    if (maintPresetEl) maintPresetEl.value = m.preset || 'prices';
    if (maintTitleEl) {
      maintTitleEl.value =
        m.title || (MAINT_PRESETS[m.preset || 'prices'] && MAINT_PRESETS[m.preset || 'prices'].title) || '';
    }
    if (maintMsgEl) {
      maintMsgEl.value =
        m.message ||
        'جاري تحديث الأسعار والمنتجات الآن — نعود خلال دقائق، وفرعنا مفتوح كالمعتاد في كفر صقر.';
    }
    document.querySelectorAll('input[name="closedPages"]').forEach(function (cb) {
      cb.checked = closedPages.indexOf(cb.value) !== -1;
    });

    if (maintBanner && maintBannerText) {
      if (m.siteClosed) {
        maintBannerText.textContent = '⚠️ تنبيه: الموقع بالكامل في وضع الصيانة حاليًا ومقفول عن الزوار.';
        maintBanner.hidden = false;
      } else if (closedPages.length > 0) {
        const names = closedPages
          .map(function (k) {
            return MAINT_PAGE_NAMES[k] || k;
          })
          .join('، ');
        maintBannerText.textContent = '⚠️ تنبيه: صفحات مقفولة حاليًا للتحديث (' + names + ').';
        maintBanner.hidden = false;
      } else {
        maintBanner.hidden = true;
      }
    }
  }

  async function saveMaintenanceState(payload, msg) {
    try {
      await api('/api/admin/maintenance', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast(msg || 'تم تحديث حالة الصيانة وقفل الصفحات فورًا.');
      await loadAll();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  if (maintForm) {
    maintForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const closedPages = Array.from(document.querySelectorAll('input[name="closedPages"]:checked')).map(
        function (cb) {
          return cb.value;
        }
      );
      saveMaintenanceState({
        siteClosed: document.getElementById('maint-siteClosed').checked,
        closedPages: closedPages,
        preset: (maintPresetEl && maintPresetEl.value) || 'custom',
        title: (maintTitleEl && maintTitleEl.value.trim()) || '',
        message: (maintMsgEl && maintMsgEl.value.trim()) || '',
      });
    });
  }

  function unlockEverythingNow() {
    saveMaintenanceState(
      {
        siteClosed: false,
        closedPages: [],
        preset: (maintPresetEl && maintPresetEl.value) || 'prices',
        title: (maintTitleEl && maintTitleEl.value.trim()) || '',
        message: (maintMsgEl && maintMsgEl.value.trim()) || '',
      },
      'تم فتح الموقع وكل الصفحات للزوار بنجاح.'
    );
  }

  if (maintOpenAllBtn) maintOpenAllBtn.addEventListener('click', unlockEverythingNow);
  if (maintUnlockAllBtn) maintUnlockAllBtn.addEventListener('click', unlockEverythingNow);

  // ---- Admin Own Password Change ----
  const adminChangePassForm = document.getElementById('admin-change-pass-form');
  if (adminChangePassForm) {
    adminChangePassForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const cur = document.getElementById('admin-current-pass');
      const next = document.getElementById('admin-new-pass');
      try {
        await api('/api/admin/password', {
          method: 'PUT',
          body: JSON.stringify({
            currentPassword: cur.value,
            newPassword: next.value.trim(),
          }),
        });
        cur.value = '';
        next.value = '';
        showToast('تم تغيير كلمة مرور حساب الإدارة بنجاح.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  // ---- Developer-Only Controls (/dev-hookmedia) ----
  const devSettingsForm = document.getElementById('dev-settings-form');
  const devChangePassForm = document.getElementById('dev-change-pass-form');
  const devRebuildBtn = document.getElementById('dev-rebuild-btn');

  function renderDeveloper() {
    if (!isDevPortal || !state.developer) return;
    const n = document.getElementById('dev-name');
    const a = document.getElementById('dev-arabicName');
    const u = document.getElementById('dev-facebookHref');
    if (n) n.value = state.developer.name || '';
    if (a) a.value = state.developer.arabicName || '';
    if (u) u.value = state.developer.facebookHref || '';
  }

  if (devSettingsForm) {
    devSettingsForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        await api('/api/developer/settings', {
          method: 'PUT',
          body: JSON.stringify({
            name: document.getElementById('dev-name').value.trim(),
            arabicName: document.getElementById('dev-arabicName').value.trim(),
            facebookHref: document.getElementById('dev-facebookHref').value.trim(),
          }),
        });
        showToast('تم حفظ بيانات شركة التطوير وتحديث الموقع بالكامل.');
        await loadAll();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  if (devChangePassForm) {
    devChangePassForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const cur = document.getElementById('dev-current-pass');
      const next = document.getElementById('dev-new-pass');
      try {
        await api('/api/developer/password', {
          method: 'PUT',
          body: JSON.stringify({
            currentPassword: cur.value,
            newPassword: next.value.trim(),
          }),
        });
        cur.value = '';
        next.value = '';
        showToast('تم تغيير كلمة مرور حساب المطور بنجاح.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  if (devRebuildBtn) {
    devRebuildBtn.addEventListener('click', async function () {
      try {
        await api('/api/developer/rebuild', { method: 'POST' });
        showToast('تمت إعادة بناء جميع صفحات الـ SEO بنجاح.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  // ---- Sidebar Drawer & Tabs ----
  const sidebarEl = document.getElementById('admin-sidebar');
  const sidebarBackdrop = document.getElementById('admin-sidebar-backdrop');
  const sidebarOpenBtn = document.getElementById('admin-sidebar-open');
  const sidebarCloseBtn = document.getElementById('admin-sidebar-close');
  const workspaceTitleEl = document.getElementById('admin-workspace-title');

  function closeSidebarDrawer() {
    if (sidebarEl) sidebarEl.classList.remove('is-open');
    if (sidebarBackdrop) sidebarBackdrop.hidden = true;
  }

  if (sidebarOpenBtn) {
    sidebarOpenBtn.addEventListener('click', function () {
      if (sidebarEl) sidebarEl.classList.add('is-open');
      if (sidebarBackdrop) sidebarBackdrop.hidden = false;
    });
  }
  if (sidebarCloseBtn) sidebarCloseBtn.addEventListener('click', closeSidebarDrawer);
  if (sidebarBackdrop) sidebarBackdrop.addEventListener('click', closeSidebarDrawer);

  document.querySelectorAll('.admin-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      const key = tab.getAttribute('data-tab');
      const titleText = tab.getAttribute('data-tab-title') || tab.textContent.trim();
      if (workspaceTitleEl) workspaceTitleEl.textContent = titleText;
      document.querySelectorAll('.admin-tab').forEach(function (t) {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.admin-panel').forEach(function (panel) {
        panel.hidden = panel.id !== 'panel-' + key;
      });
      closeSidebarDrawer();
    });
  });

  document.getElementById('complaints-status-filter').addEventListener('change', renderComplaints);
  document.getElementById('refresh-complaints-btn').addEventListener('click', loadAll);

  async function loadAll() {
    const data = await api('/api/admin/overview');
    state.complaints = data.complaints || [];
    state.products = data.products || [];
    state.offers = data.offers || [];
    state.categories = data.categories || [];
    state.faq = data.faq || [];
    state.settings = data.settings || {};
    state.notifications = data.notifications || {};
    lastComplaintsSig = JSON.stringify(state.complaints);
    lastProductsSig = JSON.stringify(state.products);
    lastOffersSig = JSON.stringify(state.offers);
    lastCategoriesSig = JSON.stringify(state.categories);
    lastFaqSig = JSON.stringify(state.faq);
    const maxId = state.complaints.reduce(function (m, c) {
      const n = Number(c.id) || 0;
      return n > m ? n : m;
    }, 0);
    if (lastSeenMaxComplaintId === null || maxId > lastSeenMaxComplaintId) {
      lastSeenMaxComplaintId = maxId;
    }
    if (isDevPortal) {
      const devData = await api('/api/developer/settings').catch(function () {
        return {};
      });
      state.developer = devData.developer || null;
    }
    updateStats();
    renderComplaints();
    renderProducts();
    renderOffers();
    renderCategories();
    renderFaq();
    renderSettings();
    renderOccasion();
    renderMaintenance();
    renderNotifications();
    renderDeveloper();
  }

  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    loginError.hidden = true;
    const password = document.getElementById('admin-password').value;
    try {
      await api(authBase + '/login', {
        method: 'POST',
        body: JSON.stringify({ password: password }),
      });
      document.getElementById('admin-password').value = '';
      showDashboard();
      await loadAll();
    } catch (err) {
      loginError.textContent = err.message;
      loginError.hidden = false;
    }
  });

  logoutBtn.addEventListener('click', async function () {
    await api(authBase + '/logout', { method: 'POST' }).catch(function () {});
    showLogin();
  });

  api(authBase + '/me')
    .then(function () {
      showDashboard();
      return loadAll();
    })
    .catch(function () {
      showLogin();
    });
})();
