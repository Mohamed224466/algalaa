/**
 * إعدادات الواجهة الأمامية لمؤسسة الجلاء
 * يمكن تعديل روابط الـ API من هنا لربط الموقع بلوحة الإدارة مباشرة بدون تعديل صفحات الـ HTML.
 */
window.ALGALAA_CONFIG = Object.assign(
  {
    whatsappNumber: '201060080105',
    endpoints: {
      offers: '/data/offers.json',
      products: '/data/products.json',
      categories: '/data/categories.json',
      faq: '/data/faq.json',
      complaints: '/api/complaints',
    },
  },
  window.ALGALAA_CONFIG || {}
);
