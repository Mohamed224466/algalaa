/**
 * Cloudflare Pages Functions — كامل الـ API لموقع مؤسسة الجلاء + لوحة الإدارة + بوابة المطور
 * يعمل على Cloudflare Pages + D1 (مجاني للأبد بدون فيزا وبدون Sleep).
 */

const ADMIN_COOKIE = 'algalaa_admin_session';
const DEV_COOKIE = 'algalaa_dev_session';
const SESSION_TTL_SEC = 86400;

let schemaReady = false;

async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      branch TEXT DEFAULT '',
      message TEXT NOT NULL,
      status TEXT DEFAULT 'new',
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS complaint_images (
      id TEXT PRIMARY KEY,
      complaint_id INTEGER NOT NULL,
      mime_type TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS offer_images (
      id TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS kv_store (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
  ]);
  // Ensure complaint IDs start at 1001 cleanly
  const seq = await db.prepare(`SELECT seq FROM sqlite_sequence WHERE name = 'complaints'`).first().catch(() => null);
  if (!seq) {
    await db
      .prepare(`INSERT OR IGNORE INTO sqlite_sequence (name, seq) VALUES ('complaints', 1000)`)
      .run()
      .catch(() => {});
  }
  schemaReady = true;
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function parseCookies(request) {
  const header = request.headers.get('Cookie') || '';
  const map = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    map[k] = v;
  }
  return map;
}

function buildCookie(request, name, value, maxAge) {
  const url = new URL(request.url);
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualStr(a, b) {
  const sA = String(a || '');
  const sB = String(b || '');
  if (sA.length !== sB.length) return false;
  let diff = 0;
  for (let i = 0; i < sA.length; i++) {
    diff |= sA.charCodeAt(i) ^ sB.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSign(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

async function createSessionToken(secret, role) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const nonce = bytesToHex(crypto.getRandomValues(new Uint8Array(8)));
  const payload = `${role}.${exp}.${nonce}`;
  const sig = await hmacSign(secret, payload);
  return `${payload}.${sig}`;
}

async function verifySessionToken(secret, token, expectedRole) {
  if (!token) return false;
  const parts = String(token).split('.');
  if (parts.length !== 4) return false;
  const [role, expStr, nonce, sig] = parts;
  if (role !== expectedRole) return false;
  const exp = Number(expStr);
  if (!exp || exp < Math.floor(Date.now() / 1000)) return false;
  const expectedSig = await hmacSign(secret, `${role}.${expStr}.${nonce}`);
  return timingSafeEqualStr(sig, expectedSig);
}

async function hashPassword(password, saltHex) {
  const saltBytes = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(String(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return { salt: bytesToHex(saltBytes), hash: bytesToHex(new Uint8Array(bits)) };
}

async function getKv(db, key) {
  const row = await db.prepare(`SELECT value_json FROM kv_store WHERE key = ?`).bind(key).first();
  if (!row) return null;
  try {
    return JSON.parse(row.value_json);
  } catch {
    return null;
  }
}

async function setKv(db, key, value) {
  await db
    .prepare(
      `INSERT INTO kv_store (key, value_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    )
    .bind(key, JSON.stringify(value), new Date().toISOString())
    .run();
}

async function loadDataWithStaticFallback(context, key, staticFile) {
  const fromDb = await getKv(context.env.DB, key);
  if (fromDb !== null) return fromDb;
  try {
    const assetUrl = new URL(`/data/${staticFile}`, context.request.url);
    const res = await context.env.ASSETS.fetch(new Request(assetUrl));
    if (res.ok) return await res.json();
  } catch {}
  return {};
}

function getTodayCairoIso() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function computeOfferStatus(offer) {
  if (offer.status === 'ended' || offer.soldOut === true) return 'ended';
  const today = getTodayCairoIso();
  if (offer.startsAt && today < offer.startsAt) return 'upcoming';
  if (offer.endsAt && today > offer.endsAt) return 'ended';
  return 'active';
}

function makeSlugId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

async function saveOfferImageFromDataUrl(db, dataUrl) {
  const entry = String(dataUrl || '').trim();
  const match = entry.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64 = match[2];
  if (base64.length > 900_000) {
    throw new Error('حجم الصورة كبير جدًا. اختر صورة أصغر أو أعد المحاولة.');
  }
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const imgId = `${makeSlugId('offer-img')}.${ext}`;
  await db
    .prepare(`INSERT INTO offer_images (id, mime_type, data_base64, created_at) VALUES (?, ?, ?, ?)`)
    .bind(imgId, mimeType, base64, new Date().toISOString())
    .run();
  return `/api/offer-images/${imgId}`;
}

async function dispatchComplaintAlerts(notifConfig, complaint) {
  const results = [];
  if (!notifConfig || typeof notifConfig !== 'object') return results;

  const title = `شكوى جديدة #${complaint.id} — مؤسسة الجلاء`;
  const lines = [
    `رقم الشكوى: #${complaint.id}`,
    `العميل: ${complaint.name}`,
    `الموبايل: ${complaint.phone}`,
    complaint.branch ? `الفرع: ${complaint.branch}` : null,
    complaint.imagesCount ? `عدد الصور المرفقة: ${complaint.imagesCount}` : null,
    `التفاصيل: ${complaint.message}`,
    `لوحة التحكم: https://algalaa.com/admin`,
  ].filter(Boolean);
  const bodyText = lines.join('\n');

  const tasks = [];

  // 1. ntfy.sh Instant Phone Push (Free iOS/Android app, zero API key)
  const ntfyTopic = String(notifConfig.ntfyTopic || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '');
  if (ntfyTopic) {
    tasks.push(
      fetch(`https://ntfy.sh/${encodeURIComponent(ntfyTopic)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          Title: `New Complaint #${complaint.id} - Algalaa`,
          Priority: 'high',
          Tags: 'bell,warning',
          Click: 'https://algalaa.com/admin',
        },
        body: `${title}\n${bodyText}`,
      })
        .then((r) => results.push({ channel: 'ntfy', ok: r.ok, status: r.status }))
        .catch((err) => results.push({ channel: 'ntfy', ok: false, error: String(err.message || err) }))
    );
  }

  // 2. Telegram Bot Instant Push
  const tgToken = String(notifConfig.telegramBotToken || '').trim();
  const tgChat = String(notifConfig.telegramChatId || '').trim();
  if (tgToken && tgChat) {
    tasks.push(
      fetch(`https://api.telegram.org/bot${encodeURIComponent(tgToken)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tgChat,
          text: `🔔 ${title}\n\n${bodyText}`,
          disable_web_page_preview: true,
        }),
      })
        .then((r) => results.push({ channel: 'telegram', ok: r.ok, status: r.status }))
        .catch((err) =>
          results.push({ channel: 'telegram', ok: false, error: String(err.message || err) })
        )
    );
  }

  // 3. Free Email via Web3Forms (access_key from web3forms.com)
  const web3Key = String(notifConfig.web3formsKey || '').trim();
  if (web3Key) {
    tasks.push(
      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: web3Key,
          subject: title,
          from_name: 'نظام شكاوى مؤسسة الجلاء',
          name: complaint.name,
          phone: complaint.phone,
          branch: complaint.branch || 'الفرع الرئيسي',
          complaint_id: `#${complaint.id}`,
          message: bodyText,
        }),
      })
        .then((r) => results.push({ channel: 'email_web3forms', ok: r.ok, status: r.status }))
        .catch((err) =>
          results.push({ channel: 'email_web3forms', ok: false, error: String(err.message || err) })
        )
    );
  }

  // 4. Optional Email via Resend API
  const resendKey = String(notifConfig.resendApiKey || '').trim();
  const emailTo = String(notifConfig.emailTo || '').trim();
  if (resendKey && emailTo) {
    tasks.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'مؤسسة الجلاء <onboarding@resend.dev>',
          to: [emailTo],
          subject: title,
          text: `${title}\n\n${bodyText}`,
        }),
      })
        .then((r) => results.push({ channel: 'email_resend', ok: r.ok, status: r.status }))
        .catch((err) =>
          results.push({ channel: 'email_resend', ok: false, error: String(err.message || err) })
        )
    );
  }

  await Promise.allSettled(tasks);
  return results;
}

