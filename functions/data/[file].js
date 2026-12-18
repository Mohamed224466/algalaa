/**
 * يقدّم ملفات /data/*.json من قاعدة بيانات D1 مباشرة بعد أي تعديل من لوحة التحكم،
 * وإذا لم يتم التعديل بعد، يرجّع الملف الثابت الافتراضي من dist/data/ تلقائيًا.
 */
const ALLOWED = {
  'offers.json': 'offers',
  'products.json': 'products',
  'categories.json': 'categories',
  'faq.json': 'faq',
  'settings.json': 'settings',
  'developer.json': 'developer',
};

export async function onRequestGet(context) {
  const file = context.params.file;
  const key = ALLOWED[file];
  if (!key || !context.env.DB) {
    return context.next();
  }

  try {
    const row = await context.env.DB
      .prepare(`SELECT value_json FROM kv_store WHERE key = ?`)
      .bind(key)
      .first();
    if (row && row.value_json) {
      return new Response(row.value_json, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-cache',
        },
      });
    }
  } catch {
    // Table not bootstrapped yet -> serve static file cleanly
  }

  return context.next();
}
