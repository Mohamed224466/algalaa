-- قاعدة بيانات موقع ولوحة تحكم مؤسسة الجلاء (Cloudflare D1 - SQLite)
-- يتم إنشاء هذه الجداول تلقائيًا عند أول طلب، ولا تحتاج لتشغيلها يدويًا.

CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  branch TEXT DEFAULT '',
  message TEXT NOT NULL,
  status TEXT DEFAULT 'new',
  admin_note TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS complaint_images (
  id TEXT PRIMARY KEY,
  complaint_id INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kv_store (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
