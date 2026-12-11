/**
 * يقدّم ملفات /data/*.json من Netlify Blobs مباشرة بعد أي تعديل من لوحة التحكم،
 * وإذا لم يتم التعديل بعد، يرجّع الملف الثابت الافتراضي من src/data/ تلقائيًا.
 */
import { ALLOWED_DATA_FILES, loadDataWithStaticFallback } from '../lib/store.mjs';

export const config = {
  path: '/data/:file',
};

export default async (request, context) => {
  const file = context?.params?.file || new URL(request.url).pathname.split('/').pop() || '';
  const key = ALLOWED_DATA_FILES[file];
  if (!key) {
    return new Response(JSON.stringify({ error: 'File not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const data = await loadDataWithStaticFallback(key, file);
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
};
