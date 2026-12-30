/* service worker بسيط للوحة الإدارة
   - مفيش تخزين مؤقت للصفحة ولا للأصول: كل طلب بيروح للشبكة زي ما هو،
     فمستحيل نسخة قديمة تخدم فوق نشر جديد.
   - وظيفته: إن اللوحة تبقى قابلة للتثبيت على الهاتف، وتوصيل الإشعارات. */
self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) { if (k.indexOf('cx-app-') === 0) return null; return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function () {
  /* pass-through: لا respondWith، فلا كاش ولا تدخّل */
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ("focus" in list[i]) return list[i].focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
