/**
 * Netlify Functions v2 + Netlify Blobs — كامل الـ API لموقع مؤسسة الجلاء + لوحة الإدارة + بوابة المطور
 * يعمل بسرعة فائقة في مصر على خوادم AWS (مجاني بدون فيزا وبدون Sleep).
 */
import {
  getKv,
  setKv,
  loadDataWithStaticFallback,
  getComplaintsStore,
  saveComplaintsStore,
  saveUploadImage,
  getUploadImage,
  deleteUploadImage,
} from '../lib/store.mjs';

export const config = {
  path: '/api/*',
};

const ADMIN_COOKIE = 'algalaa_admin_session';
const DEV_COOKIE = 'algalaa_dev_session';
const SESSION_TTL_SEC = 86400;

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
  const header = request.headers.get('cookie') || request.headers.get('Cookie') || '';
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
  const proto = request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '');
  const secure = proto === 'https' ? '; Secure' : '';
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
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

async function createSessionToken(secret, role) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const nonce = bytesToHex(globalThis.crypto.getRandomValues(new Uint8Array(8)));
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
  const saltBytes = saltHex
    ? hexToBytes(saltHex)
    : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(String(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await globalThis.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return { salt: bytesToHex(saltBytes), hash: bytesToHex(new Uint8Array(bits)) };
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

function getEnv(name, fallback) {
  if (typeof Netlify !== 'undefined' && Netlify.env && typeof Netlify.env.get === 'function') {
    const val = Netlify.env.get(name);
    if (val) return val;
  }
  return process.env[name] || fallback;
}

export default async (request) => {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method || 'GET';

  const secret = getEnv('SESSION_SECRET', 'algalaa-netlify-session-secret-v1');
  const defaultAdminPass = getEnv('ADMIN_PASSWORD', 'algalaa1960');
  const defaultDevPass = getEnv('DEV_PASSWORD', 'hookmedia2026');

  const cookies = parseCookies(request);
  const isAdmin = await verifySessionToken(secret, cookies[ADMIN_COOKIE], 'admin');
  const isDev = await verifySessionToken(secret, cookies[DEV_COOKIE], 'developer');
  const isAdminOrDev = isAdmin || isDev;

  async function verifyAdminPass(candidate) {
    const auth = (await getKv('auth')) || {};
    if (auth.adminSalt && auth.adminHash) {
      const { hash } = await hashPassword(candidate, auth.adminSalt);
      return timingSafeEqualStr(hash, auth.adminHash);
    }
    return timingSafeEqualStr(candidate, defaultAdminPass);
  }

  async function verifyDevPass(candidate) {
    const auth = (await getKv('auth')) || {};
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

  // ---- Public Complaints Submission (Direct to Netlify Blobs + up to 10 compressed photos) ----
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

    const storeData = await getComplaintsStore();
    const complaintId = String(storeData.nextId);
    const now = new Date().toISOString();
    const savedImageUrls = [];

    for (let i = 0; i < rawImages.length; i++) {
      const entry = String(rawImages[i] || '');
      const match = entry.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) continue;
      const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
      const base64 = match[2];
      if (base64.length > 1_200_000) continue;
      const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
      const imgId = `complaint-${complaintId}-${i + 1}.${ext}`;
      await saveUploadImage(imgId, mimeType, base64);
      savedImageUrls.push(`/api/admin/uploads/${imgId}`);
    }

    const complaint = {
      id: complaintId,
      name,
      phone,
      branch,
      message,
      images: savedImageUrls,
      status: 'new',
      adminNote: '',
      createdAt: now,
    };

    storeData.items = [complaint, ...storeData.items];
    storeData.nextId = Number(complaintId) + 1;
    await saveComplaintsStore(storeData);

    return jsonResponse(
      { ok: true, id: complaintId, imagesCount: savedImageUrls.length, createdAt: now },
      201
    );
  }

  // ---- Public JSON mirrors ----
  if (pathname === '/api/offers' && method === 'GET') {
    return jsonResponse(await loadDataWithStaticFallback('offers', 'offers.json'));
  }
  if (pathname === '/api/categories' && method === 'GET') {
    return jsonResponse(await loadDataWithStaticFallback('categories', 'categories.json'));
  }
  if (pathname === '/api/faq' && method === 'GET') {
    return jsonResponse(await loadDataWithStaticFallback('faq', 'faq.json'));
  }
  if (pathname === '/api/settings' && method === 'GET') {
    return jsonResponse(await loadDataWithStaticFallback('settings', 'settings.json'));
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
      const dev = await loadDataWithStaticFallback('developer', 'developer.json');
      return jsonResponse({ developer: dev });
    }

    if (pathname === '/api/developer/settings' && method === 'PUT') {
      const body = await readJson();
      const current = await loadDataWithStaticFallback('developer', 'developer.json');
      const next = {
        name: String(body.name || current.name || 'Hook Media').trim(),
        arabicName: String(body.arabicName || current.arabicName || 'هوك ميديا').trim(),
        facebookHref: String(body.facebookHref || current.facebookHref || '').trim(),
      };
      if (!next.name || !next.facebookHref) {
        return jsonResponse({ error: 'اسم شركة التطوير والرابط مطلوبان.' }, 400);
      }
      await setKv('developer', next);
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
      const auth = (await getKv('auth')) || {};
      const { salt, hash } = await hashPassword(newPassword);
      await setKv('auth', { ...auth, devSalt: salt, devHash: hash, devUpdatedAt: new Date().toISOString() });
      return jsonResponse({ ok: true });
    }

    if (pathname === '/api/developer/rebuild' && method === 'POST') {
      return jsonResponse({ ok: true, mode: 'netlify-live-blobs' });
    }

    if (pathname === '/api/developer/export-complaints' && method === 'GET') {
      const storeData = await getComplaintsStore();
      return new Response(
        JSON.stringify({ exportedAt: new Date().toISOString(), complaints: storeData.items }, null, 2),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Disposition': 'attachment; filename="algalaa-complaints-backup.json"',
            'Cache-Control': 'no-store',
          },
        }
      );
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
      const auth = (await getKv('auth')) || {};
      const { salt, hash } = await hashPassword(newPassword);
      await setKv('auth', { ...auth, adminSalt: salt, adminHash: hash, adminUpdatedAt: new Date().toISOString() });
      return jsonResponse({ ok: true });
    }

    if (!isAdminOrDev) {
      return jsonResponse({ error: 'انتهت الجلسة. من فضلك سجل الدخول مرة أخرى.' }, 401);
    }

    // Private complaint images
    const uploadMatch = pathname.match(/^\/api\/admin\/uploads\/([a-zA-Z0-9._-]+)$/);
    if (uploadMatch && method === 'GET') {
      const imgId = uploadMatch[1];
      const img = await getUploadImage(imgId);
      if (!img || !img.dataBase64) return jsonResponse({ error: 'الصورة غير موجودة.' }, 404);
      const buf = Buffer.from(img.dataBase64, 'base64');
      return new Response(buf, {
        status: 200,
        headers: {
          'Content-Type': img.mimeType || 'image/jpeg',
          'Cache-Control': 'private, max-age=3600',
        },
      });
    }

    // Overview
    if (pathname === '/api/admin/overview' && method === 'GET') {
      const [complaintsStore, offersData, categoriesData, faqData, settingsData] = await Promise.all([
        getComplaintsStore(),
        loadDataWithStaticFallback('offers', 'offers.json'),
        loadDataWithStaticFallback('categories', 'categories.json'),
        loadDataWithStaticFallback('faq', 'faq.json'),
        loadDataWithStaticFallback('settings', 'settings.json'),
      ]);
      return jsonResponse({
        complaints: complaintsStore.items || [],
        offers: offersData.offers || [],
        categories: categoriesData.items || [],
        faq: faqData.items || [],
        settings: settingsData || {},
      });
    }

    // Settings, Social Links, Hours & Branches
    if (pathname === '/api/admin/settings' && method === 'PUT') {
      const body = await readJson();
      const current = await loadDataWithStaticFallback('settings', 'settings.json');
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
      const next = {
        ...current,
        phoneDisplay: String(body.phoneDisplay || current.phoneDisplay || '').trim(),
        phoneIntl: String(body.phoneIntl || current.phoneIntl || '').trim(),
        whatsappNumber: String(body.whatsappNumber || current.whatsappNumber || '').trim(),
        addressFull: String(body.addressFull || current.addressFull || '').trim(),
        streetAddress: String(body.streetAddress || current.streetAddress || '').trim(),
        facebookHref: (primaryFb && primaryFb.url) || String(body.facebookHref || current.facebookHref || '').trim(),
        mapsUrl: String(body.mapsUrl || current.mapsUrl || '').trim(),
        socialLinks: nextSocialLinks.length > 0 ? nextSocialLinks : current.socialLinks,
        openingHoursDisplay: nextHours.length > 0 ? nextHours : current.openingHoursDisplay,
        branches: nextBranches.length > 0 ? nextBranches : current.branches,
      };
      delete next.developerFacebookHref;
      if (JSON.stringify(next).includes('عطارة')) {
        return jsonResponse({ error: 'ممنوع استخدام كلمة "عطارة".' }, 400);
      }
      await setKv('settings', next);
      return jsonResponse({ ok: true, settings: next });
    }

    // Complaints PATCH / DELETE
    const compMatch = pathname.match(/^\/api\/admin\/complaints\/(\d+)$/);
    if (compMatch) {
      const targetId = String(compMatch[1]);
      const storeData = await getComplaintsStore();
      const idx = storeData.items.findIndex((c) => String(c.id) === targetId);
      if (idx === -1) return jsonResponse({ error: 'الشكوى غير موجودة.' }, 404);

      if (method === 'PATCH') {
        const body = await readJson();
        const existing = storeData.items[idx];
        const status = ['new', 'in_progress', 'resolved'].includes(body.status)
          ? body.status
          : existing.status;
        const adminNote =
          typeof body.adminNote === 'string'
            ? body.adminNote.trim().slice(0, 500)
            : existing.adminNote || '';
        storeData.items[idx] = {
          ...existing,
          status,
          adminNote,
          updatedAt: new Date().toISOString(),
        };
        await saveComplaintsStore(storeData);
        return jsonResponse({ ok: true });
      }
      if (method === 'DELETE') {
        const existing = storeData.items[idx];
        const imgs = Array.isArray(existing.images) ? existing.images : [];
        for (const imgUrl of imgs) {
          const imgId = String(imgUrl).split('/').pop();
          if (imgId) await deleteUploadImage(imgId);
        }
        storeData.items.splice(idx, 1);
        await saveComplaintsStore(storeData);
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
      const data = await loadDataWithStaticFallback('offers', 'offers.json');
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
        image: body.image ? String(body.image).trim() : null,
      };
      data.offers = [offer, ...(data.offers || [])];
      await setKv('offers', data);
      return jsonResponse({ ok: true, offer }, 201);
    }

    const offerMatch = pathname.match(/^\/api\/admin\/offers\/([^/]+)$/);
    if (offerMatch) {
      const targetId = decodeURIComponent(offerMatch[1]);
      const data = await loadDataWithStaticFallback('offers', 'offers.json');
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
          image: body.image ? String(body.image).trim() : null,
        };
        await setKv('offers', data);
        return jsonResponse({ ok: true, offer: data.offers[idx] });
      }
      if (method === 'DELETE') {
        data.offers.splice(idx, 1);
        await setKv('offers', data);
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
      const data = await loadDataWithStaticFallback('categories', 'categories.json');
      const item = { id: makeSlugId('cat'), name, description, icon };
      data.items = [...(data.items || []), item];
      await setKv('categories', data);
      return jsonResponse({ ok: true, item }, 201);
    }

    const catMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
    if (catMatch) {
      const targetId = decodeURIComponent(catMatch[1]);
      const data = await loadDataWithStaticFallback('categories', 'categories.json');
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
        await setKv('categories', data);
        return jsonResponse({ ok: true, item: data.items[idx] });
      }
      if (method === 'DELETE') {
        data.items.splice(idx, 1);
        await setKv('categories', data);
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
      const data = await loadDataWithStaticFallback('faq', 'faq.json');
      const item = { id: makeSlugId('faq'), question, answer };
      data.items = [...(data.items || []), item];
      await setKv('faq', data);
      return jsonResponse({ ok: true, item }, 201);
    }

    const faqMatch = pathname.match(/^\/api\/admin\/faq\/([^/]+)$/);
    if (faqMatch) {
      const targetId = decodeURIComponent(faqMatch[1]);
      const data = await loadDataWithStaticFallback('faq', 'faq.json');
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
        await setKv('faq', data);
        return jsonResponse({ ok: true, item: data.items[idx] });
      }
      if (method === 'DELETE') {
        data.items.splice(idx, 1);
        await setKv('faq', data);
        return jsonResponse({ ok: true });
      }
    }
  }

  return jsonResponse({ error: 'المسار غير موجود.' }, 404);
};
