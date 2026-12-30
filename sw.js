/* service worker مؤقت: بيمسح نفسه وكل الكاشات القديمة.
   النسخ القديمة كانت بتعمل كاش لصفحات بأسماء ملفات اتغيّرت، وده كان بيخلي المتصفح
   يعرض صفحة 404 أو نسخة قديمة. الملف ده بيلغي كل ده نهائيًا. */
self.addEventListener("install", function (e) { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      for (var i = 0; i < keys.length; i++) { await caches.delete(keys[i]); }
    } catch (err) {}
    try { await self.registration.unregister(); } catch (err) {}
    try { var cs = await self.clients.matchAll({ type: "window" }); cs.forEach(function (c) { try { c.navigate(c.url); } catch (e) {} }); } catch (err) {}
  })());
});
