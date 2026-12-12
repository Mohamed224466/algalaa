/* Service Worker for Algalaa Admin mobile & desktop notifications */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/admin';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clients) {
      for (let i = 0; i < clients.length; i++) {
        const client = clients[i];
        if (client.url.indexOf('/admin') !== -1 || client.url.indexOf('/dev-hookmedia') !== -1) {
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
