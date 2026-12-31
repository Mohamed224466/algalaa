import { SITE } from '../config/site.mjs';
import { escapeHtml } from '../templates/seo.mjs';

export function renderAdminPage({ mode = 'admin' } = {}) {
  const isDev = mode === 'developer';
  const pageTitle = isDev
    ? `لوحة المطور الكاملة | ${SITE.developer.name}`
    : `لوحة تحكم الإدارة | ${SITE.name}`;

  return `<!DOCTYPE html>
<html lang="${SITE.lang}" dir="${SITE.dir}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#170F09">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" type="image/png" sizes="48x48" href="/assets/img/favicon-48.png">
  <link rel="icon" type="image/png" sizes="96x96" href="/assets/img/favicon-96.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Changa:wght@400;600;700&family=El+Messiri:wght@600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/css/tokens.css?v=${SITE.assetVersion}">
  <link rel="stylesheet" href="/assets/css/base.css?v=${SITE.assetVersion}">
  <link rel="stylesheet" href="/assets/css/components.css?v=${SITE.assetVersion}">
  <link rel="stylesheet" href="/assets/css/pages.css?v=${SITE.assetVersion}">
  <link rel="stylesheet" href="/assets/css/admin.css?v=${SITE.assetVersion}">
</head>
<body class="admin-body" data-portal-mode="${isDev ? 'developer' : 'admin'}">

  <!-- Login View (Centered Executive Card) -->
  <section id="admin-login-view" class="admin-login-screen">
    <div class="admin-login-card">
      <img src="${SITE.images.logoSmall}" alt="لوجو ${escapeHtml(SITE.name)}" width="78" height="78" class="admin-login-logo">
      <span class="admin-login-eyebrow">${isDev ? `بوابة المطور — ${escapeHtml(SITE.developer.name)}` : `لوحة تحكم ${escapeHtml(SITE.name)}`}</span>
      <h1>${isDev ? 'تسجيل دخول المطور' : 'تسجيل دخول الإدارة'}</h1>
      <p class="admin-login-sub">${
        isDev
          ? `وصول كامل لإدارة موقع ${escapeHtml(SITE.name)} وإعدادات ${escapeHtml(SITE.developer.name)}.`
          : 'أدخل كلمة مرور الإدارة لإدارة الشكاوى والمنتجات والعروض وإعدادات الموقع.'
      }</p>
      <form id="admin-login-form" class="complaints-form" novalidate>
        <div class="form-field">
          <label for="admin-password">${isDev ? 'كلمة مرور المطور' : 'كلمة المرور'}</label>
          <input type="password" id="admin-password" name="password" autocomplete="current-password" required placeholder="أدخل كلمة المرور">
        </div>
        <div id="admin-login-error" class="form-feedback is-error" role="alert" hidden></div>
        <button type="submit" class="btn btn-primary btn-lg" id="admin-login-btn">${
          isDev ? 'دخول إلى بوابة المطور' : 'دخول إلى لوحة التحكم'
        }</button>
      </form>
      <div class="admin-login-foot">
        <a href="/" class="text-link">← العودة إلى الموقع الرئيسي</a>
      </div>
    </div>
  </section>

  <!-- Modern Executive Dashboard App Shell -->
  <div id="admin-dashboard-view" class="admin-app-shell" hidden>
    <!-- Mobile Sidebar Backdrop -->
    <div class="admin-sidebar-backdrop" id="admin-sidebar-backdrop" hidden></div>

    <!-- Right RTL Sidebar -->
    <aside class="admin-sidebar" id="admin-sidebar" aria-label="قائمة لوحة التحكم">
      <div class="admin-sidebar-head">
        <div class="admin-brand">
          <img src="${SITE.images.logoSmall}" alt="لوجو ${escapeHtml(SITE.name)}" width="42" height="42">
          <div>
            <span class="admin-brand-title">${escapeHtml(SITE.name)}</span>
            <span class="admin-brand-sub">${isDev ? 'بوابة المطور الكاملة' : 'لوحة إدارة المحل'}</span>
          </div>
        </div>
        <button type="button" class="admin-sidebar-close" id="admin-sidebar-close" aria-label="إغلاق القائمة">×</button>
      </div>

      <div class="admin-sidebar-role">
        <span class="admin-role-pill" id="admin-role-badge" hidden></span>
      </div>

      <nav class="admin-sidebar-nav" role="tablist" aria-label="أقسام لوحة التحكم">
        <span class="admin-nav-group-label">إدارة المحتوى</span>
        <button type="button" class="admin-tab is-active" role="tab" aria-selected="true" data-tab="complaints" data-tab-title="الشكاوى الواردة">
          <span class="admin-tab-label">📩 الشكاوى الواردة</span>
          <span class="admin-badge" id="tab-badge-complaints">0</span>
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="products" data-tab-title="المنتجات والأسعار">
          <span class="admin-tab-label">📦 المنتجات والأسعار</span>
          <span class="admin-badge is-subtle" id="tab-badge-products">0</span>
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="offers" data-tab-title="العروض والتخفيضات">
          <span class="admin-tab-label">🏷️ العروض</span>
          <span class="admin-badge is-subtle" id="tab-badge-offers">0</span>
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="categories" data-tab-title="الأقسام">
          <span class="admin-tab-label">📂 الأقسام</span>
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="faq" data-tab-title="الأسئلة الشائعة">
          <span class="admin-tab-label">❓ الأسئلة الشائعة</span>
        </button>

        <span class="admin-nav-group-label">إعدادات والتحكم بالموقع</span>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="occasion" data-tab-title="المناسبات والمواسم">
          <span class="admin-tab-label">✨ المناسبات والمواسم</span>
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="maintenance" data-tab-title="الصيانة وقفل الصفحات">
          <span class="admin-tab-label">🔒 الصيانة وقفل الصفحات</span>
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="notifications" data-tab-title="التنبيهات والإشعارات">
          <span class="admin-tab-label">🔔 التنبيهات والإشعارات</span>
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="settings" data-tab-title="الفروع والمواعيد والروابط">
          <span class="admin-tab-label">📍 الفروع والمواعيد والروابط</span>
        </button>
        ${
          !isDev
            ? `<button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="security" data-tab-title="الأمان وكلمة المرور">
          <span class="admin-tab-label">🔑 كلمة المرور والأمان</span>
        </button>`
            : `<span class="admin-nav-group-label">صلاحيات المطور</span>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="developer" data-tab-title="صلاحيات المطور (Hook & Code)">
          <span class="admin-tab-label">⚡ إعدادات ${escapeHtml(SITE.developer.name)}</span>
        </button>`
        }
      </nav>

      <div class="admin-sidebar-footer">
        <a class="btn btn-dark-ghost btn-sm" href="/" target="_blank" rel="noopener noreferrer" style="width:100%;justify-content:center">عرض الموقع المباشر ↗</a>
        <button type="button" class="btn btn-gold btn-sm" id="admin-logout-btn" style="width:100%;justify-content:center" hidden>تسجيل الخروج</button>
        <div class="admin-sidebar-credit">
          <span>تطوير</span>
          <a
            class="dev-brand"
            href="${SITE.developer.facebookHref}"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="صفحة ${escapeHtml(SITE.developer.name)} (${escapeHtml(SITE.developer.arabicName)}) على فيسبوك"
          >
            <img
              class="dev-logo-mark"
              src="/assets/img/hook-and-code-mark.webp"
              alt="لوجو ${escapeHtml(SITE.developer.name)}"
              width="16"
              height="14"
              loading="lazy"
              decoding="async"
            >
            <strong>${escapeHtml(SITE.developer.name)}</strong>
          </a>
        </div>
      </div>
    </aside>

    <!-- Spacious Workspace -->
    <div class="admin-workspace">
      <header class="admin-workspace-bar">
        <div class="admin-workspace-bar-right">
          <button type="button" class="admin-menu-btn" id="admin-sidebar-open" aria-label="فتح القائمة">☰</button>
          <div>
            <h1 class="admin-workspace-title" id="admin-workspace-title">الشكاوى الواردة</h1>
            <p class="admin-workspace-sub">تحديث فوري مباشر على موقع ${escapeHtml(SITE.name)}</p>
          </div>
        </div>
        <div class="admin-workspace-bar-left">
          <button type="button" class="btn btn-outline btn-sm" id="refresh-complaints-btn">↻ تحديث البيانات</button>
          <a class="btn btn-primary btn-sm" href="/" target="_blank" rel="noopener noreferrer">فتح الموقع ↗</a>
        </div>
      </header>

      <main class="admin-workspace-body">
        <!-- Executive KPI Cards -->
        <div class="admin-stats-grid" aria-label="ملخص لوحة التحكم">
          <div class="admin-stat-card is-highlight">
            <span class="admin-stat-label">شكاوى جديدة</span>
            <strong class="admin-stat-num" id="stat-new-complaints">0</strong>
          </div>
          <div class="admin-stat-card">
            <span class="admin-stat-label">إجمالي الشكاوى</span>
            <strong class="admin-stat-num" id="stat-total-complaints">0</strong>
          </div>
          <div class="admin-stat-card">
            <span class="admin-stat-label">المنتجات</span>
            <strong class="admin-stat-num" id="stat-products">0</strong>
          </div>
          <div class="admin-stat-card">
            <span class="admin-stat-label">العروض</span>
            <strong class="admin-stat-num" id="stat-offers">0</strong>
          </div>
          <div class="admin-stat-card">
            <span class="admin-stat-label">الأقسام</span>
            <strong class="admin-stat-num" id="stat-categories">0</strong>
          </div>
          <div class="admin-stat-card">
            <span class="admin-stat-label">الأسئلة الشائعة</span>
            <strong class="admin-stat-num" id="stat-faq">0</strong>
          </div>
        </div>

        <div id="admin-toast" class="admin-toast" role="status" aria-live="polite" hidden></div>
        <div id="maintenance-active-banner" class="admin-maint-banner" role="alert" hidden>
          <span id="maintenance-active-banner-text">⚠️ تنبيه: وضع الصيانة / قفل الصفحات مفعّل حاليًا.</span>
          <button type="button" class="btn btn-gold btn-sm" id="maintenance-unlock-all-btn">فتح الكل الآن</button>
        </div>
        <div id="new-complaint-banner" class="admin-alert-banner" role="alert" hidden>
          <span id="new-complaint-banner-text">🔔 وصلت شكوى جديدة من الموقع!</span>
          <button type="button" class="btn btn-gold btn-sm" id="new-complaint-banner-btn">عرض الشكاوى الآن</button>
        </div>

        <!-- Panel 1: Complaints -->
        <div class="admin-panel" id="panel-complaints" role="tabpanel">
          <div class="admin-panel-toolbar">
            <div class="admin-panel-tools">
              <button type="button" class="btn btn-gold btn-sm" id="enable-browser-alerts-btn">🔔 تفعيل إشعارات المتصفح والصوت</button>
              <select id="complaints-status-filter" aria-label="تصفية الشكاوى حسب الحالة">
                <option value="all">كل الحالات</option>
                <option value="new">جديدة</option>
                <option value="in_progress">قيد المراجعة</option>
                <option value="resolved">تم الحل</option>
              </select>
            </div>
          </div>
          <div id="complaints-admin-list" class="admin-items-stack"></div>
        </div>

        <!-- Panel 2: Products & Prices -->
        <div class="admin-panel" id="panel-products" role="tabpanel" hidden>
          <div class="admin-split-grid">
            <div class="admin-items-stack">
              <div class="admin-card">
                <h2 id="prod-form-title">إضافة منتج جديد</h2>
                <form id="admin-product-form" class="complaints-form">
                  <input type="hidden" id="prod-id">
                  <div class="form-field">
                    <label for="prod-name">اسم المنتج</label>
                    <input type="text" id="prod-name" required placeholder="مثال: كاجو محمص فاخر">
                  </div>
                  <div class="admin-row-2">
                    <div class="form-field">
                      <label for="prod-category">القسم</label>
                      <select id="prod-category" required></select>
                    </div>
                    <div class="form-field">
                      <label for="prod-unit">وحدة البيع</label>
                      <input type="text" id="prod-unit" list="prod-unit-options" value="كيلو" required placeholder="كيلو / عبوة / قطعة">
                      <datalist id="prod-unit-options">
                        <option value="كيلو"></option>
                        <option value="نص كيلو"></option>
                        <option value="ربع كيلو"></option>
                        <option value="عبوة"></option>
                        <option value="برطمان"></option>
                        <option value="كيس"></option>
                        <option value="زجاجة"></option>
                        <option value="كرتونة"></option>
                        <option value="قطعة"></option>
                      </datalist>
                    </div>
                  </div>
                  <div class="admin-row-2">
                    <div class="form-field">
                      <label for="prod-price">السعر (ج.م)</label>
                      <input type="number" id="prod-price" step="0.5" min="0" required placeholder="مثال: 680">
                    </div>
                    <div class="form-field">
                      <label for="prod-status">الحالة</label>
                      <select id="prod-status">
                        <option value="available">متوفر</option>
                        <option value="out_of_stock">نفذت الكمية مؤقتًا</option>
                        <option value="paused">معلّق للتحديث</option>
                        <option value="hidden">مخفي من الموقع</option>
                      </select>
                    </div>
                  </div>
                  <div class="form-field">
                    <label for="prod-description">وصف مختصر (اختياري)</label>
                    <textarea id="prod-description" rows="2" placeholder="مثال: تحميص يومي طازج..."></textarea>
                  </div>
                  <label class="admin-check-row">
                    <input type="checkbox" id="prod-featured">
                    <span>عرض ضمن مختارات الصفحة الرئيسية</span>
                  </label>
                  <div class="form-field">
                    <label for="prod-image-file">رفع صورة للمنتج من التليفون (اختياري)</label>
                    <input type="file" id="prod-image-file" accept="image/*">
                    <div id="prod-image-preview-wrap" class="offer-upload-preview" hidden>
                      <img id="prod-image-preview" src="" alt="معاينة صورة المنتج">
                      <button type="button" class="btn btn-danger btn-sm" id="prod-image-clear">إزالة الصورة</button>
                    </div>
                  </div>
                  <div class="form-field">
                    <label for="prod-image">أو اختر صورة جاهزة</label>
                    <select id="prod-image">
                      <option value="">بدون صورة (لوجو المحل)</option>
                      <option value="/assets/img/showcase-nuts.webp">صورة المكسرات والتمور</option>
                      <option value="/assets/img/showcase-grains.webp">صورة البقوليات والحبوب</option>
                      <option value="/assets/img/showcase-spices.webp">صورة التوابل وبقالة الجلاء</option>
                    </select>
                  </div>
                  <div class="admin-form-buttons">
                    <button type="submit" class="btn btn-primary">حفظ المنتج</button>
                    <button type="button" class="btn btn-outline" id="prod-cancel-btn" hidden>إلغاء التعديل</button>
                  </div>
                </form>
              </div>

              <div class="admin-card">
                <h3>رفع وتحديث جماعي بملف Excel / CSV</h3>
                <p class="form-intro">صدّر المنتجات الحالية كملف CSV يفتح في Excel، عدّل الأسعار أو أضف أصناف جديدة، ثم ارفعه للتحديث الفوري.</p>
                <div class="admin-form-buttons" style="margin-bottom:0.85rem">
                  <button type="button" class="btn btn-outline btn-sm" id="prod-export-csv-btn">⬇️ تحميل ملف CSV / Excel</button>
                </div>
                <div class="form-field">
                  <label for="prod-import-csv-file">استيراد ملف CSV (الأعمدة: الاسم، القسم، الوحدة، السعر، الحالة، الوصف)</label>
                  <input type="file" id="prod-import-csv-file" accept=".csv,text/csv">
                </div>
              </div>
            </div>

            <div>
              <div class="admin-card" style="margin-bottom:1rem">
                <div class="admin-panel-head" style="margin-bottom:0.75rem">
                  <h2 style="margin:0">قائمة المنتجات والبحث الذكي</h2>
                  <span class="admin-branch-badge" id="admin-products-count-badge">0 منتج</span>
                </div>
                <div class="form-field" style="margin-bottom:0.7rem">
                  <label for="admin-products-search" class="sr-only">بحث ذكي في المنتجات</label>
                  <input
                    type="search"
                    id="admin-products-search"
                    placeholder="🔍 بحث ذكي بالكلمة الأقرب (مثلاً: كجو، فزدق، عدس، محمس...)"
                    autocomplete="off"
                  >
                </div>
                <div class="admin-row-2" style="margin-bottom:0.85rem">
                  <select id="admin-products-cat-filter" class="admin-note-input" aria-label="تصفية حسب القسم">
                    <option value="all">كل الأقسام</option>
                  </select>
                  <select id="admin-products-status-filter" class="admin-note-input" aria-label="تصفية حسب الحالة">
                    <option value="all">كل الحالات</option>
                    <option value="available">متوفر</option>
                    <option value="out_of_stock">نفذت الكمية</option>
                    <option value="paused">معلّق للتحديث</option>
                    <option value="hidden">مخفي</option>
                  </select>
                </div>

                <div class="admin-bulk-bar" id="products-bulk-bar">
                  <label class="admin-check-row" style="font-size:0.84rem">
                    <input type="checkbox" id="prod-select-all">
                    <span>تحديد الكل (<span id="prod-selected-count">0</span>)</span>
                  </label>
                  <div class="admin-bulk-actions">
                    <button type="button" class="btn btn-whatsapp btn-sm" data-bulk-status="available">متوفر</button>
                    <button type="button" class="btn btn-gold btn-sm" data-bulk-status="paused">تعليق للتحديث</button>
                    <button type="button" class="btn btn-outline btn-sm" data-bulk-status="out_of_stock">نفذت الكمية</button>
                    <button type="button" class="btn btn-outline btn-sm" data-bulk-status="hidden">إخفاء</button>
                    <button type="button" class="btn btn-danger btn-sm" id="prod-bulk-delete-btn">حذف المحدد</button>
                  </div>
                </div>
              </div>

              <div id="products-admin-list" class="admin-items-stack"></div>
            </div>
          </div>
        </div>

        <!-- Panel 3: Offers -->
        <div class="admin-panel" id="panel-offers" role="tabpanel" hidden>
          <div class="admin-split-grid">
            <div class="admin-card">
              <h2 id="offer-form-title">إضافة عرض جديد</h2>
              <form id="admin-offer-form" class="complaints-form">
                <input type="hidden" name="id" id="offer-id">
                <div class="form-field">
                  <label for="offer-title">عنوان العرض</label>
                  <input type="text" id="offer-title" name="title" required placeholder="مثال: عرض مكسرات السنة الجديدة">
                </div>
                <div class="form-field">
                  <label for="offer-description">وصف العرض</label>
                  <textarea id="offer-description" name="description" rows="3" required placeholder="تفاصيل العرض..."></textarea>
                </div>
                <div class="admin-row-2">
                  <div class="form-field">
                    <label for="offer-startsAt">تاريخ البداية</label>
                    <input type="date" id="offer-startsAt" name="startsAt" required>
                  </div>
                  <div class="form-field">
                    <label for="offer-endsAt">تاريخ النهاية (اختياري)</label>
                    <input type="date" id="offer-endsAt" name="endsAt">
                  </div>
                </div>
                <label class="admin-check-row">
                  <input type="checkbox" id="offer-untilStockLasts" name="untilStockLasts" checked>
                  <span>ساري حتى نفاذ الكمية (يمكن إنهاؤه قبل المدة في أي وقت)</span>
                </label>
                <label class="admin-check-row">
                  <input type="checkbox" id="offer-soldOut" name="soldOut">
                  <span>إنهاء العرض فورًا (نفذت الكمية / العرض خلص)</span>
                </label>
                <div class="form-field">
                  <label for="offer-price">السعر / نسبة الخصم (نص للعرض — اختياري)</label>
                  <input type="text" id="offer-price" name="price" placeholder="مثال: خصم 15% في الفرع">
                </div>
                <div class="admin-row-2">
                  <div class="form-field">
                    <label for="offer-linkedProductId">ربط العرض بمنتج (اختياري)</label>
                    <select id="offer-linkedProductId" name="linkedProductId">
                      <option value="">عرض عام (غير مربوط بمنتج واحد)</option>
                    </select>
                  </div>
                  <div class="form-field">
                    <label for="offer-offerPrice">سعر العرض للمنتج (ج.م)</label>
                    <input type="number" id="offer-offerPrice" name="offerPrice" step="0.5" min="0" placeholder="مثال: 610">
                  </div>
                </div>
                <div class="form-field">
                  <label for="offer-image-file">رفع صورة للعرض من التليفون (اختياري)</label>
                  <input type="file" id="offer-image-file" accept="image/*">
                  <div id="offer-image-preview-wrap" class="offer-upload-preview" hidden>
                    <img id="offer-image-preview" src="" alt="معاينة صورة العرض">
                    <button type="button" class="btn btn-danger btn-sm" id="offer-image-clear">إزالة الصورة</button>
                  </div>
                </div>
                <div class="form-field">
                  <label for="offer-image">أو اختر صورة جاهزة للعرض</label>
                  <select id="offer-image" name="image">
                    <option value="/assets/img/showcase-nuts.webp">صورة المكسرات والتمور</option>
                    <option value="/assets/img/showcase-grains.webp">صورة البقوليات والحبوب</option>
                    <option value="/assets/img/showcase-spices.webp">صورة التوابل وبقالة الجلاء</option>
                    <option value="">بدون صورة (لوجو المحل)</option>
                  </select>
                </div>
                <div class="admin-form-buttons">
                  <button type="submit" class="btn btn-primary">حفظ العرض</button>
                  <button type="button" class="btn btn-outline" id="offer-cancel-btn" hidden>إلغاء التعديل</button>
                </div>
              </form>
            </div>

            <div>
              <h2 class="admin-col-heading">العروض الحالية</h2>
              <div id="offers-admin-list" class="admin-items-stack"></div>
            </div>
          </div>
        </div>

        <!-- Panel 4: Categories -->
        <div class="admin-panel" id="panel-categories" role="tabpanel" hidden>
          <div class="admin-split-grid">
            <div class="admin-card">
              <h2 id="cat-form-title">إضافة / تعديل قسم</h2>
              <form id="admin-cat-form" class="complaints-form">
                <input type="hidden" name="id" id="cat-id">
                <div class="form-field">
                  <label for="cat-name">اسم القسم</label>
                  <input type="text" id="cat-name" name="name" required placeholder="مثال: مكسرات">
                </div>
                <div class="form-field">
                  <label for="cat-description">وصف القسم</label>
                  <textarea id="cat-description" name="description" rows="3" required placeholder="وصف مختصر للقسم..."></textarea>
                </div>
                <div class="form-field">
                  <label for="cat-icon">الأيقونة</label>
                  <select id="cat-icon" name="icon">
                    <option value="nuts">مكسرات</option>
                    <option value="grains">بقوليات وحبوب</option>
                    <option value="spices">توابل معلبة</option>
                    <option value="seasonal">مستلزمات موسمية</option>
                    <option value="grocery">بقالة</option>
                    <option value="wholesale">جملة وقطاعي</option>
                  </select>
                </div>
                <div class="admin-form-buttons">
                  <button type="submit" class="btn btn-primary">حفظ القسم</button>
                  <button type="button" class="btn btn-outline" id="cat-cancel-btn" hidden>إلغاء التعديل</button>
                </div>
              </form>
            </div>

            <div>
              <h2 class="admin-col-heading">الأقسام المنشورة</h2>
              <div id="categories-admin-list" class="admin-items-stack"></div>
            </div>
          </div>
        </div>

        <!-- Panel 5: FAQ -->
        <div class="admin-panel" id="panel-faq" role="tabpanel" hidden>
          <div class="admin-split-grid">
            <div class="admin-card">
              <h2 id="faq-form-title">إضافة سؤال شائع</h2>
              <form id="admin-faq-form" class="complaints-form">
                <input type="hidden" name="id" id="faq-id">
                <div class="form-field">
                  <label for="faq-question">السؤال</label>
                  <input type="text" id="faq-question" name="question" required placeholder="مثال: ما هي مواعيد العمل؟">
                </div>
                <div class="form-field">
                  <label for="faq-answer">الإجابة</label>
                  <textarea id="faq-answer" name="answer" rows="4" required placeholder="اكتب الإجابة الواضحة..."></textarea>
                </div>
                <div class="admin-form-buttons">
                  <button type="submit" class="btn btn-primary">حفظ السؤال</button>
                  <button type="button" class="btn btn-outline" id="faq-cancel-btn" hidden>إلغاء التعديل</button>
                </div>
              </form>
            </div>

            <div>
              <h2 class="admin-col-heading">الأسئلة المنشورة</h2>
              <div id="faq-admin-list" class="admin-items-stack"></div>
            </div>
          </div>
        </div>

        <!-- Panel 6: Seasonal Occasions (New Year 2027, Ramadan, Eid, Custom) -->
        <div class="admin-panel" id="panel-occasion" role="tabpanel" hidden>
          <div class="admin-card admin-narrow-card">
            <h2>✨ المناسبات والمواسم (بداية السنة 2027 • رمضان • العيد)</h2>
            <p class="form-intro">فعّل أجواء المناسبات على الموقع بضغطة واحدة (شريط تهنئة ذهبي + بريق ناعم في الهيرو + بطاقة ترحيب مرة واحدة للزائر) أو أوقفها في أي وقت.</p>
            <form id="admin-occasion-form" class="complaints-form">
              <div class="admin-row-2">
                <div class="form-field">
                  <label for="occ-theme">اختر المناسبة</label>
                  <select id="occ-theme">
                    <option value="new_year">✨ بداية العام الجديد 2027</option>
                    <option value="ramadan">🌙 شهر رمضان الكريم</option>
                    <option value="eid">🎉 عيد سعيد</option>
                    <option value="custom">✍️ مناسبة مخصصة (أكتبها بنفسي)</option>
                    <option value="none">إيقاف (الوضع العادي بدون مناسبة)</option>
                  </select>
                </div>
                <div class="form-field" style="justify-content:flex-end">
                  <label class="admin-check-row" style="margin-top:1.7rem">
                    <input type="checkbox" id="occ-enabled" checked>
                    <span>تفعيل المناسبة على الموقع الآن</span>
                  </label>
                </div>
              </div>

              <div class="form-field">
                <label for="occ-bannerText">نص شريط التهنئة الذهبي أعلى الموقع</label>
                <input type="text" id="occ-bannerText" placeholder="✨ كل عام وأنتم بخير بمناسبة العام الجديد 2027...">
              </div>

              <div class="form-field">
                <label for="occ-badgeText">شارة التهنئة في الصفحة الرئيسية (الهيرو)</label>
                <input type="text" id="occ-badgeText" placeholder="عام جديد سعيد 2027 • 67 عامًا منذ 1960">
              </div>

              <label class="admin-check-row">
                <input type="checkbox" id="occ-overlayFxEnabled" checked>
                <span>✨ تشغيل مؤثرات البهجة الاحتفالية فوق الصفحة عند كل تحميل (ألعاب نارية وزينة ترحيبية تظهر وتختفي تلقائيًا)</span>
              </label>

              <label class="admin-check-row">
                <input type="checkbox" id="occ-popupEnabled">
                <span>إظهار بطاقة ترحيب منبثقة (Popup) للزائر مرة واحدة عند فتح الرئيسية (اختياري)</span>
              </label>

              <div class="form-field">
                <label for="occ-popupTitle">عنوان بطاقة الترحيب</label>
                <input type="text" id="occ-popupTitle" placeholder="كل عام وأنتم بخير — عام جديد سعيد 2027">
              </div>

              <div class="form-field">
                <label for="occ-popupBody">نص بطاقة الترحيب</label>
                <textarea id="occ-popupBody" rows="3" placeholder="رسالة التهنئة للعملاء..."></textarea>
              </div>

              <div class="admin-row-2">
                <div class="form-field">
                  <label for="occ-ctaLabel">نص الزرار في الشريط والترحيب</label>
                  <input type="text" id="occ-ctaLabel" placeholder="تصفح عروض 2027">
                </div>
                <div class="form-field">
                  <label for="occ-ctaHref">الرابط عند الضغط على الزرار</label>
                  <select id="occ-ctaHref">
                    <option value="/offers">صفحة العروض (/offers)</option>
                    <option value="/products">المنتجات والأسعار (/products)</option>
                    <option value="/categories">الأقسام (/categories)</option>
                    <option value="/contact">العنوان والتواصل (/contact)</option>
                  </select>
                </div>
              </div>

              <div class="admin-form-buttons">
                <button type="submit" class="btn btn-primary">حفظ وتطبيق المناسبة فورًا</button>
                <button type="button" class="btn btn-outline" id="occ-disable-btn">إيقاف المناسبة</button>
              </div>
            </form>
          </div>
        </div>

        <!-- Panel 7: Maintenance & Per-Page Locks -->
        <div class="admin-panel" id="panel-maintenance" role="tabpanel" hidden>
          <div class="admin-card admin-narrow-card">
            <h2>🔒 وضع الصيانة وقفل الصفحات</h2>
            <p class="form-intro">تقدر تقفل الموقع كله مؤقتًا، أو تقفل صفحات معينة بس أثناء تعديل الأسعار (ولوحة التحكم وبوابة المطور يفضلوا شغالين دايمًا).</p>
            <form id="admin-maintenance-form" class="complaints-form">
              <label class="admin-check-row">
                <input type="checkbox" id="maint-siteClosed">
                <span>قفل الموقع بالكامل مؤقتًا (وضع الصيانة الشامل)</span>
              </label>

              <div class="form-field">
                <label>أو حدّد صفحات معينة لقفلها مؤقتًا فقط:</label>
                <div class="admin-page-locks-grid">
                  <label class="admin-check-row"><input type="checkbox" name="closedPages" value="products"><span>المنتجات والأسعار (/products)</span></label>
                  <label class="admin-check-row"><input type="checkbox" name="closedPages" value="offers"><span>العروض (/offers)</span></label>
                  <label class="admin-check-row"><input type="checkbox" name="closedPages" value="categories"><span>الأقسام (/categories)</span></label>
                  <label class="admin-check-row"><input type="checkbox" name="closedPages" value="faq"><span>الأسئلة الشائعة (/faq)</span></label>
                  <label class="admin-check-row"><input type="checkbox" name="closedPages" value="complaints"><span>الشكاوى (/complaints)</span></label>
                  <label class="admin-check-row"><input type="checkbox" name="closedPages" value="contact"><span>اتصل بنا (/contact)</span></label>
                </div>
              </div>

              <div class="form-field">
                <label for="maint-preset">اختر سبب / رسالة القفل (أو اكتب جملة مخصصة)</label>
                <select id="maint-preset">
                  <option value="prices">تحديث الأسعار والمنتجات</option>
                  <option value="maintenance">الموقع تحت الصيانة</option>
                  <option value="offers_prep">تجهيز عروض وتخفيضات جديدة</option>
                  <option value="inventory">جرد وتحديث المخزون</option>
                  <option value="custom">كتابة عنوان وجملة مخصصة بنفسي</option>
                </select>
              </div>

              <div class="form-field">
                <label for="maint-title">عنوان شاشة القفل</label>
                <input type="text" id="maint-title" placeholder="مثال: الموقع تحت الصيانة مؤقتًا">
              </div>

              <div class="form-field">
                <label for="maint-message">الجملة / الرسالة التي تظهر للعميل أثناء القفل</label>
                <textarea id="maint-message" rows="2" placeholder="جاري تحديث الأسعار والمنتجات الآن — نعود خلال دقائق، وفرعنا مفتوح كالمعتاد في كفر صقر."></textarea>
                <span class="field-hint">يظهر تلقائيًا مع الرسالة عنوان المحل + الخريطة المدمجة + زر فتح خرائط جوجل + الاتصال والواتساب.</span>
              </div>

              <div class="admin-form-buttons">
                <button type="submit" class="btn btn-primary">حفظ حالة الصيانة وتحديث الموقع</button>
                <button type="button" class="btn btn-whatsapp" id="maint-open-all-btn">فتح كل الصفحات والموقع</button>
              </div>
            </form>
          </div>
        </div>

        <!-- Panel 8: Notifications -->
        <div class="admin-panel" id="panel-notifications" role="tabpanel" hidden>
          <div class="admin-card admin-narrow-card">
            <h2>🔔 تنبيهات وإشعارات الشكاوى الجديدة</h2>
            <p class="form-intro">علشان تعرف فورًا أول ما عميل يبعت شكوى جديدة حتى لو المتصفح مقفول، فعّل أي وسيلة من دول (مجانيين 100%):</p>
            <form id="admin-notifications-form" class="complaints-form">
              <div class="form-field">
                <label for="notif-ntfyTopic">1️⃣ إشعار فوري على الموبايل (تطبيق ntfy المجاني — الأسرع والأسهل)</label>
                <input type="text" id="notif-ntfyTopic" dir="ltr" placeholder="مثال: algalaa-alerts-1960">
                <span class="field-hint">نزّل تطبيق <strong>ntfy</strong> المجاني على Android أو iPhone، اضغط (+) واكتب نفس اسم القناة السرية اللي هتكتبها هنا.</span>
              </div>

              <div class="form-field">
                <label for="notif-web3formsKey">2️⃣ تنبيه على الإيميل Gmail (مجاني عبر Web3Forms Access Key)</label>
                <input type="text" id="notif-web3formsKey" dir="ltr" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx">
                <span class="field-hint">ادخل على <a href="https://web3forms.com/#start" target="_blank" rel="noopener noreferrer">web3forms.com</a> واكتب إيميلك، هيوصلك <strong>Access Key</strong> مجاني في ثانية — الصقه هنا.</span>
              </div>

              <div class="admin-row-2">
                <div class="form-field">
                  <label for="notif-tgToken">3️⃣ تيليجرام Bot Token (اختياري)</label>
                  <input type="text" id="notif-tgToken" dir="ltr" placeholder="123456:ABC-DEF...">
                </div>
                <div class="form-field">
                  <label for="notif-tgChatId">تيليجرام Chat ID (اختياري)</label>
                  <input type="text" id="notif-tgChatId" dir="ltr" placeholder="123456789">
                </div>
              </div>

              <div class="admin-form-buttons">
                <button type="submit" class="btn btn-primary">حفظ إعدادات التنبيهات</button>
                <button type="button" class="btn btn-gold" id="test-notifications-btn">إرسال تنبيه تجريبي الآن</button>
              </div>
            </form>
          </div>
        </div>

        <!-- Panel 9: Branches, Opening Hours & Links -->
        <div class="admin-panel" id="panel-settings" role="tabpanel" hidden>
          <div class="admin-settings-stack">
            <form id="admin-settings-form" class="admin-settings-form-wrap">
              <!-- Card 1: Core Contact & Location -->
              <div class="admin-card">
                <div class="admin-section-header">
                  <div>
                    <h2>📞 بيانات التواصل والعنوان الرئيسي</h2>
                    <p class="form-intro">أي تعديل هنا يتحفظ فورًا ويتحدث تلقائيًا في الهيدر والفوتر والخرائط وصفحة اتصل بنا.</p>
                  </div>
                </div>
                <div class="complaints-form">
                  <div class="admin-row-2">
                    <div class="form-field">
                      <label for="set-phoneDisplay">رقم التليفون للاتصال المباشر</label>
                      <input type="text" id="set-phoneDisplay" dir="ltr" required placeholder="01060080105">
                      <span class="field-hint">يظهر في زر «اتصل بنا» للاتصال التليفوني المباشر.</span>
                    </div>
                    <div class="form-field">
                      <label for="set-whatsappNumber">رقم الواتساب الدولي (بدون +)</label>
                      <input type="text" id="set-whatsappNumber" dir="ltr" required placeholder="201060080105">
                      <span class="field-hint">رقم مستقل للواتساب والرد على الشكاوى (يبدأ بـ 20).</span>
                    </div>
                  </div>
                  <div class="admin-row-2">
                    <div class="form-field">
                      <label for="set-addressFull">العنوان الرئيسي الكامل</label>
                      <input type="text" id="set-addressFull" required placeholder="الشرقية - كفر صقر - شارع الجلاء بجوار عمر أفندي">
                    </div>
                    <div class="form-field">
                      <label for="set-streetAddress">اسم الشارع الرئيسي (للخريطة والـ SEO)</label>
                      <input type="text" id="set-streetAddress" required placeholder="شارع الجلاء بجوار عمر أفندي">
                    </div>
                  </div>
                  <div class="form-field">
                    <label for="set-mapsUrl">رابط خرائط جوجل (للفرع الرئيسي)</label>
                    <input type="url" id="set-mapsUrl" dir="ltr" required placeholder="https://maps.app.goo.gl/...">
                  </div>
                </div>
              </div>

              <!-- Card 2 Pair: Opening Hours + Social Links (side-by-side spacious cards) -->
              <div class="admin-settings-pair">
                <div class="admin-card">
                  <div class="admin-panel-head" style="margin-bottom:0.85rem">
                    <div>
                      <h2 style="margin-bottom:0.2rem">🕒 مواعيد العمل</h2>
                      <p class="form-intro" style="margin:0">أضف أو عدّل أيام وساعات العمل كما تظهر للعملاء.</p>
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" id="add-hours-row-btn">+ إضافة موعد</button>
                  </div>
                  <div id="hours-editor-list" class="admin-items-stack"></div>
                </div>

                <div class="admin-card">
                  <div class="admin-panel-head" style="margin-bottom:0.85rem">
                    <div>
                      <h2 style="margin-bottom:0.2rem">🌐 روابط السوشيال ميديا</h2>
                      <p class="form-intro" style="margin:0">فيسبوك، إنستجرام، تيك توك أو أي رابط رسمي للمؤسسة.</p>
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" id="add-social-row-btn">+ إضافة رابط</button>
                  </div>
                  <div id="social-editor-list" class="admin-items-stack"></div>
                </div>
              </div>

              <!-- Unified Save Bar -->
              <div class="admin-settings-savebar">
                <span class="admin-savebar-note">💾 التعديلات في البيانات والمواعيد وروابط السوشيال تُحفظ معًا وتنشر فورًا.</span>
                <button type="submit" class="btn btn-primary">حفظ البيانات والمواعيد والروابط</button>
              </div>
            </form>

            <!-- Card 3: Branches Manager (Clean 2-col split: Existing Branches + Add/Edit Form) -->
            <div class="admin-card">
              <div class="admin-panel-head" style="margin-bottom:1rem">
                <div>
                  <h2 style="margin-bottom:0.2rem">📍 إدارة فروع مؤسسة الجلاء</h2>
                  <p class="form-intro" style="margin:0">لو أضفت أكتر من فرع، هتظهر الفروع تلقائيًا في صفحة «اتصل بنا» وقائمة اختيار الفرع في نموذج الشكاوى.</p>
                </div>
                <span class="admin-branch-badge" id="admin-branches-count-badge">1 فرع</span>
              </div>

              <div class="admin-branches-grid">
                <div>
                  <div id="branches-admin-list" class="admin-items-stack"></div>
                </div>

                <form id="admin-branch-add-form" class="admin-branch-form-box complaints-form">
                  <input type="hidden" id="branch-edit-index" value="">
                  <div class="admin-panel-head" style="margin-bottom:0.2rem">
                    <h3 id="branch-form-title" style="margin:0">➕ إضافة فرع جديد</h3>
                    <button type="button" class="btn btn-outline btn-sm" id="branch-cancel-btn" hidden>إلغاء التعديل</button>
                  </div>
                  <div class="form-field">
                    <label for="branch-name">اسم الفرع</label>
                    <input type="text" id="branch-name" required placeholder="مثال: فرع الزقازيق">
                  </div>
                  <div class="form-field">
                    <label for="branch-address">عنوان الفرع بالتفصيل</label>
                    <input type="text" id="branch-address" required placeholder="الشرقية - ...">
                  </div>
                  <div class="admin-row-2">
                    <div class="form-field">
                      <label for="branch-phone">تليفون الفرع (اختياري)</label>
                      <input type="text" id="branch-phone" dir="ltr" placeholder="010...">
                    </div>
                    <div class="form-field">
                      <label for="branch-mapsUrl">رابط الخريطة (اختياري)</label>
                      <input type="url" id="branch-mapsUrl" dir="ltr" placeholder="https://maps.app.goo.gl/...">
                    </div>
                  </div>
                  <div class="admin-form-buttons">
                    <button type="submit" class="btn btn-gold" id="branch-submit-btn">إضافة الفرع وتحديث الموقع</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>

        ${
          !isDev
            ? `<!-- Panel 10: Admin Security -->
        <div class="admin-panel" id="panel-security" role="tabpanel" hidden>
          <div class="admin-card admin-narrow-card">
            <h2>🔑 تغيير كلمة مرور حساب الإدارة</h2>
            <p class="form-intro">تغيير كلمة المرور الخاصة بحساب إدارة المحل فقط.</p>
            <form id="admin-change-pass-form" class="complaints-form">
              <div class="form-field">
                <label for="admin-current-pass">كلمة المرور الحالية</label>
                <input type="password" id="admin-current-pass" autocomplete="current-password" required>
              </div>
              <div class="form-field">
                <label for="admin-new-pass">كلمة المرور الجديدة</label>
                <input type="password" id="admin-new-pass" autocomplete="new-password" minlength="6" required placeholder="6 أحرف على الأقل">
              </div>
              <button type="submit" class="btn btn-primary">تحديث كلمة المرور</button>
            </form>
          </div>
        </div>`
            : `<!-- Panel 10: Developer-Only Panel (Hook & Code) -->
        <div class="admin-panel" id="panel-developer" role="tabpanel" hidden>
          <div class="admin-split-grid">
            <div class="admin-card">
              <h2>بيانات ورابط شركة التطوير (${escapeHtml(SITE.developer.name)})</h2>
              <p class="form-intro">تظهر هذه البيانات في فوتر كل صفحات الموقع ولوحة الإدارة ولا يراها حساب إدارة المحل.</p>
              <form id="dev-settings-form" class="complaints-form">
                <div class="form-field">
                  <label for="dev-name">اسم الشركة بالإنجليزية</label>
                  <input type="text" id="dev-name" dir="ltr" required>
                </div>
                <div class="form-field">
                  <label for="dev-arabicName">اسم الشركة بالعربية</label>
                  <input type="text" id="dev-arabicName" required>
                </div>
                <div class="form-field">
                  <label for="dev-facebookHref">رابط شركة التطوير</label>
                  <input type="url" id="dev-facebookHref" dir="ltr" required>
                </div>
                <button type="submit" class="btn btn-primary">حفظ بيانات المطور وتحديث الموقع</button>
              </form>
            </div>

            <div class="admin-items-stack">
              <div class="admin-card">
                <h2>تغيير كلمة مرور حساب المطور</h2>
                <p class="form-intro">تغيير كلمة المرور الخاصة بحساب المطور فقط (مستقلة تمامًا عن حساب إدارة المحل).</p>
                <form id="dev-change-pass-form" class="complaints-form">
                  <div class="form-field">
                    <label for="dev-current-pass">كلمة المرور الحالية</label>
                    <input type="password" id="dev-current-pass" autocomplete="current-password" required>
                  </div>
                  <div class="form-field">
                    <label for="dev-new-pass">كلمة المرور الجديدة</label>
                    <input type="password" id="dev-new-pass" autocomplete="new-password" minlength="6" required placeholder="6 أحرف على الأقل">
                  </div>
                  <button type="submit" class="btn btn-gold">تحديث كلمة مرور المطور</button>
                </form>
              </div>

              <div class="admin-card">
                <h2>أدوات الصيانة والنسخ الاحتياطي</h2>
                <div class="admin-form-buttons">
                  <button type="button" class="btn btn-outline" id="dev-rebuild-btn">إعادة بناء صفحات الـ SEO يدويًا</button>
                  <a class="btn btn-primary" href="/api/developer/export-complaints">تحميل نسخة احتياطية للشكاوى (JSON)</a>
                </div>
              </div>
            </div>
          </div>
        </div>`
        }
      </main>
    </div>
  </div>

  <script src="/assets/js/arabic-search.js?v=${SITE.assetVersion}" defer></script>
  <script src="/assets/js/admin.js?v=${SITE.assetVersion}" defer></script>
</body>
</html>
`;
}
