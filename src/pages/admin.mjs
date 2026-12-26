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
  <header class="admin-topbar">
    <div class="container admin-topbar-inner">
      <div class="admin-brand">
        <img src="${SITE.images.logoSmall}" alt="لوجو ${escapeHtml(SITE.name)}" width="40" height="40">
        <div>
          <span class="admin-brand-title">${
            isDev
              ? `بوابة المطور — ${escapeHtml(SITE.developer.name)}`
              : `لوحة تحكم ${escapeHtml(SITE.name)}`
          }</span>
          <span class="admin-brand-sub">${
            isDev
              ? `إدارة شاملة لموقع ${escapeHtml(SITE.name)} وصلاحيات شركة التطوير`
              : 'إدارة الشكاوى والعروض والروابط والمحتوى'
          }</span>
        </div>
      </div>
      <div class="admin-topbar-actions">
        <span class="admin-role-pill" id="admin-role-badge" hidden></span>
        <a class="btn btn-dark-ghost btn-sm" href="/" target="_blank" rel="noopener noreferrer">عرض الموقع</a>
        <button type="button" class="btn btn-gold btn-sm" id="admin-logout-btn" hidden>تسجيل الخروج</button>
      </div>
    </div>
  </header>

  <main class="admin-main container">
    <!-- Login View -->
    <section id="admin-login-view" class="admin-login-wrap">
      <div class="surface-card admin-login-card">
        <img src="${SITE.images.logoSmall}" alt="لوجو ${escapeHtml(SITE.name)}" width="76" height="76" class="admin-login-logo">
        <h1>${isDev ? 'دخول المطور' : 'تسجيل دخول الإدارة'}</h1>
        <p class="admin-login-sub">${
          isDev
            ? `بوابة خاصة بفريق ${escapeHtml(SITE.developer.name)} (${escapeHtml(SITE.developer.arabicName)}) — وصول كامل للوحة.`
            : 'أدخل كلمة مرور لوحة التحكم لإدارة الشكاوى والعروض والروابط.'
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
      </div>
    </section>

    <!-- Dashboard View -->
    <section id="admin-dashboard-view" hidden>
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
          <span class="admin-stat-label">العروض المسجلة</span>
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

      <nav class="admin-tabs" role="tablist" aria-label="أقسام لوحة التحكم">
        <button type="button" class="admin-tab is-active" role="tab" aria-selected="true" data-tab="complaints">
          الشكاوى الواردة <span class="admin-badge" id="tab-badge-complaints">0</span>
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="products">
          المنتجات والأسعار
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="offers">
          العروض
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="categories">
          الأقسام
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="faq">
          الأسئلة الشائعة
        </button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="settings">
          الفروع والمواعيد والروابط
        </button>
        ${
          isDev
            ? `<button type="button" class="admin-tab" role="tab" aria-selected="false" data-tab="developer">
          صلاحيات المطور
        </button>`
            : ''
        }
      </nav>

      <!-- Tab 1: Complaints -->
      <div class="admin-panel" id="panel-complaints" role="tabpanel">
        <div class="admin-panel-head">
          <h2>الشكاوى الواردة من الموقع</h2>
          <div class="admin-panel-tools">
            <button type="button" class="btn btn-gold btn-sm" id="enable-browser-alerts-btn">🔔 تفعيل إشعارات المتصفح والصوت</button>
            <select id="complaints-status-filter" aria-label="تصفية الشكاوى حسب الحالة">
              <option value="all">كل الحالات</option>
              <option value="new">جديدة</option>
              <option value="in_progress">قيد المراجعة</option>
              <option value="resolved">تم الحل</option>
            </select>
            <button type="button" class="btn btn-outline btn-sm" id="refresh-complaints-btn">تحديث</button>
          </div>
        </div>
        <div id="complaints-admin-list" class="admin-items-stack"></div>
      </div>

      <!-- Tab 1.5: Products & Prices -->
      <div class="admin-panel" id="panel-products" role="tabpanel" hidden>
        <div class="admin-split-grid">
          <div class="admin-items-stack">
            <div class="surface-card">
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
                <div class="form-field">
                  <label for="prod-price">السعر (ج.م)</label>
                  <input type="number" id="prod-price" step="0.5" min="0" required placeholder="مثال: 680">
                </div>
                <div class="form-field">
                  <label for="prod-status">حالة المنتج على الموقع</label>
                  <select id="prod-status">
                    <option value="available">متوفر (ظاهر ويمكن إضافته لقائمة المشتريات)</option>
                    <option value="out_of_stock">نفذت الكمية مؤقتًا (يقفل العرض المربوط تلقائيًا)</option>
                    <option value="paused">معلّق للتحديث (يظهر "جاري تحديث السعر")</option>
                    <option value="hidden">مخفي تمامًا من الموقع (موسمي / مؤرشف)</option>
                  </select>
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

            <div class="surface-card">
              <h3>رفع وتحديث جماعي بملف Excel / CSV</h3>
              <p class="form-intro">صدّر المنتجات الحالية كملف CSV يفتح في Excel، عدّل الأسعار أو أضف أصناف جديدة، ثم ارفعه هنا للتحديث الفوري.</p>
              <div class="admin-form-buttons" style="margin-bottom:0.75rem">
                <button type="button" class="btn btn-outline btn-sm" id="prod-export-csv-btn">⬇️ تحميل ملف CSV / Excel</button>
              </div>
              <div class="form-field">
                <label for="prod-import-csv-file">استيراد ملف CSV (الأعمدة: الاسم، القسم، الوحدة، السعر، الحالة، الوصف)</label>
                <input type="file" id="prod-import-csv-file" accept=".csv,text/csv">
              </div>
            </div>
          </div>

          <div>
            <div class="surface-card" style="margin-bottom:1rem">
              <div class="admin-panel-head" style="margin-bottom:0.75rem">
                <h2 style="margin:0">قائمة المنتجات والبحث الذكي</h2>
                <span class="admin-branch-badge" id="admin-products-count-badge">0 منتج</span>
              </div>
              <div class="form-field" style="margin-bottom:0.65rem">
                <label for="admin-products-search" class="sr-only">بحث ذكي في المنتجات</label>
                <input
                  type="search"
                  id="admin-products-search"
                  placeholder="🔍 بحث ذكي بالكلمة الأقرب (مثلاً: كجو، فزدق، عدس، محمس...)"
                  autocomplete="off"
                >
              </div>
              <div class="admin-row-2" style="margin-bottom:0.75rem">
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

      <!-- Tab 2: Offers -->
      <div class="admin-panel" id="panel-offers" role="tabpanel" hidden>
        <div class="admin-split-grid">
          <div class="surface-card">
            <h2 id="offer-form-title">إضافة عرض جديد</h2>
            <form id="admin-offer-form" class="complaints-form">
              <input type="hidden" name="id" id="offer-id">
              <div class="form-field">
                <label for="offer-title">عنوان العرض</label>
                <input type="text" id="offer-title" name="title" required placeholder="مثال: عرض مكسرات الموسم">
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
                <span>العرض ساري حتى نفاذ الكمية (يمكن إنهاؤه قبل انتهاء المدة في أي وقت)</span>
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
                  <label for="offer-linkedProductId">ربط العرض بمنتج (تزامن تلقائي — اختياري)</label>
                  <select id="offer-linkedProductId" name="linkedProductId">
                    <option value="">عرض عام (غير مربوط بمنتج واحد)</option>
                  </select>
                </div>
                <div class="form-field">
                  <label for="offer-offerPrice">سعر العرض للمنتج بالجنيه (اختياري)</label>
                  <input type="number" id="offer-offerPrice" name="offerPrice" step="0.5" min="0" placeholder="مثال: 610">
                </div>
              </div>
              <div class="form-field">
                <label for="offer-image-file">رفع صورة للعرض من التليفون أو الجهاز (اختياري)</label>
                <input type="file" id="offer-image-file" accept="image/*">
                <span class="field-hint">تقدر تصوّر بالكاميرا أو تختار صورة من المعرض — بتتضغط تلقائيًا وتظهر فورًا في العرض.</span>
                <div id="offer-image-preview-wrap" class="offer-upload-preview" hidden>
                  <img id="offer-image-preview" src="" alt="معاينة صورة العرض">
                  <button type="button" class="btn btn-danger btn-sm" id="offer-image-clear">إزالة الصورة المرفوعة</button>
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
            <h2 style="margin-bottom:1rem">العروض الحالية</h2>
            <div id="offers-admin-list" class="admin-items-stack"></div>
          </div>
        </div>
      </div>

      <!-- Tab 3: Categories -->
      <div class="admin-panel" id="panel-categories" role="tabpanel" hidden>
        <div class="admin-split-grid">
          <div class="surface-card">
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
            <h2 style="margin-bottom:1rem">الأقسام المنشورة</h2>
            <div id="categories-admin-list" class="admin-items-stack"></div>
          </div>
        </div>
      </div>

      <!-- Tab 4: FAQ -->
      <div class="admin-panel" id="panel-faq" role="tabpanel" hidden>
        <div class="admin-split-grid">
          <div class="surface-card">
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
            <h2 style="margin-bottom:1rem">الأسئلة المنشورة</h2>
            <div id="faq-admin-list" class="admin-items-stack"></div>
          </div>
        </div>
      </div>

      <!-- Tab 5: Branches, Opening Hours & Links -->
      <div class="admin-panel" id="panel-settings" role="tabpanel" hidden>
        <div class="admin-split-grid">
          <div class="surface-card">
            <h2>الروابط ومواعيد العمل</h2>
            <p class="form-intro">أي تعديل هنا يتحفظ فورًا ويتحدث تلقائيًا في الموقع بالكامل.</p>
            <form id="admin-settings-form" class="complaints-form">
              <div class="admin-row-2">
                <div class="form-field">
                  <label for="set-phoneDisplay">رقم التليفون للعرض</label>
                  <input type="text" id="set-phoneDisplay" dir="ltr" required>
                </div>
                <div class="form-field">
                  <label for="set-whatsappNumber">رقم الواتساب الدولي (بدون +)</label>
                  <input type="text" id="set-whatsappNumber" dir="ltr" required placeholder="201060080105">
                </div>
              </div>
              <div class="form-field">
                <label for="set-addressFull">العنوان الرئيسي الكامل</label>
                <input type="text" id="set-addressFull" required>
              </div>
              <div class="form-field">
                <label for="set-streetAddress">اسم الشارع الرئيسي</label>
                <input type="text" id="set-streetAddress" required>
              </div>
              <div class="form-field">
                <label for="set-mapsUrl">رابط خرائط جوجل (للفرع الرئيسي)</label>
                <input type="url" id="set-mapsUrl" dir="ltr" required>
              </div>

              <div class="admin-subsection">
                <div class="admin-panel-head" style="margin-bottom:0.65rem">
                  <h3 style="margin:0">روابط السوشيال ميديا والتواصل</h3>
                  <button type="button" class="btn btn-outline btn-sm" id="add-social-row-btn">+ إضافة رابط</button>
                </div>
                <div id="social-editor-list" class="admin-items-stack"></div>
              </div>

              <div class="admin-subsection">
                <div class="admin-panel-head" style="margin-bottom:0.65rem">
                  <h3 style="margin:0">مواعيد العمل</h3>
                  <button type="button" class="btn btn-outline btn-sm" id="add-hours-row-btn">+ إضافة موعد</button>
                </div>
                <div id="hours-editor-list" class="admin-items-stack"></div>
              </div>

              <div class="admin-form-buttons">
                <button type="submit" class="btn btn-primary">حفظ البيانات والمواعيد وتحديث الموقع</button>
              </div>
            </form>
          </div>

          <div class="surface-card">
            <h2>إدارة الفروع</h2>
            <p class="form-intro">لو أضفت أكتر من فرع، هتظهر الفروع تلقائيًا في صفحة اتصل بنا، وهتظهر خانة "الفرع" تلقائيًا للعميل في نموذج الشكاوى.</p>
            <div id="branches-admin-list" class="admin-items-stack" style="margin-bottom:1.25rem"></div>

            <form id="admin-branch-add-form" class="complaints-form" style="padding-top:1rem;border-top:1px solid var(--border-soft)">
              <h3 style="margin:0">إضافة فرع جديد</h3>
              <div class="form-field">
                <label for="branch-name">اسم الفرع</label>
                <input type="text" id="branch-name" required placeholder="مثال: فرع الزقازيق">
              </div>
              <div class="form-field">
                <label for="branch-address">عنوان الفرع</label>
                <input type="text" id="branch-address" required placeholder="الشرقية - ...">
              </div>
              <div class="admin-row-2">
                <div class="form-field">
                  <label for="branch-phone">تليفون الفرع (اختياري)</label>
                  <input type="text" id="branch-phone" dir="ltr" placeholder="010...">
                </div>
                <div class="form-field">
                  <label for="branch-mapsUrl">رابط الخريطة (اختياري)</label>
                  <input type="url" id="branch-mapsUrl" dir="ltr" placeholder="https://maps.google.com/...">
                </div>
              </div>
              <button type="submit" class="btn btn-gold">إضافة الفرع وتحديث الموقع</button>
            </form>
          </div>
        </div>

        <div class="surface-card" style="margin-top:1.5rem">
          <h2>🔒 وضع الصيانة وقفل الصفحات (قفل الموقع بالكامل أو صفحة صفحة)</h2>
          <p class="form-intro">
            تقدر تقفل الموقع كله مؤقتًا، أو تقفل صفحات معينة بس أثناء تعديل الأسعار (ولوحة التحكم وبوابة المطور يفضلوا شغالين دايمًا).
          </p>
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
              <span class="field-hint">يظهر تلقائيًا مع الرسالة عنوان المحل + الخريطة + زر فتح خرائط جوجل + الاتصال والواتساب.</span>
            </div>

            <div class="admin-form-buttons">
              <button type="submit" class="btn btn-primary">حفظ حالة الصيانة وتحديث الموقع</button>
              <button type="button" class="btn btn-whatsapp" id="maint-open-all-btn">فتح كل الصفحات والموقع</button>
            </div>
          </form>
        </div>

        <div class="surface-card" style="margin-top:1.5rem">
          <h2>🔔 تنبيهات وإشعارات الشكاوى الجديدة (موبايل + إيميل)</h2>
          <p class="form-intro">
            علشان تعرف فورًا أول ما عميل يبعت شكوى جديدة حتى لو المتصفح مقفول، فعّل أي وسيلة من دول (كلهم مجانيين 100%):
          </p>
          <form id="admin-notifications-form" class="complaints-form">
            <div class="form-field">
              <label for="notif-ntfyTopic">1️⃣ إشعار فوري على الموبايل (تطبيق ntfy المجاني — الأسرع والأسهل)</label>
              <input type="text" id="notif-ntfyTopic" dir="ltr" placeholder="مثال: algalaa-alerts-1960">
              <span class="field-hint">
                نزّل تطبيق <strong>ntfy</strong> المجاني على Android أو iPhone، اضغط (+) واكتب نفس اسم القناة السرية اللي هتكتبها هنا — وهيرن إشعار فوري على موبايلك في ثانية أول ما توصل أي شكوى!
              </span>
            </div>

            <div class="form-field">
              <label for="notif-web3formsKey">2️⃣ تنبيه على الإيميل Gmail (مجاني عبر Web3Forms Access Key)</label>
              <input type="text" id="notif-web3formsKey" dir="ltr" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx">
              <span class="field-hint">
                ادخل على <a href="https://web3forms.com/#start" target="_blank" rel="noopener noreferrer">web3forms.com</a> واكتب إيميلك، هيوصلك <strong>Access Key</strong> مجاني في ثانية — الصقه هنا وهتوصلك كل شكوى جديدة على الإيميل فورًا.
              </span>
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

        ${
          !isDev
            ? `<div class="surface-card" style="margin-top:1.5rem;max-width:560px">
          <h2>تغيير كلمة مرور حساب الإدارة</h2>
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
        </div>`
            : ''
        }
      </div>

      ${
        isDev
          ? `<!-- Tab 6: Developer-Only Panel (Hook & Code) -->
      <div class="admin-panel" id="panel-developer" role="tabpanel" hidden>
        <div class="admin-split-grid">
          <div class="surface-card">
            <h2>بيانات ورابط شركة التطوير (Hook & Code)</h2>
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
            <div class="surface-card">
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

            <div class="surface-card">
              <h2>أدوات الصيانة والنسخ الاحتياطي</h2>
              <div class="admin-form-buttons">
                <button type="button" class="btn btn-outline" id="dev-rebuild-btn">إعادة بناء صفحات الـ SEO يدويًا</button>
                <a class="btn btn-primary" href="/api/developer/export-complaints">تحميل نسخة احتياطية للشكاوى (JSON)</a>
              </div>
            </div>
          </div>
        </div>
      </div>`
          : ''
      }
    </section>
  </main>

  <footer class="footer-bottom" style="margin-top:auto">
    <div class="container footer-bottom-inner">
      <p>${isDev ? `بوابة المطور — ${escapeHtml(SITE.developer.name)}` : `لوحة تحكم ${escapeHtml(SITE.name)}`}</p>
      <p class="footer-developer">
        <span>تطوير</span>
        <a
          class="dev-brand"
          href="${SITE.developer.facebookHref}"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="صفحة ${escapeHtml(SITE.developer.name)} (${escapeHtml(SITE.developer.arabicName)}) على فيسبوك"
        >
          <svg class="dev-logo-mark" viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
            <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" stroke="currentColor" stroke-width="1.8"/>
            <path d="M7.5 6.5v11M16.5 6.5v7.5a3 3 0 0 1-3 3h-1.5M7.5 12h9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <strong>${escapeHtml(SITE.developer.name)}</strong>
          <span class="dev-brand-ar">(${escapeHtml(SITE.developer.arabicName)})</span>
        </a>
      </p>
    </div>
  </footer>

  <script src="/assets/js/arabic-search.js?v=${SITE.assetVersion}" defer></script>
  <script src="/assets/js/admin.js?v=${SITE.assetVersion}" defer></script>
</body>
</html>
`;
}
