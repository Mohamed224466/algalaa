import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { build } from './build.mjs';
import { computeOfferStatus } from '../src/templates/components.mjs';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const STORAGE_DIR = path.join(ROOT, 'storage');
const UPLOADS_DIR = path.join(STORAGE_DIR, 'uploads');
const PUBLIC_UPLOADS_DIR = path.join(STORAGE_DIR, 'public-uploads');
const COMPLAINTS_FILE = path.join(STORAGE_DIR, 'complaints.json');
const AUTH_FILE = path.join(STORAGE_DIR, 'auth.json');
const NOTIFICATIONS_FILE = path.join(STORAGE_DIR, 'notifications.json');

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '0.0.0.0';
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'algalaa1960';
const DEFAULT_DEV_PASSWORD = process.env.DEV_PASSWORD || 'hookmedia2026';
const ADMIN_COOKIE = 'algalaa_admin_session';
const DEV_COOKIE = 'algalaa_dev_session';
const adminSessions = new Set();
const devSessions = new Set();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const map = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    map[key] = val;
  }
  return map;
}

function isAdminAuthenticated(req) {
  const cookies = parseCookies(req);
  const token = cookies[ADMIN_COOKIE];
  return Boolean(token && adminSessions.has(token));
}

function isDeveloperAuthenticated(req) {
  const cookies = parseCookies(req);
  const token = cookies[DEV_COOKIE];
  return Boolean(token && devSessions.has(token));
}

function isAdminOrDeveloper(req) {
  return isAdminAuthenticated(req) || isDeveloperAuthenticated(req);
}

function buildCookieHeader(req, name, value, maxAge) {
  const isHttps =
    req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  return `${name}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${isHttps ? '; Secure' : ''}`;
}

function hashPassword(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return { salt, hash };
}

async function readAuthStore() {
  try {
    return JSON.parse(await fs.readFile(AUTH_FILE, 'utf8'));
  } catch {
    return {};
  }
}

async function writeAuthStore(next) {
  await fs.mkdir(STORAGE_DIR, { recursive: true });
  await fs.writeFile(AUTH_FILE, JSON.stringify(next, null, 2), 'utf8');
}

async function verifyAdminPassword(candidate) {
  const auth = await readAuthStore();
  if (auth.adminSalt && auth.adminHash) {
    const { hash } = hashPassword(candidate, auth.adminSalt);
    return safeCompare(hash, auth.adminHash);
  }
  return safeCompare(candidate, DEFAULT_ADMIN_PASSWORD);
}

async function verifyDeveloperPassword(candidate) {
  const auth = await readAuthStore();
  if (auth.devSalt && auth.devHash) {
    const { hash } = hashPassword(candidate, auth.devSalt);
    return safeCompare(hash, auth.devHash);
  }
  return safeCompare(candidate, DEFAULT_DEV_PASSWORD);
}

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function readBodyJson(req, maxBytes = 100_000) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('حجم البيانات كبير جدًا'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('صيغة JSON غير صالحة'));
      }
    });
    req.on('error', reject);
  });
}

async function ensureComplaintsStore() {
  await fs.mkdir(STORAGE_DIR, { recursive: true });
  try {
    await fs.access(COMPLAINTS_FILE);
  } catch {
    await fs.writeFile(
      COMPLAINTS_FILE,
      JSON.stringify({ nextId: 1001, complaints: [] }, null, 2),
      'utf8'
    );
  }
}

async function readComplaintsStore() {
  await ensureComplaintsStore();
  return JSON.parse(await fs.readFile(COMPLAINTS_FILE, 'utf8'));
}

async function writeComplaintsStore(store) {
  await fs.mkdir(STORAGE_DIR, { recursive: true });
  await fs.writeFile(COMPLAINTS_FILE, JSON.stringify(store, null, 2), 'utf8');
}

async function readDataFile(name) {
  return JSON.parse(await fs.readFile(path.join(DATA_DIR, name), 'utf8'));
}

async function writeDataFileAndRebuild(name, payload) {
  await fs.writeFile(path.join(DATA_DIR, name), JSON.stringify(payload, null, 2) + '\n', 'utf8');
  await build();
}

function makeSlugId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

async function saveLocalPublicImage(dataUrl) {
  const entry = String(dataUrl || '').trim();
  const match = entry.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > 1_500_000) throw new Error('حجم الصورة كبير جدًا.');
  await fs.mkdir(PUBLIC_UPLOADS_DIR, { recursive: true });
  const imgId = `${makeSlugId('offer-img')}.${ext}`;
  await fs.writeFile(path.join(PUBLIC_UPLOADS_DIR, imgId), buf);
  return `/api/offer-images/${imgId}`;
}