async function readComplaintsWithImages(db) {
  const rows = (await db.prepare(`SELECT * FROM complaints ORDER BY id DESC`).all()).results || [];
  const imgs =
    (await db.prepare(`SELECT id, complaint_id FROM complaint_images ORDER BY id ASC`).all())
      .results || [];
  const imgMap = new Map();
  for (const img of imgs) {
    const list = imgMap.get(img.complaint_id) || [];
    list.push(`/api/admin/uploads/${img.id}`);
    imgMap.set(img.complaint_id, list);
  }
  return rows.map((r) => ({
    id: String(r.id),
    name: r.name,
    phone: r.phone,
    branch: r.branch || '',
    message: r.message,
    images: imgMap.get(r.id) || [],
    status: r.status || 'new',
    adminNote: r.admin_note || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at || undefined,
  }));
}

export async function onRequest(context) {
  const { request, env } = context;
  const db = env.DB;

  if (!db) {
    return jsonResponse(
      {
        error:
          'قاعدة البيانات D1 غير مربوطة بعد. اربط D1 باسم DB من إعدادات Cloudflare Pages ثم أعد النشر.',
      },
      500
    );
  }

  await ensureSchema(db);

  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method || 'GET';

  const secret = env.SESSION_SECRET || 'algalaa-cf-session-secret-v1';
  const defaultAdminPass = env.ADMIN_PASSWORD || 'algalaa1960';
  const defaultDevPass = env.DEV_PASSWORD || 'hookmedia2026';

  const cookies = parseCookies(request);
  const isAdmin = await verifySessionToken(secret, cookies[ADMIN_COOKIE], 'admin');
  const isDev = await verifySessionToken(secret, cookies[DEV_COOKIE], 'developer');
  const isAdminOrDev = isAdmin || isDev;

  async function verifyAdminPass(candidate) {
    const auth = (await getKv(db, 'auth')) || {};
    if (auth.adminSalt && auth.adminHash) {
      const { hash } = await hashPassword(candidate, auth.adminSalt);
      return timingSafeEqualStr(hash, auth.adminHash);
    }
    return timingSafeEqualStr(candidate, defaultAdminPass);
  }

  async function verifyDevPass(candidate) {
    const auth = (await getKv(db, 'auth')) || {};
    if (auth.devSalt && auth.devHash) {
      const { hash } = await hashPassword(candidate, auth.devSalt);
      return timingSafeEqualStr(hash, auth.devHash);
    }
    return timingSafeEqualStr(candidate, defaultDevPass);
  }

  async function readJson() {
    try {
      return await request.json();
    } catch {
      return {};
    }
  }

  // ---- Public Complaints Submission (Direct to D1 + up to 10 compressed photos) ----
  if (pathname === '/api/complaints' && method === 'POST') {
    const body = await readJson();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const branch = String(body.branch || '').trim().slice(0, 120);
    const message = String(body.message || '').trim();
    const rawImages = Array.isArray(body.images) ? body.images : [];

    if (name.length < 2 || name.length > 100) {
      return jsonResponse({ error: 'من فضلك اكتب اسمك بشكل صحيح.' }, 400);
    }
    if (phone.replace(/[^\d+]/g, '').length < 10) {
      return jsonResponse({ error: 'من فضلك اكتب رقم موبايل صحيح.' }, 400);
    }
    if (message.length < 8 || message.length > 1500) {
      return jsonResponse({ error: 'من فضلك اكتب تفاصيل الشكوى (8 أحرف على الأقل).' }, 400);
    }
    if (rawImages.length > 10) {
      return jsonResponse({ error: 'الحد الأقصى للصور المرفقة هو 10 صور فقط.' }, 400);
    }

    const now = new Date().toISOString();
    const insert = await db
      .prepare(
        `INSERT INTO complaints (name, phone, branch, message, status, admin_note, created_at)
         VALUES (?, ?, ?, ?, 'new', '', ?)`
      )
      .bind(name, phone, branch, message, now)
      .run();

    const complaintId = insert.meta?.last_row_id;
    let savedCount = 0;

    for (let i = 0; i < rawImages.length; i++) {
      const entry = String(rawImages[i] || '');
      const match = entry.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) continue;
      const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
      const base64 = match[2];
      if (base64.length > 900_000) continue; // safety guard for D1 row size
      const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
      const imgId = `complaint-${complaintId}-${i + 1}.${ext}`;
      await db
        .prepare(
          `INSERT INTO complaint_images (id, complaint_id, mime_type, data_base64, created_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .bind(imgId, complaintId, mimeType, base64, now)
        .run();
      savedCount++;
    }

    // Fire configured push/email/telegram notifications in the background (never blocks submission)
    const notifConfig = await getKv(db, 'notifications');
    if (notifConfig) {
      const alertPromise = dispatchComplaintAlerts(notifConfig, {
        id: String(complaintId),
        name,
        phone,
        branch,
        message,
        imagesCount: savedCount,
      });
      if (typeof context.waitUntil === 'function') {
        context.waitUntil(alertPromise);
      } else {
        await alertPromise;
      }
    }

    return jsonResponse(
      { ok: true, id: String(complaintId), imagesCount: savedCount, createdAt: now },
      201
    );
  }

  // ---- Public Offer Images (uploaded from phone/PC via Admin panel) ----
  const offerImgMatch = pathname.match(/^\/api\/offer-images\/([a-zA-Z0-9._-]+)$/);
  if (offerImgMatch && method === 'GET') {
    const imgId = offerImgMatch[1];
    const row = await db
      .prepare(`SELECT mime_type, data_base64 FROM offer_images WHERE id = ?`)
      .bind(imgId)
      .first();
    if (!row) return jsonResponse({ error: 'الصورة غير موجودة.' }, 404);
    const binary = atob(row.data_base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': row.mime_type || 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  // ---- Public JSON mirrors ----
  if (pathname === '/api/offers' && method === 'GET') {
    return jsonResponse(await loadDataWithStaticFallback(context, 'offers', 'offers.json'));
  }
  if (pathname === '/api/products' && method === 'GET') {
    return jsonResponse(await loadDataWithStaticFallback(context, 'products', 'products.json'));
  }
  if (pathname === '/api/categories' && method === 'GET') {
    return jsonResponse(await loadDataWithStaticFallback(context, 'categories', 'categories.json'));
  }
  if (pathname === '/api/faq' && method === 'GET') {
    return jsonResponse(await loadDataWithStaticFallback(context, 'faq', 'faq.json'));
  }
  if (pathname === '/api/settings' && method === 'GET') {
    return jsonResponse(await loadDataWithStaticFallback(context, 'settings', 'settings.json'));
  }

  // ---- Store Admin Auth ----
  if (pathname === '/api/admin/login' && method === 'POST') {
    const body = await readJson();
    if (!(await verifyAdminPass(String(body.password || '')))) {
      return jsonResponse({ error: 'كلمة المرور غير صحيحة.' }, 401);
    }
    const token = await createSessionToken(secret, 'admin');
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildCookie(request, ADMIN_COOKIE, token, SESSION_TTL_SEC) }
    );
  }

  if (pathname === '/api/admin/logout' && method === 'POST') {
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildCookie(request, ADMIN_COOKIE, '', 0) }
    );
  }

  if (pathname === '/api/admin/me' && method === 'GET') {
    if (!isAdmin) return jsonResponse({ error: 'غير مصرح بالدخول.' }, 401);
    return jsonResponse({ authenticated: true });
  }

  // ---- Developer Auth & Protected API ----
  if (pathname === '/api/developer/login' && method === 'POST') {
    const body = await readJson();
    if (!(await verifyDevPass(String(body.password || '')))) {
      return jsonResponse({ error: 'كلمة مرور المطور غير صحيحة.' }, 401);
    }
    const token = await createSessionToken(secret, 'developer');
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildCookie(request, DEV_COOKIE, token, SESSION_TTL_SEC) }
    );
  }

  if (pathname === '/api/developer/logout' && method === 'POST') {
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildCookie(request, DEV_COOKIE, '', 0) }
    );
  }

  if (pathname === '/api/developer/me' && method === 'GET') {
    if (!isDev) return jsonResponse({ error: 'غير مصرح بالدخول.' }, 401);
    return jsonResponse({ authenticated: true });
  }

  if (pathname.startsWith('/api/developer/')) {
    if (!isDev) return jsonResponse({ error: 'يرجى تسجيل الدخول بحساب المطور أولًا.' }, 401);

    if (pathname === '/api/developer/settings' && method === 'GET') {
      const dev = await loadDataWithStaticFallback(context, 'developer', 'developer.json');
      return jsonResponse({ developer: dev });
    }

    if (pathname === '/api/developer/settings' && method === 'PUT') {
      const body = await readJson();
      const current = await loadDataWithStaticFallback(context, 'developer', 'developer.json');
      const next = {
        name: String(body.name || current.name || 'Hook & Code').trim(),
        arabicName: String(body.arabicName || current.arabicName || 'هوك آند كود').trim(),
        facebookHref: String(body.facebookHref || current.facebookHref || '').trim(),
      };
      if (!next.name || !next.facebookHref) {
        return jsonResponse({ error: 'اسم شركة التطوير والرابط مطلوبان.' }, 400);
      }
      await setKv(db, 'developer', next);
      return jsonResponse({ ok: true, developer: next });
    }

    if (pathname === '/api/developer/password' && method === 'PUT') {
      const body = await readJson();
      if (!(await verifyDevPass(String(body.currentPassword || '')))) {
        return jsonResponse({ error: 'كلمة المرور الحالية غير صحيحة.' }, 400);
      }
      const newPassword = String(body.newPassword || '').trim();
      if (newPassword.length < 6) {
        return jsonResponse({ error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.' }, 400);
      }
      const auth = (await getKv(db, 'auth')) || {};
      const { salt, hash } = await hashPassword(newPassword);
      await setKv(db, 'auth', { ...auth, devSalt: salt, devHash: hash, devUpdatedAt: new Date().toISOString() });
      return jsonResponse({ ok: true });
    }

    if (pathname === '/api/developer/rebuild' && method === 'POST') {
      return jsonResponse({ ok: true, mode: 'cloudflare-live-d1' });
    }

    if (pathname === '/api/developer/export-complaints' && method === 'GET') {
      const complaints = await readComplaintsWithImages(db);
      return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), complaints }, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="algalaa-complaints-backup.json"',
          'Cache-Control': 'no-store',
        },
      });
    }

    return jsonResponse({ error: 'المسار غير موجود.' }, 404);
  }

  // ---- Protected Admin API (Store Admin AND Developer; except Admin Password is Admin-only) ----
  if (pathname.startsWith('/api/admin/')) {
    if (pathname === '/api/admin/password' && method === 'PUT') {
      if (!isAdmin) {
        return jsonResponse({ error: 'تغيير كلمة مرور الإدارة متاح لحساب إدارة المحل فقط.' }, 403);
      }
      const body = await readJson();
      if (!(await verifyAdminPass(String(body.currentPassword || '')))) {
        return jsonResponse({ error: 'كلمة المرور الحالية غير صحيحة.' }, 400);
      }
      const newPassword = String(body.newPassword || '').trim();
      if (newPassword.length < 6) {
        return jsonResponse({ error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.' }, 400);
      }
      const auth = (await getKv(db, 'auth')) || {};
      const { salt, hash } = await hashPassword(newPassword);
      await setKv(db, 'auth', { ...auth, adminSalt: salt, adminHash: hash, adminUpdatedAt: new Date().toISOString() });
      return jsonResponse({ ok: true });
    }

    if (!isAdminOrDev) {
      return jsonResponse({ error: 'انتهت الجلسة. من فضلك سجل الدخول مرة أخرى.' }, 401);
    }

    // Private complaint images
    const uploadMatch = pathname.match(/^\/api\/admin\/uploads\/([a-zA-Z0-9._-]+)$/);
    if (uploadMatch && method === 'GET') {
      const imgId = uploadMatch[1];
      const row = await db
        .prepare(`SELECT mime_type, data_base64 FROM complaint_images WHERE id = ?`)
        .bind(imgId)
        .first();
      if (!row) return jsonResponse({ error: 'الصورة غير موجودة.' }, 404);
      const binary = atob(row.data_base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': row.mime_type || 'image/jpeg',
          'Cache-Control': 'private, max-age=3600',
        },
      });
    }

    // Overview
    if (pathname === '/api/admin/overview' && method === 'GET') {
      const [
        complaints,
        offersData,
        productsData,
        categoriesData,
        faqData,
        settingsData,
        notificationsData,
      ] = await Promise.all([
        readComplaintsWithImages(db),
        loadDataWithStaticFallback(context, 'offers', 'offers.json'),
        loadDataWithStaticFallback(context, 'products', 'products.json'),
        loadDataWithStaticFallback(context, 'categories', 'categories.json'),
        loadDataWithStaticFallback(context, 'faq', 'faq.json'),
        loadDataWithStaticFallback(context, 'settings', 'settings.json'),
        getKv(db, 'notifications'),
      ]);
      return jsonResponse({
        complaints,
        offers: offersData.offers || [],
        products: productsData.items || [],
        categories: categoriesData.items || [],
        faq: faqData.items || [],
        settings: settingsData || {},
        notifications: notificationsData || {},
      });
    }

    // Site Maintenance & Per-Page Locks
    if (pathname === '/api/admin/maintenance' && method === 'PUT') {
      const body = await readJson();
      const current = await loadDataWithStaticFallback(context, 'settings', 'settings.json');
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
        return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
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
      await setKv(db, 'settings', next);
      return jsonResponse({ ok: true, maintenance: next.maintenance });
    }

    // Seasonal Occasions (New Year 2027, Ramadan, Eid, Custom)
    if (pathname === '/api/admin/occasion' && method === 'PUT') {
      const body = await readJson();
      const current = await loadDataWithStaticFallback(context, 'settings', 'settings.json');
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
        return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
      }
      const next = { ...current, occasion: occ };
      await setKv(db, 'settings', next);
      return jsonResponse({ ok: true, occasion: next.occasion });
    }

    // Complaint Notification Settings (ntfy phone push, Telegram, Email)
    if (pathname === '/api/admin/notifications' && method === 'PUT') {
      const body = await readJson();
      const next = {
        ntfyTopic: String(body.ntfyTopic || '')
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 64),
        web3formsKey: String(body.web3formsKey || '').trim().slice(0, 120),
        emailTo: String(body.emailTo || '').trim().slice(0, 120),
        resendApiKey: String(body.resendApiKey || '').trim().slice(0, 120),
        telegramBotToken: String(body.telegramBotToken || '').trim().slice(0, 120),
        telegramChatId: String(body.telegramChatId || '').trim().slice(0, 64),
      };
      await setKv(db, 'notifications', next);
      return jsonResponse({ ok: true, notifications: next });
    }

    if (pathname === '/api/admin/notifications/test' && method === 'POST') {
      const notifConfig = (await getKv(db, 'notifications')) || {};
      const results = await dispatchComplaintAlerts(notifConfig, {
        id: 'تجريبي',
        name: 'اختبار التنبيهات',
        phone: '01060080105',
        branch: 'الفرع الرئيسي — كفر صقر',
        message: 'هذه رسالة تجريبية للتأكد أن تنبيهات الشكاوى الجديدة تصل إليك بنجاح.',
        imagesCount: 0,
      });
      if (results.length === 0) {
        return jsonResponse(
          {
            error:
              'لم تقم بتفعيل أي وسيلة تنبيه بعد. احفظ قناة ntfy أو مفتاح الإيميل أو تيليجرام أولًا.',
          },
          400
        );
      }
      const anyOk = results.some((r) => r.ok);
      return jsonResponse({ ok: anyOk, results }, anyOk ? 200 : 502);
    }

    // Settings, Social Links, Hours & Branches
    if (pathname === '/api/admin/settings' && method === 'PUT') {
      const body = await readJson();
      const current = await loadDataWithStaticFallback(context, 'settings', 'settings.json');
      const nextHours = Array.isArray(body.openingHoursDisplay)
        ? body.openingHoursDisplay
            .map((r) => ({ days: String(r.days || '').trim(), hours: String(r.hours || '').trim() }))
            .filter((r) => r.days && r.hours)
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
      const nextPhoneDisplay = String(body.phoneDisplay || current.phoneDisplay || '').trim();
      const normEg = (v) => {
        const d = String(v || '').replace(/\D/g, '');
        if (!d) return '';
        if (d.startsWith('00')) return d.slice(2);
        if (d.startsWith('20')) return d;
        if (d.startsWith('0')) return '2' + d;
        return d;
      };
      const nextPhoneIntlDigits = normEg(nextPhoneDisplay);
      const nextWa = normEg(body.whatsappNumber || current.whatsappNumber || '');
      const next = {
        ...current,
        phoneDisplay: nextPhoneDisplay,
        phoneIntl: nextPhoneIntlDigits ? '+' + nextPhoneIntlDigits : String(body.phoneIntl || current.phoneIntl || '').trim(),
        whatsappNumber: nextWa || String(body.whatsappNumber || current.whatsappNumber || '').trim(),
        addressFull: String(body.addressFull || current.addressFull || '').trim(),
        streetAddress: String(body.streetAddress || current.streetAddress || '').trim(),
        facebookHref: (primaryFb && primaryFb.url) || String(body.facebookHref || current.facebookHref || '').trim(),
        mapsUrl: String(body.mapsUrl || current.mapsUrl || '').trim(),
        mapsEmbedUrl: String(body.mapsEmbedUrl || current.mapsEmbedUrl || '').trim(),
        socialLinks: nextSocialLinks.length > 0 ? nextSocialLinks : current.socialLinks,
        openingHoursDisplay: nextHours.length > 0 ? nextHours : current.openingHoursDisplay,
        branches: nextBranches.length > 0 ? nextBranches : current.branches,
      };
      delete next.developerFacebookHref;
      if (JSON.stringify(next).includes('عطارة')) {
        return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
      }
      await setKv(db, 'settings', next);
      return jsonResponse({ ok: true, settings: next });
    }

    // Complaints PATCH / DELETE
    const compMatch = pathname.match(/^\/api\/admin\/complaints\/(\d+)$/);
    if (compMatch) {
      const targetId = Number(compMatch[1]);
      if (method === 'PATCH') {
        const body = await readJson();
        const existing = await db.prepare(`SELECT * FROM complaints WHERE id = ?`).bind(targetId).first();
        if (!existing) return jsonResponse({ error: 'الشكوى غير موجودة.' }, 404);
        const status = ['new', 'in_progress', 'resolved'].includes(body.status)
          ? body.status
          : existing.status;
        const adminNote =
          typeof body.adminNote === 'string'
            ? body.adminNote.trim().slice(0, 500)
            : existing.admin_note;
        await db
          .prepare(`UPDATE complaints SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?`)
          .bind(status, adminNote, new Date().toISOString(), targetId)
          .run();
        return jsonResponse({ ok: true });
      }
      if (method === 'DELETE') {
        await db.batch([
          db.prepare(`DELETE FROM complaint_images WHERE complaint_id = ?`).bind(targetId),
          db.prepare(`DELETE FROM complaints WHERE id = ?`).bind(targetId),
        ]);
        return jsonResponse({ ok: true });
      }
    }

    // Offers CRUD
    if (pathname === '/api/admin/offers' && method === 'POST') {
      const body = await readJson();
      const title = String(body.title || '').trim();
      const description = String(body.description || '').trim();
      const startsAt = String(body.startsAt || '').trim();
      const endsAt = body.endsAt ? String(body.endsAt).trim() : null;
      const untilStockLasts = Boolean(body.untilStockLasts);
      const soldOut = Boolean(body.soldOut) || body.status === 'ended';
      if (!title || !description || !startsAt) {
        return jsonResponse({ error: 'العنوان والوصف وتاريخ البداية مطلوبة.' }, 400);
      }
      if (title.includes('عطارة') || description.includes('عطارة')) {
        return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة" حسب سياسة المحل.' }, 400);
      }
      const data = await loadDataWithStaticFallback(context, 'offers', 'offers.json');
      let finalImage = body.image ? String(body.image).trim() : null;
      if (body.imageData) {
        try {
          const uploadedUrl = await saveOfferImageFromDataUrl(db, body.imageData);
          if (uploadedUrl) finalImage = uploadedUrl;
        } catch (err) {
          return jsonResponse({ error: err.message || 'تعذر حفظ صورة العرض.' }, 400);
        }
      }
      const linkedProductId = body.linkedProductId ? String(body.linkedProductId).trim() : null;
      const offerPriceNum =
        body.offerPrice !== undefined && body.offerPrice !== null && String(body.offerPrice).trim() !== ''
          ? Number(body.offerPrice)
          : null;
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
      await setKv(db, 'offers', data);
      return jsonResponse({ ok: true, offer }, 201);
    }

    const offerMatch = pathname.match(/^\/api\/admin\/offers\/([^/]+)$/);
    if (offerMatch) {
      const targetId = decodeURIComponent(offerMatch[1]);
      const data = await loadDataWithStaticFallback(context, 'offers', 'offers.json');
      const idx = (data.offers || []).findIndex((o) => o.id === targetId);
      if (idx === -1) return jsonResponse({ error: 'العرض غير موجود.' }, 404);

      if (method === 'PUT') {
        const body = await readJson();
        const title = String(body.title || '').trim();
        const description = String(body.description || '').trim();
        const startsAt = String(body.startsAt || '').trim();
        const endsAt = body.endsAt ? String(body.endsAt).trim() : null;
        const untilStockLasts = Boolean(body.untilStockLasts);
        const soldOut = Boolean(body.soldOut) || body.status === 'ended';
        if (!title || !description || !startsAt) {
          return jsonResponse({ error: 'العنوان والوصف وتاريخ البداية مطلوبة.' }, 400);
        }
        if (title.includes('عطارة') || description.includes('عطارة')) {
          return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة" حسب سياسة المحل.' }, 400);
        }
        let finalImage = body.image ? String(body.image).trim() : null;
        if (body.imageData) {
          try {
            const uploadedUrl = await saveOfferImageFromDataUrl(db, body.imageData);
            if (uploadedUrl) finalImage = uploadedUrl;
          } catch (err) {
            return jsonResponse({ error: err.message || 'تعذر حفظ صورة العرض.' }, 400);
          }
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
        await setKv(db, 'offers', data);
        return jsonResponse({ ok: true, offer: data.offers[idx] });
      }
      if (method === 'DELETE') {
        const oldImg = data.offers[idx]?.image || '';
        if (oldImg.startsWith('/api/offer-images/')) {
          const oldImgId = oldImg.split('/').pop();
          if (oldImgId) {
            await db.prepare(`DELETE FROM offer_images WHERE id = ?`).bind(oldImgId).run().catch(() => {});
          }
        }
        data.offers.splice(idx, 1);
        await setKv(db, 'offers', data);
        return jsonResponse({ ok: true });
      }
    }

    // Helper: auto-end active offers linked to out-of-stock products
    async function syncOutOfStockOffers(productIds) {
      if (!productIds || productIds.length === 0) return;
      const idSet = new Set(productIds);
      const offersData = await loadDataWithStaticFallback(context, 'offers', 'offers.json');
      let changed = false;
      offersData.offers = (offersData.offers || []).map((o) => {
        if (o.linkedProductId && idSet.has(o.linkedProductId) && o.status !== 'ended') {
          changed = true;
          return { ...o, soldOut: true, status: 'ended', endedReason: 'sold_out' };
        }
        return o;
      });
      if (changed) await setKv(db, 'offers', offersData);
    }

    // Products CRUD + Bulk Actions + CSV Import
    const VALID_PRODUCT_STATUSES = ['available', 'out_of_stock', 'paused', 'hidden'];

    if (pathname === '/api/admin/products' && method === 'POST') {
      const body = await readJson();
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
        return jsonResponse({ error: 'اسم المنتج والسعر الصحيح مطلوبان.' }, 400);
      }
      if (name.includes('عطارة') || description.includes('عطارة')) {
        return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
      }
      let finalImage = body.image ? String(body.image).trim() : null;
      if (body.imageData) {
        try {
          const uploadedUrl = await saveOfferImageFromDataUrl(db, body.imageData);
          if (uploadedUrl) finalImage = uploadedUrl;
        } catch (err) {
          return jsonResponse({ error: err.message || 'تعذر حفظ صورة المنتج.' }, 400);
        }
      }
      const data = await loadDataWithStaticFallback(context, 'products', 'products.json');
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
      await setKv(db, 'products', data);
      return jsonResponse({ ok: true, item }, 201);
    }

    if (pathname === '/api/admin/products/bulk' && method === 'POST') {
      const body = await readJson();
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
      if (ids.length === 0) return jsonResponse({ error: 'اختر منتجًا واحدًا على الأقل.' }, 400);
      const idSet = new Set(ids);
      const data = await loadDataWithStaticFallback(context, 'products', 'products.json');

      if (body.action === 'delete') {
        const toRemove = (data.items || []).filter((p) => idSet.has(p.id));
        for (const p of toRemove) {
          if (p.image && p.image.startsWith('/api/offer-images/')) {
            const imgId = p.image.split('/').pop();
            if (imgId) await db.prepare(`DELETE FROM offer_images WHERE id = ?`).bind(imgId).run().catch(() => {});
          }
        }
        data.items = (data.items || []).filter((p) => !idSet.has(p.id));
        await setKv(db, 'products', data);
        return jsonResponse({ ok: true, affected: toRemove.length });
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
        await setKv(db, 'products', data);
        if (body.status === 'out_of_stock') {
          await syncOutOfStockOffers(ids);
        }
        return jsonResponse({ ok: true, affected: count });
      }

      return jsonResponse({ error: 'إجراء جماعي غير صالح.' }, 400);
    }

    if (pathname === '/api/admin/products/import' && method === 'POST') {
      const body = await readJson();
      const rows = Array.isArray(body.items) ? body.items : [];
      if (rows.length === 0) return jsonResponse({ error: 'لا توجد منتجات صالحة للاستيراد.' }, 400);
      if (JSON.stringify(rows).includes('عطارة')) {
        return jsonResponse({ error: 'الملف يحتوي على كلمة "عطارة" الممنوعة.' }, 400);
      }
      const data = await loadDataWithStaticFallback(context, 'products', 'products.json');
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
      await setKv(db, 'products', data);
      return jsonResponse({ ok: true, added, updated });
    }

    const prodMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/);
    if (prodMatch) {
      const targetId = decodeURIComponent(prodMatch[1]);
      const data = await loadDataWithStaticFallback(context, 'products', 'products.json');
      const idx = (data.items || []).findIndex((p) => p.id === targetId);
      if (idx === -1) return jsonResponse({ error: 'المنتج غير موجود.' }, 404);

      if (method === 'PUT') {
        const body = await readJson();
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
          return jsonResponse({ error: 'اسم المنتج والسعر الصحيح مطلوبان.' }, 400);
        }
        if (name.includes('عطارة') || description.includes('عطارة')) {
          return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
        }
        let finalImage = body.image !== undefined ? (body.image ? String(body.image).trim() : null) : cur.image;
        if (body.imageData) {
          try {
            const uploadedUrl = await saveOfferImageFromDataUrl(db, body.imageData);
            if (uploadedUrl) finalImage = uploadedUrl;
          } catch (err) {
            return jsonResponse({ error: err.message || 'تعذر حفظ صورة المنتج.' }, 400);
          }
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
        await setKv(db, 'products', data);
        if (status === 'out_of_stock') {
          await syncOutOfStockOffers([targetId]);
        }
        return jsonResponse({ ok: true, item: data.items[idx] });
      }

      if (method === 'DELETE') {
        const oldImg = data.items[idx]?.image || '';
        if (oldImg.startsWith('/api/offer-images/')) {
          const oldImgId = oldImg.split('/').pop();
          if (oldImgId) {
            await db.prepare(`DELETE FROM offer_images WHERE id = ?`).bind(oldImgId).run().catch(() => {});
          }
        }
        data.items.splice(idx, 1);
        await setKv(db, 'products', data);
        return jsonResponse({ ok: true });
      }
    }

    // Categories CRUD
    if (pathname === '/api/admin/categories' && method === 'POST') {
      const body = await readJson();
      const name = String(body.name || '').trim();
      const description = String(body.description || '').trim();
      const icon = String(body.icon || 'grocery').trim();
      if (!name || !description) return jsonResponse({ error: 'اسم القسم والوصف مطلوبان.' }, 400);
      if (name.includes('عطارة') || description.includes('عطارة')) {
        return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
      }
      const data = await loadDataWithStaticFallback(context, 'categories', 'categories.json');
      const item = { id: makeSlugId('cat'), name, description, icon };
      data.items = [...(data.items || []), item];
      await setKv(db, 'categories', data);
      return jsonResponse({ ok: true, item }, 201);
    }

    const catMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
    if (catMatch) {
      const targetId = decodeURIComponent(catMatch[1]);
      const data = await loadDataWithStaticFallback(context, 'categories', 'categories.json');
      const idx = (data.items || []).findIndex((c) => c.id === targetId);
      if (idx === -1) return jsonResponse({ error: 'القسم غير موجود.' }, 404);
      if (method === 'PUT') {
        const body = await readJson();
        const name = String(body.name || '').trim();
        const description = String(body.description || '').trim();
        const icon = String(body.icon || data.items[idx].icon || 'grocery').trim();
        if (!name || !description) return jsonResponse({ error: 'اسم القسم والوصف مطلوبان.' }, 400);
        if (name.includes('عطارة') || description.includes('عطارة')) {
          return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
        }
        data.items[idx] = { id: targetId, name, description, icon };
        await setKv(db, 'categories', data);
        return jsonResponse({ ok: true, item: data.items[idx] });
      }
      if (method === 'DELETE') {
        data.items.splice(idx, 1);
        await setKv(db, 'categories', data);
        return jsonResponse({ ok: true });
      }
    }

    // FAQ CRUD
    if (pathname === '/api/admin/faq' && method === 'POST') {
      const body = await readJson();
      const question = String(body.question || '').trim();
      const answer = String(body.answer || '').trim();
      if (!question || !answer) return jsonResponse({ error: 'السؤال والإجابة مطلوبان.' }, 400);
      if (question.includes('عطارة') || answer.includes('عطارة')) {
        return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
      }
      const data = await loadDataWithStaticFallback(context, 'faq', 'faq.json');
      const item = { id: makeSlugId('faq'), question, answer };
      data.items = [...(data.items || []), item];
      await setKv(db, 'faq', data);
      return jsonResponse({ ok: true, item }, 201);
    }

    const faqMatch = pathname.match(/^\/api\/admin\/faq\/([^/]+)$/);
    if (faqMatch) {
      const targetId = decodeURIComponent(faqMatch[1]);
      const data = await loadDataWithStaticFallback(context, 'faq', 'faq.json');
      const idx = (data.items || []).findIndex((f) => f.id === targetId);
      if (idx === -1) return jsonResponse({ error: 'السؤال غير موجود.' }, 404);
      if (method === 'PUT') {
        const body = await readJson();
        const question = String(body.question || '').trim();
        const answer = String(body.answer || '').trim();
        if (!question || !answer) return jsonResponse({ error: 'السؤال والإجابة مطلوبان.' }, 400);
        if (question.includes('عطارة') || answer.includes('عطارة')) {
          return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
        }
        data.items[idx] = { id: targetId, question, answer };
        await setKv(db, 'faq', data);
        return jsonResponse({ ok: true, item: data.items[idx] });
      }
      if (method === 'DELETE') {
        data.items.splice(idx, 1);
        await setKv(db, 'faq', data);
        return jsonResponse({ ok: true });
      }
    }
  }

  return jsonResponse({ error: 'المسار غير موجود.' }, 404);
}
