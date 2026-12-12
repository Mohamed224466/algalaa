/**
 * Vercel Serverless Proxy -> Cloudflare Pages + D1 Backend (https://algalaa.pages.dev)
 * الزائر في مصر بيتصل بـ Vercel السريع فقط (بدون شعار Powered by وبدون تقطيع WE)،
 * وVercel بيكلم Cloudflare D1 مباشرة من سيرفرات أوروبا في ~20ms.
 */

const UPSTREAM_ORIGIN = process.env.CF_BACKEND_ORIGIN || 'https://algalaa.pages.dev';

export default async function handler(req, res) {
  try {
    const incomingUrl = new URL(req.url, 'https://algalaa.com');
    const targetPath = incomingUrl.searchParams.get('__path') || '/';
    incomingUrl.searchParams.delete('__path');
    const qs = incomingUrl.searchParams.toString();
    const targetUrl = `${UPSTREAM_ORIGIN}${targetPath}${qs ? '?' + qs : ''}`;

    const headers = {};
    if (req.headers['content-type']) headers['content-type'] = req.headers['content-type'];
    if (req.headers['accept']) headers['accept'] = req.headers['accept'];
    if (req.headers['cookie']) headers['cookie'] = req.headers['cookie'];

    let body;
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      if (req.body !== undefined && req.body !== null) {
        if (Buffer.isBuffer(req.body) || typeof req.body === 'string') {
          body = req.body;
        } else {
          body = JSON.stringify(req.body);
          if (!headers['content-type']) headers['content-type'] = 'application/json; charset=utf-8';
        }
      }
    }

    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body,
      redirect: 'manual',
    });

    const passthroughHeaders = [
      'content-type',
      'cache-control',
      'content-disposition',
    ];
    for (const h of passthroughHeaders) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    const setCookies =
      typeof upstream.headers.getSetCookie === 'function'
        ? upstream.headers.getSetCookie()
        : upstream.headers.get('set-cookie')
          ? [upstream.headers.get('set-cookie')]
          : [];
    if (setCookies.length > 0) {
      res.setHeader(
        'Set-Cookie',
        setCookies.map((c) => c.replace(/;\s*Domain=[^;]+/gi, ''))
      );
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.status(upstream.status).send(buf);
  } catch (err) {
    res.status(502).json({
      error: 'تعذر الاتصال بالخادم حاليًا. حاول مرة أخرى بعد لحظات.',
    });
  }
}