async function handleApi(req, res, pathname) {
  const method = req.method || 'GET';

  // ---- Public Complaints Submission (Direct to Admin Panel, supports optional branch & up to 10 photos) ----
  if (pathname === '/api/complaints' && method === 'POST') {
    const body = await readBodyJson(req, 8_000_000);
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const message = String(body.message || '').trim();
    const branch = String(body.branch || '').trim().slice(0, 120);
    const rawImages = Array.isArray(body.images) ? body.images : [];

    if (name.length < 2 || name.length > 100) {
      return sendJson(res, 400, { error: 'من فضلك اكتب اسمك بشكل صحيح.' });
    }
    if (phone.replace(/[^\d+]/g, '').length < 10) {
      return sendJson(res, 400, { error: 'من فضلك اكتب رقم موبايل صحيح.' });
    }
    if (message.length < 8 || message.length > 1500) {
      return sendJson(res, 400, { error: 'من فضلك اكتب تفاصيل الشكوى (8 أحرف على الأقل).' });
    }
    if (rawImages.length > 10) {
      return sendJson(res, 400, { error: 'الحد الأقصى للصور المرفقة هو 10 صور فقط.' });
    }

    const store = await readComplaintsStore();
    const id = store.nextId || 1001;
    store.nextId = id + 1;

    const savedImages = [];
    if (rawImages.length > 0) {
      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      for (let i = 0; i < rawImages.length; i++) {
        const entry = String(rawImages[i] || '');
        const match = entry.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
        if (!match) continue;
        const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
        const buf = Buffer.from(match[2], 'base64');
        if (buf.length > 1_500_000) continue; // safety guard per photo
        const fileName = `complaint-${id}-${i + 1}.${ext}`;
        await fs.writeFile(path.join(UPLOADS_DIR, fileName), buf);
        savedImages.push(`/api/admin/uploads/${fileName}`);
      }
    }

    const record = {
      id: String(id),
      name,
      phone,
      branch: branch || '',
      message,
      images: savedImages,
      status: 'new',
      adminNote: '',
      createdAt: new Date().toISOString(),
    };
    store.complaints.unshift(record);
    await writeComplaintsStore(store);

    return sendJson(res, 201, {
      ok: true,
      id: record.id,
      imagesCount: savedImages.length,
      createdAt: record.createdAt,
    });
  }

  // ---- Public Offer/Product Images ----
  const pubImgMatch = pathname.match(/^\/api\/offer-images\/([a-zA-Z0-9._-]+)$/);
  if (pubImgMatch && method === 'GET') {
    const safeFile = path.basename(pubImgMatch[1]);
    try {
      const data = await fs.readFile(path.join(PUBLIC_UPLOADS_DIR, safeFile));
      const ext = path.extname(safeFile).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      res.end(data);
    } catch {
      sendJson(res, 404, { error: 'الصورة غير موجودة.' });
    }
    return;
  }

  // ---- Public JSON endpoints (mirroring /data/*.json) ----
  if (pathname === '/api/offers' && method === 'GET') {
    return sendJson(res, 200, await readDataFile('offers.json'));
  }
  if (pathname === '/api/products' && method === 'GET') {
    return sendJson(res, 200, await readDataFile('products.json').catch(() => ({ items: [] })));
  }
  if (pathname === '/api/categories' && method === 'GET') {
    return sendJson(res, 200, await readDataFile('categories.json'));
  }
  if (pathname === '/api/faq' && method === 'GET') {
    return sendJson(res, 200, await readDataFile('faq.json'));
  }
  if (pathname === '/api/settings' && method === 'GET') {
    return sendJson(res, 200, await readDataFile('settings.json').catch(() => ({})));
  }

  // ---- Store Admin Auth (/admin — independent cookie & password) ----
  if (pathname === '/api/admin/login' && method === 'POST') {
    const body = await readBodyJson(req);
    const pwd = String(body.password || '');
    if (!(await verifyAdminPassword(pwd))) {
      return sendJson(res, 401, { error: 'كلمة المرور غير صحيحة.' });
    }
    const token = crypto.randomBytes(32).toString('hex');
    adminSessions.add(token);
    return sendJson(
      res,
      200,
      { ok: true },
      {
        'Set-Cookie': buildCookieHeader(req, ADMIN_COOKIE, token, 86400),
      }
    );
  }

  if (pathname === '/api/admin/logout' && method === 'POST') {
    const cookies = parseCookies(req);
    if (cookies[ADMIN_COOKIE]) adminSessions.delete(cookies[ADMIN_COOKIE]);
    return sendJson(
      res,
      200,
      { ok: true },
      {
        'Set-Cookie': buildCookieHeader(req, ADMIN_COOKIE, '', 0),
      }
    );
  }

  if (pathname === '/api/admin/me' && method === 'GET') {
    if (!isAdminAuthenticated(req)) {
      return sendJson(res, 401, { error: 'غير مصرح بالدخول.' });
    }
    return sendJson(res, 200, { authenticated: true });
  }

  // ---- Developer Auth & Protected API (/dev-hookmedia — completely independent cookie & password) ----
  if (pathname === '/api/developer/login' && method === 'POST') {
    const body = await readBodyJson(req);
    const pwd = String(body.password || '');
    if (!(await verifyDeveloperPassword(pwd))) {
      return sendJson(res, 401, { error: 'كلمة مرور المطور غير صحيحة.' });
    }
    const token = crypto.randomBytes(32).toString('hex');
    devSessions.add(token);
    return sendJson(
      res,
      200,
      { ok: true },
      {
        'Set-Cookie': buildCookieHeader(req, DEV_COOKIE, token, 86400),
      }
    );
  }

  if (pathname === '/api/developer/logout' && method === 'POST') {
    const cookies = parseCookies(req);
    if (cookies[DEV_COOKIE]) devSessions.delete(cookies[DEV_COOKIE]);
    return sendJson(
      res,
      200,
      { ok: true },
      {
        'Set-Cookie': buildCookieHeader(req, DEV_COOKIE, '', 0),
      }
    );
  }

  if (pathname === '/api/developer/me' && method === 'GET') {
    if (!isDeveloperAuthenticated(req)) {
      return sendJson(res, 401, { error: 'غير مصرح بالدخول.' });
    }
    return sendJson(res, 200, { authenticated: true });
  }

  if (pathname.startsWith('/api/developer/')) {
    if (!isDeveloperAuthenticated(req)) {
      return sendJson(res, 401, { error: 'يرجى تسجيل الدخول بحساب المطور أولًا.' });
    }

    if (pathname === '/api/developer/settings' && method === 'GET') {
      const dev = await readDataFile('developer.json').catch(() => ({}));
      return sendJson(res, 200, { developer: dev });
    }

    if (pathname === '/api/developer/settings' && method === 'PUT') {
      const body = await readBodyJson(req);
      const current = await readDataFile('developer.json').catch(() => ({}));
      const next = {
        name: String(body.name || current.name || 'Hook & Code').trim(),
        arabicName: String(body.arabicName || current.arabicName || 'هوك آند كود').trim(),
        facebookHref: String(body.facebookHref || current.facebookHref || '').trim(),
      };
      if (!next.name || !next.facebookHref) {
        return sendJson(res, 400, { error: 'اسم شركة التطوير والرابط مطلوبان.' });
      }
      await writeDataFileAndRebuild('developer.json', next);
      return sendJson(res, 200, { ok: true, developer: next });
    }

    if (pathname === '/api/developer/password' && method === 'PUT') {
      const body = await readBodyJson(req);
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '').trim();
      if (!(await verifyDeveloperPassword(currentPassword))) {
        return sendJson(res, 400, { error: 'كلمة المرور الحالية غير صحيحة.' });
      }
      if (newPassword.length < 6) {
        return sendJson(res, 400, { error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.' });
      }
      const auth = await readAuthStore();
      const { salt, hash } = hashPassword(newPassword);
      await writeAuthStore({
        ...auth,
        devSalt: salt,
        devHash: hash,
        devUpdatedAt: new Date().toISOString(),
      });
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/developer/rebuild' && method === 'POST') {
      await build();
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/developer/export-complaints' && method === 'GET') {
      const store = await readComplaintsStore();
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="algalaa-complaints-backup.json"',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(store, null, 2));
      return;
    }

    return sendJson(res, 404, { error: 'المسار غير موجود.' });
  }

  // ---- Protected Admin API (accessible to Store Admin AND Developer; except Admin Password change is Admin-only!) ----
  if (pathname.startsWith('/api/admin/')) {
    if (pathname === '/api/admin/password' && method === 'PUT') {
      if (!isAdminAuthenticated(req)) {
        return sendJson(res, 403, { error: 'تغيير كلمة مرور الإدارة متاح لحساب إدارة المحل فقط.' });
      }
    } else if (!isAdminOrDeveloper(req)) {
      return sendJson(res, 401, { error: 'انتهت الجلسة. من فضلك سجل الدخول مرة أخرى.' });
    }

    // Serve private complaint images ONLY to authenticated admin
    const uploadMatch = pathname.match(/^\/api\/admin\/uploads\/([a-zA-Z0-9._-]+)$/);
    if (uploadMatch && method === 'GET') {
      const safeFile = path.basename(uploadMatch[1]);
      const fullPath = path.join(UPLOADS_DIR, safeFile);
      try {
        const data = await fs.readFile(fullPath);
        const ext = path.extname(safeFile).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': 'private, max-age=3600',
        });
        res.end(data);
      } catch {
        sendJson(res, 404, { error: 'الصورة غير موجودة.' });
      }
      return;
    }

    // Admin Own Password Change
    if (pathname === '/api/admin/password' && method === 'PUT') {
      const body = await readBodyJson(req);
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '').trim();
      if (!(await verifyAdminPassword(currentPassword))) {
        return sendJson(res, 400, { error: 'كلمة المرور الحالية غير صحيحة.' });
      }
      if (newPassword.length < 6) {
        return sendJson(res, 400, { error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.' });
      }
      const auth = await readAuthStore();
      const { salt, hash } = hashPassword(newPassword);
      await writeAuthStore({
        ...auth,
        adminSalt: salt,
        adminHash: hash,
        adminUpdatedAt: new Date().toISOString(),
      });
      return sendJson(res, 200, { ok: true });
    }

    // Overview
    if (pathname === '/api/admin/overview' && method === 'GET') {
      const [store, offersData, productsData, categoriesData, faqData, settingsData, notifData] =
        await Promise.all([
          readComplaintsStore(),
          readDataFile('offers.json'),
          readDataFile('products.json').catch(() => ({ items: [] })),
          readDataFile('categories.json'),
          readDataFile('faq.json'),
          readDataFile('settings.json').catch(() => ({})),
          fs.readFile(NOTIFICATIONS_FILE, 'utf8').then(JSON.parse).catch(() => ({})),
        ]);
      return sendJson(res, 200, {
        complaints: store.complaints || [],
        offers: offersData.offers || [],
        products: productsData.items || [],
        categories: categoriesData.items || [],
        faq: faqData.items || [],
        settings: settingsData || {},
        notifications: notifData || {},
      });
    }

    // Notifications config (local storage)
    if (pathname === '/api/admin/notifications' && method === 'PUT') {
      const body = await readBodyJson(req);
      const next = {
        ntfyTopic: String(body.ntfyTopic || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
        web3formsKey: String(body.web3formsKey || '').trim().slice(0, 120),
        telegramBotToken: String(body.telegramBotToken || '').trim().slice(0, 120),
        telegramChatId: String(body.telegramChatId || '').trim().slice(0, 64),
      };
      await fs.mkdir(STORAGE_DIR, { recursive: true });
      await fs.writeFile(NOTIFICATIONS_FILE, JSON.stringify(next, null, 2), 'utf8');
      return sendJson(res, 200, { ok: true, notifications: next });
    }

    if (pathname === '/api/admin/notifications/test' && method === 'POST') {
      return sendJson(res, 200, { ok: true, results: [{ channel: 'local-test', ok: true }] });
    }

    // Maintenance & Per-Page Locks
    if (pathname === '/api/admin/maintenance' && method === 'PUT') {
      const body = await readBodyJson(req);
      const current = await readDataFile('settings.json').catch(() => ({}));
      const allowedPages = ['products', 'offers', 'categories', 'faq', 'complaints', 'contact'];
      const closedPages = Array.isArray(body.closedPages)
        ? Array.from(new Set(body.closedPages.filter((p) => allowedPages.includes(p))))
        : [];
      const preset = ['prices', 'maintenance', 'offers_prep', 'inventory', 'custom'].includes(body.preset)
        ? body.preset
        : 'prices';
      const title = String(body.title || current?.maintenance?.title || '').trim().slice(0, 140);
      const message = String(
        body.message ||
          current?.maintenance?.message ||
          'جاري تحديث الأسعار والمنتجات الآن — نعود خلال دقائق، وفرعنا مفتوح كالمعتاد في كفر صقر.'
      )
        .trim()
        .slice(0, 400);
      if (title.includes('عطارة') || message.includes('عطارة')) {
        return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة".' });
      }
      const next = {
        ...current,
        maintenance: {
          siteClosed: Boolean(body.siteClosed),
          preset,
          title,
          message,
          closedPages,
        },
      };
      await writeDataFileAndRebuild('settings.json', next);
      return sendJson(res, 200, { ok: true, maintenance: next.maintenance });
    }

    // Seasonal Occasions (New Year 2027, Ramadan, Eid, Custom)
    if (pathname === '/api/admin/occasion' && method === 'PUT') {
      const body = await readBodyJson(req);
      const current = await readDataFile('settings.json').catch(() => ({}));
      const theme = ['new_year', 'ramadan', 'eid', 'custom', 'none'].includes(body.theme)
        ? body.theme
        : 'none';
      const enabled = theme !== 'none' && Boolean(body.enabled);
      const occ = {
        enabled,
        theme,
        overlayFxEnabled: enabled && body.overlayFxEnabled !== false,
        bannerText: String(body.bannerText || '').trim().slice(0, 260),
        badgeText: String(body.badgeText || '').trim().slice(0, 120),
        popupEnabled: enabled && Boolean(body.popupEnabled),
        popupTitle: String(body.popupTitle || '').trim().slice(0, 140),
        popupBody: String(body.popupBody || '').trim().slice(0, 420),
        ctaLabel: String(body.ctaLabel || '').trim().slice(0, 60),
        ctaHref: ['/offers', '/products', '/categories', '/contact'].includes(body.ctaHref)
          ? body.ctaHref
          : '/offers',
      };
      if (JSON.stringify(occ).includes('عطارة')) {
        return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة".' });
      }
      const next = { ...current, occasion: occ };
      await writeDataFileAndRebuild('settings.json', next);
      return sendJson(res, 200, { ok: true, occasion: next.occasion });
    }

    // Settings, Opening Hours & Branches update (Developer link is NOT editable by admin)
    if (pathname === '/api/admin/settings' && method === 'PUT') {
      const body = await readBodyJson(req);
      const current = await readDataFile('settings.json').catch(() => ({}));

      const nextHours = Array.isArray(body.openingHoursDisplay)
        ? body.openingHoursDisplay
            .map((row) => ({
              days: String(row.days || '').trim(),
              hours: String(row.hours || '').trim(),
            }))
            .filter((row) => row.days && row.hours)
        : current.openingHoursDisplay || [];

      const nextBranches = Array.isArray(body.branches)
        ? body.branches
            .map((b, idx) => ({
              id: String(b.id || makeSlugId('branch-' + (idx + 1))).trim(),
              name: String(b.name || '').trim(),
              address: String(b.address || '').trim(),
              phone: String(b.phone || '').trim(),
              mapsUrl: String(b.mapsUrl || '').trim(),
            }))
            .filter((b) => b.name && b.address)
        : current.branches || [];

      const nextSocialLinks = Array.isArray(body.socialLinks)
        ? body.socialLinks
            .map((l, idx) => ({
              id: String(l.id || makeSlugId('social-' + (idx + 1))).trim(),
              platform: ['facebook', 'instagram', 'tiktok', 'youtube', 'link'].includes(l.platform)
                ? l.platform
                : 'link',
              label: String(l.label || '').trim(),
              url: String(l.url || '').trim(),
            }))
            .filter((l) => l.label && l.url)
        : current.socialLinks || [];

      const primaryFb = nextSocialLinks.find((l) => l.platform === 'facebook');

      const next = {
        ...current,
        phoneDisplay: String(body.phoneDisplay || current.phoneDisplay || '').trim(),
        phoneIntl: String(body.phoneIntl || current.phoneIntl || '').trim(),
        whatsappNumber: String(body.whatsappNumber || current.whatsappNumber || '').trim(),
        addressFull: String(body.addressFull || current.addressFull || '').trim(),
        streetAddress: String(body.streetAddress || current.streetAddress || '').trim(),
        facebookHref:
          (primaryFb && primaryFb.url) ||
          String(body.facebookHref || current.facebookHref || '').trim(),
        mapsUrl: String(body.mapsUrl || current.mapsUrl || '').trim(),
        socialLinks: nextSocialLinks.length > 0 ? nextSocialLinks : current.socialLinks,
        openingHoursDisplay: nextHours.length > 0 ? nextHours : current.openingHoursDisplay,
        branches: nextBranches.length > 0 ? nextBranches : current.branches,
      };
      delete next.developerFacebookHref;

      const textCheck = JSON.stringify(next);
      if (textCheck.includes('عطارة')) {
        return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة".' });
      }
      await writeDataFileAndRebuild('settings.json', next);
      return sendJson(res, 200, { ok: true, settings: next });
    }

    // Complaints management
    if (pathname === '/api/admin/complaints' && method === 'GET') {
      const store = await readComplaintsStore();
      return sendJson(res, 200, { complaints: store.complaints || [] });
    }

    const complaintMatch = pathname.match(/^\/api\/admin\/complaints\/([^/]+)$/);
    if (complaintMatch) {
      const targetId = decodeURIComponent(complaintMatch[1]);
      const store = await readComplaintsStore();
      const idx = store.complaints.findIndex((c) => String(c.id) === targetId);
      if (idx === -1) return sendJson(res, 404, { error: 'الشكوى غير موجودة.' });

      if (method === 'PATCH') {
        const body = await readBodyJson(req);
        if (['new', 'in_progress', 'resolved'].includes(body.status)) {
          store.complaints[idx].status = body.status;
        }
        if (typeof body.adminNote === 'string') {
          store.complaints[idx].adminNote = body.adminNote.trim().slice(0, 500);
        }
        store.complaints[idx].updatedAt = new Date().toISOString();
        await writeComplaintsStore(store);
        return sendJson(res, 200, { ok: true, complaint: store.complaints[idx] });
      }

      if (method === 'DELETE') {
        const removed = store.complaints[idx];
        if (removed && Array.isArray(removed.images)) {
          for (const imgUrl of removed.images) {
            const nameOnly = path.basename(String(imgUrl || ''));
            if (nameOnly) {
              await fs.rm(path.join(UPLOADS_DIR, nameOnly), { force: true }).catch(() => {});
            }
          }
        }
        store.complaints.splice(idx, 1);
        await writeComplaintsStore(store);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Offers CRUD (supports optional endsAt, untilStockLasts, manual soldOut, product link & photo upload)
    if (pathname === '/api/admin/offers' && method === 'POST') {
      const body = await readBodyJson(req, 3_000_000);
      const title = String(body.title || '').trim();
      const description = String(body.description || '').trim();
      const startsAt = String(body.startsAt || '').trim();
      const endsAt = body.endsAt ? String(body.endsAt).trim() : null;
      const untilStockLasts = Boolean(body.untilStockLasts);
      const soldOut = Boolean(body.soldOut) || body.status === 'ended';
      if (!title || !description || !startsAt) {
        return sendJson(res, 400, { error: 'العنوان والوصف وتاريخ البداية مطلوبة.' });
      }
      if (title.includes('عطارة') || description.includes('عطارة')) {
        return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة" حسب سياسة المحل.' });
      }
      let finalImage = body.image ? String(body.image).trim() : null;
      if (body.imageData) {
        const uploadedUrl = await saveLocalPublicImage(body.imageData);
        if (uploadedUrl) finalImage = uploadedUrl;
      }
      const linkedProductId = body.linkedProductId ? String(body.linkedProductId).trim() : null;
      const offerPriceNum =
        body.offerPrice !== undefined && body.offerPrice !== null && String(body.offerPrice).trim() !== ''
          ? Number(body.offerPrice)
          : null;
      const data = await readDataFile('offers.json');
      const offer = {
        id: makeSlugId('offer'),
        title,
        description,
        startsAt,
        endsAt,
        untilStockLasts,
        soldOut,
        endedReason: soldOut ? 'sold_out' : null,
        status: soldOut ? 'ended' : computeOfferStatus({ startsAt, endsAt }),
        price: body.price ? String(body.price).trim() : null,
        linkedProductId,
        offerPrice: Number.isFinite(offerPriceNum) && offerPriceNum >= 0 ? offerPriceNum : null,
        image: finalImage,
      };
      data.offers = [offer, ...(data.offers || [])];
      await writeDataFileAndRebuild('offers.json', data);
      return sendJson(res, 201, { ok: true, offer });
    }

    const offerMatch = pathname.match(/^\/api\/admin\/offers\/([^/]+)$/);
    if (offerMatch) {
      const targetId = decodeURIComponent(offerMatch[1]);
      const data = await readDataFile('offers.json');
      const idx = (data.offers || []).findIndex((o) => o.id === targetId);
      if (idx === -1) return sendJson(res, 404, { error: 'العرض غير موجود.' });

      if (method === 'PUT') {
        const body = await readBodyJson(req, 3_000_000);
        const title = String(body.title || '').trim();
        const description = String(body.description || '').trim();
        const startsAt = String(body.startsAt || '').trim();
        const endsAt = body.endsAt ? String(body.endsAt).trim() : null;
        const untilStockLasts = Boolean(body.untilStockLasts);
        const soldOut = Boolean(body.soldOut) || body.status === 'ended';
        if (!title || !description || !startsAt) {
          return sendJson(res, 400, { error: 'العنوان والوصف وتاريخ البداية مطلوبة.' });
        }
        if (title.includes('عطارة') || description.includes('عطارة')) {
          return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة" حسب سياسة المحل.' });
        }
        let finalImage = body.image ? String(body.image).trim() : null;
        if (body.imageData) {
          const uploadedUrl = await saveLocalPublicImage(body.imageData);
          if (uploadedUrl) finalImage = uploadedUrl;
        }
        const linkedProductId =
          body.linkedProductId !== undefined
            ? body.linkedProductId
              ? String(body.linkedProductId).trim()
              : null
            : data.offers[idx].linkedProductId || null;
        const offerPriceRaw =
          body.offerPrice !== undefined ? body.offerPrice : data.offers[idx].offerPrice;
        const offerPriceNum =
          offerPriceRaw !== undefined && offerPriceRaw !== null && String(offerPriceRaw).trim() !== ''
            ? Number(offerPriceRaw)
            : null;
        data.offers[idx] = {
          id: targetId,
          title,
          description,
          startsAt,
          endsAt,
          untilStockLasts,
          soldOut,
          endedReason: soldOut ? 'sold_out' : null,
          status: soldOut ? 'ended' : computeOfferStatus({ startsAt, endsAt }),
          price: body.price ? String(body.price).trim() : null,
          linkedProductId,
          offerPrice: Number.isFinite(offerPriceNum) && offerPriceNum >= 0 ? offerPriceNum : null,
          image: finalImage,
        };
        await writeDataFileAndRebuild('offers.json', data);
        return sendJson(res, 200, { ok: true, offer: data.offers[idx] });
      }

      if (method === 'DELETE') {
        const oldImg = data.offers[idx]?.image || '';
        if (oldImg.startsWith('/api/offer-images/')) {
          await fs.rm(path.join(PUBLIC_UPLOADS_DIR, path.basename(oldImg)), { force: true }).catch(() => {});
        }
        data.offers.splice(idx, 1);
        await writeDataFileAndRebuild('offers.json', data);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Products CRUD + Bulk Actions + CSV Import (with auto-sync to linked offers on out_of_stock)
    const VALID_PRODUCT_STATUSES = ['available', 'out_of_stock', 'paused', 'hidden'];

    async function syncOutOfStockOffersLocal(productIds) {
      if (!productIds || productIds.length === 0) return;
      const idSet = new Set(productIds);
      const offersData = await readDataFile('offers.json');
      let changed = false;
      offersData.offers = (offersData.offers || []).map((o) => {
        if (o.linkedProductId && idSet.has(o.linkedProductId) && o.status !== 'ended') {
          changed = true;
          return { ...o, soldOut: true, status: 'ended', endedReason: 'sold_out' };
        }
        return o;
      });
      if (changed) {
        await writeDataFileAndRebuild('offers.json', offersData);
      }
    }

    if (pathname === '/api/admin/products' && method === 'POST') {
      const body = await readBodyJson(req, 3_000_000);
      const name = String(body.name || '').trim();
      const categoryId = String(body.categoryId || 'grocery').trim();
      const unit = String(body.unit || 'كيلو').trim();
      const price = Number(body.price);
      const wpRaw = body.wholesalePrice;
      const wholesalePrice =
        wpRaw !== undefined && wpRaw !== null && String(wpRaw).trim() !== '' ? Number(wpRaw) : null;
      const status = VALID_PRODUCT_STATUSES.includes(body.status) ? body.status : 'available';
      const description = String(body.description || '').trim();
      const featured = Boolean(body.featured);

      if (!name || !Number.isFinite(price) || price < 0) {
        return sendJson(res, 400, { error: 'اسم المنتج والسعر الصحيح مطلوبان.' });
      }
      if (name.includes('عطارة') || description.includes('عطارة')) {
        return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة".' });
      }
      let finalImage = body.image ? String(body.image).trim() : null;
      if (body.imageData) {
        const uploadedUrl = await saveLocalPublicImage(body.imageData);
        if (uploadedUrl) finalImage = uploadedUrl;
      }
      const data = await readDataFile('products.json').catch(() => ({ items: [] }));
      const item = {
        id: makeSlugId('prod'),
        name,
        categoryId,
        unit,
        price,
        wholesalePrice: Number.isFinite(wholesalePrice) && wholesalePrice >= 0 ? wholesalePrice : null,
        status,
        description,
        image: finalImage,
        featured,
      };
      data.items = [item, ...(data.items || [])];
      await writeDataFileAndRebuild('products.json', data);
      return sendJson(res, 201, { ok: true, item });
    }

    if (pathname === '/api/admin/products/bulk' && method === 'POST') {
      const body = await readBodyJson(req, 500_000);
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
      if (ids.length === 0) return sendJson(res, 400, { error: 'اختر منتجًا واحدًا على الأقل.' });
      const idSet = new Set(ids);
      const data = await readDataFile('products.json').catch(() => ({ items: [] }));

      if (body.action === 'delete') {
        const toRemove = (data.items || []).filter((p) => idSet.has(p.id));
        for (const p of toRemove) {
          if (p.image && p.image.startsWith('/api/offer-images/')) {
            await fs.rm(path.join(PUBLIC_UPLOADS_DIR, path.basename(p.image)), { force: true }).catch(() => {});
          }
        }
        data.items = (data.items || []).filter((p) => !idSet.has(p.id));
        await writeDataFileAndRebuild('products.json', data);
        return sendJson(res, 200, { ok: true, affected: toRemove.length });
      }

      if (body.action === 'status' && VALID_PRODUCT_STATUSES.includes(body.status)) {
        let count = 0;
        data.items = (data.items || []).map((p) => {
          if (idSet.has(p.id)) {
            count++;
            return { ...p, status: body.status };
          }
          return p;
        });
        await writeDataFileAndRebuild('products.json', data);
        if (body.status === 'out_of_stock') {
          await syncOutOfStockOffersLocal(ids);
        }
        return sendJson(res, 200, { ok: true, affected: count });
      }

      return sendJson(res, 400, { error: 'إجراء جماعي غير صالح.' });
    }

    if (pathname === '/api/admin/products/import' && method === 'POST') {
      const body = await readBodyJson(req, 3_000_000);
      const rows = Array.isArray(body.items) ? body.items : [];
      if (rows.length === 0) return sendJson(res, 400, { error: 'لا توجد منتجات صالحة للاستيراد.' });
      if (JSON.stringify(rows).includes('عطارة')) {
        return sendJson(res, 400, { error: 'الملف يحتوي على كلمة "عطارة" الممنوعة.' });
      }
      const data = await readDataFile('products.json').catch(() => ({ items: [] }));
      const existing = data.items || [];
      let added = 0;
      let updated = 0;
      for (const r of rows) {
        const name = String(r.name || '').trim();
        const price = Number(r.price);
        if (!name || !Number.isFinite(price) || price < 0) continue;
        const unit = String(r.unit || 'كيلو').trim();
        const categoryId = String(r.categoryId || 'grocery').trim();
        const wp =
          r.wholesalePrice !== undefined && r.wholesalePrice !== null && String(r.wholesalePrice).trim() !== ''
            ? Number(r.wholesalePrice)
            : null;
        const status = VALID_PRODUCT_STATUSES.includes(r.status) ? r.status : 'available';
        const description = String(r.description || '').trim();
        const foundIdx = existing.findIndex((p) => p.name.trim() === name);
        if (foundIdx !== -1) {
          existing[foundIdx] = {
            ...existing[foundIdx],
            categoryId,
            unit,
            price,
            wholesalePrice: Number.isFinite(wp) && wp >= 0 ? wp : existing[foundIdx].wholesalePrice,
            status,
            description: description || existing[foundIdx].description,
          };
          updated++;
        } else {
          existing.unshift({
            id: makeSlugId('prod'),
            name,
            categoryId,
            unit,
            price,
            wholesalePrice: Number.isFinite(wp) && wp >= 0 ? wp : null,
            status,
            description,
            image: null,
            featured: false,
          });
          added++;
        }
      }
      data.items = existing;
      await writeDataFileAndRebuild('products.json', data);
      return sendJson(res, 200, { ok: true, added, updated });
    }

    const prodMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/);
    if (prodMatch) {
      const targetId = decodeURIComponent(prodMatch[1]);
      const data = await readDataFile('products.json').catch(() => ({ items: [] }));
      const idx = (data.items || []).findIndex((p) => p.id === targetId);
      if (idx === -1) return sendJson(res, 404, { error: 'المنتج غير موجود.' });

      if (method === 'PUT') {
        const body = await readBodyJson(req, 3_000_000);
        const cur = data.items[idx];
        const name = body.name !== undefined ? String(body.name || '').trim() : cur.name;
        const categoryId = body.categoryId !== undefined ? String(body.categoryId || '').trim() : cur.categoryId;
        const unit = body.unit !== undefined ? String(body.unit || 'كيلو').trim() : cur.unit;
        const price = body.price !== undefined ? Number(body.price) : cur.price;
        const wpRaw = body.wholesalePrice !== undefined ? body.wholesalePrice : cur.wholesalePrice;
        const wholesalePrice =
          wpRaw !== undefined && wpRaw !== null && String(wpRaw).trim() !== '' ? Number(wpRaw) : null;
        const status =
          body.status !== undefined && VALID_PRODUCT_STATUSES.includes(body.status)
            ? body.status
            : cur.status;
        const description =
          body.description !== undefined ? String(body.description || '').trim() : cur.description || '';
        const featured = body.featured !== undefined ? Boolean(body.featured) : Boolean(cur.featured);

        if (!name || !Number.isFinite(price) || price < 0) {
          return sendJson(res, 400, { error: 'اسم المنتج والسعر الصحيح مطلوبان.' });
        }
        if (name.includes('عطارة') || description.includes('عطارة')) {
          return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة".' });
        }
        let finalImage = body.image !== undefined ? (body.image ? String(body.image).trim() : null) : cur.image;
        if (body.imageData) {
          const uploadedUrl = await saveLocalPublicImage(body.imageData);
          if (uploadedUrl) finalImage = uploadedUrl;
        }
        data.items[idx] = {
          id: targetId,
          name,
          categoryId,
          unit,
          price,
          wholesalePrice: Number.isFinite(wholesalePrice) && wholesalePrice >= 0 ? wholesalePrice : null,
          status,
          description,
          image: finalImage,
          featured,
        };
        await writeDataFileAndRebuild('products.json', data);
        if (status === 'out_of_stock') {
          await syncOutOfStockOffersLocal([targetId]);
        }
        return sendJson(res, 200, { ok: true, item: data.items[idx] });
      }

      if (method === 'DELETE') {
        const oldImg = data.items[idx]?.image || '';
        if (oldImg.startsWith('/api/offer-images/')) {
          await fs.rm(path.join(PUBLIC_UPLOADS_DIR, path.basename(oldImg)), { force: true }).catch(() => {});
        }
        data.items.splice(idx, 1);
        await writeDataFileAndRebuild('products.json', data);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Categories CRUD
    if (pathname === '/api/admin/categories' && method === 'POST') {
      const body = await readBodyJson(req);
      const name = String(body.name || '').trim();
      const description = String(body.description || '').trim();
      const icon = String(body.icon || 'grocery').trim();
      if (!name || !description) {
        return sendJson(res, 400, { error: 'اسم القسم والوصف مطلوبان.' });
      }
      if (name.includes('عطارة') || description.includes('عطارة')) {
        return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة" — استخدم "توابل" للبهارات المعلبة.' });
      }
      const data = await readDataFile('categories.json');
      const item = { id: makeSlugId('cat'), name, description, icon };
      data.items = [...(data.items || []), item];
      await writeDataFileAndRebuild('categories.json', data);
      return sendJson(res, 201, { ok: true, item });
    }

    const catMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
    if (catMatch) {
      const targetId = decodeURIComponent(catMatch[1]);
      const data = await readDataFile('categories.json');
      const idx = (data.items || []).findIndex((c) => c.id === targetId);
      if (idx === -1) return sendJson(res, 404, { error: 'القسم غير موجود.' });

      if (method === 'PUT') {
        const body = await readBodyJson(req);
        const name = String(body.name || '').trim();
        const description = String(body.description || '').trim();
        const icon = String(body.icon || data.items[idx].icon || 'grocery').trim();
        if (!name || !description) {
          return sendJson(res, 400, { error: 'اسم القسم والوصف مطلوبان.' });
        }
        if (name.includes('عطارة') || description.includes('عطارة')) {
          return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة" — استخدم "توابل" للبهارات المعلبة.' });
        }
        data.items[idx] = { id: targetId, name, description, icon };
        await writeDataFileAndRebuild('categories.json', data);
        return sendJson(res, 200, { ok: true, item: data.items[idx] });
      }

      if (method === 'DELETE') {
        data.items.splice(idx, 1);
        await writeDataFileAndRebuild('categories.json', data);
        return sendJson(res, 200, { ok: true });
      }
    }

    // FAQ CRUD
    if (pathname === '/api/admin/faq' && method === 'POST') {
      const body = await readBodyJson(req);
      const question = String(body.question || '').trim();
      const answer = String(body.answer || '').trim();
      if (!question || !answer) {
        return sendJson(res, 400, { error: 'السؤال والإجابة مطلوبان.' });
      }
      if (question.includes('عطارة') || answer.includes('عطارة')) {
        return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة".' });
      }
      const data = await readDataFile('faq.json');
      const item = { id: makeSlugId('faq'), question, answer };
      data.items = [...(data.items || []), item];
      await writeDataFileAndRebuild('faq.json', data);
      return sendJson(res, 201, { ok: true, item });
    }

    const faqMatch = pathname.match(/^\/api\/admin\/faq\/([^/]+)$/);
    if (faqMatch) {
      const targetId = decodeURIComponent(faqMatch[1]);
      const data = await readDataFile('faq.json');
      const idx = (data.items || []).findIndex((f) => f.id === targetId);
      if (idx === -1) return sendJson(res, 404, { error: 'السؤال غير موجود.' });

      if (method === 'PUT') {
        const body = await readBodyJson(req);
        const question = String(body.question || '').trim();
        const answer = String(body.answer || '').trim();
        if (!question || !answer) {
          return sendJson(res, 400, { error: 'السؤال والإجابة مطلوبان.' });
        }
        if (question.includes('عطارة') || answer.includes('عطارة')) {
          return sendJson(res, 400, { error: 'ممنوع استخدام كلمة "عطارة".' });
        }
        data.items[idx] = { id: targetId, question, answer };
        await writeDataFileAndRebuild('faq.json', data);
        return sendJson(res, 200, { ok: true, item: data.items[idx] });
      }

      if (method === 'DELETE') {
        data.items.splice(idx, 1);
        await writeDataFileAndRebuild('faq.json', data);
        return sendJson(res, 200, { ok: true });
      }
    }
  }

  return sendJson(res, 404, { error: 'المسار غير موجود.' });
}

async function resolveFile(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split('?')[0]);
  const safePath = path.normalize(cleanPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(DIST, safePath);

  if (!fullPath.startsWith(DIST)) return null;

  try {
    const stat = await fs.stat(fullPath);
    if (stat.isDirectory()) {
      const indexFile = path.join(fullPath, 'index.html');
      await fs.access(indexFile);
      return indexFile;
    }
    return fullPath;
  } catch {
    try {
      const dirIndex = path.join(fullPath, 'index.html');
      await fs.access(dirIndex);
      return dirIndex;
    } catch {
      return null;
    }
  }
}

export function startServer(port = PORT) {
  const server = http.createServer(async (req, res) => {
    const reqUrl = req.url || '/';
    const pathname = decodeURIComponent(reqUrl.split('?')[0]);

    if (pathname === '/health') {
      return sendJson(res, 200, { ok: true, status: 'up' });
    }

    if (pathname.startsWith('/api/')) {
      try {
        await handleApi(req, res, pathname);
      } catch (err) {
        sendJson(res, 400, { error: err.message || 'خطأ في معالجة الطلب.' });
      }
      return;
    }

    const file = await resolveFile(reqUrl);
    if (!file) {
      try {
        const notFound = await fs.readFile(path.join(DIST, '404.html'));
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(notFound);
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
      }
      return;
    }

    const ext = path.extname(file).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    const data = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });

  server.listen(port, HOST, () => {
    console.log(`Algalaa server running at http://127.0.0.1:${port}`);
    console.log(`Admin Control Panel:      http://127.0.0.1:${port}/admin`);
    console.log(`Developer Portal:         http://127.0.0.1:${port}/dev-hookmedia`);
  });

  return server;
}

if (process.argv[1]?.endsWith('serve.mjs')) {
  startServer(PORT);
}
