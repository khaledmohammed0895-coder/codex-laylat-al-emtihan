/* Service worker: شبكة أولًا للصفحات، ونسخة محفوظة كبديل لما النت يقطع.
   - مفيش كاش لأي أصول تانية.
   - مفيش عرض لنسخة قديمة طالما فيه إنترنت: لو الشبكة ردّت، ردّها هو اللي بيوصل.
   - لو الشبكة فشلت، بيعرض آخر نسخة ناجحة من الصفحة. */
var CACHE = "cx-shell-v2";

self.addEventListener("install", function (e) { self.skipWaiting(); });

self.addEventListener("activate", function (e) {
  e.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      for (var i = 0; i < keys.length; i++) {
        if (keys[i] !== CACHE) { await caches.delete(keys[i]); }
      }
    } catch (err) {}
    try { await self.clients.claim(); } catch (err) {}
  })());
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  var accept = req.headers.get("accept") || "";
  var isPage = req.mode === "navigate" || accept.indexOf("text/html") !== -1;
  if (!isPage) return;

  e.respondWith((async function () {
    try {
      var res = await fetch(req);
      if (res && res.ok) {
        try {
          var c = await caches.open(CACHE);
          await c.put(url.pathname, res.clone());
        } catch (err) {}
      }
      return res;
    } catch (err) {
      try {
        var c2 = await caches.open(CACHE);
        var hit = await c2.match(url.pathname, { ignoreSearch: true })
               || await c2.match("/", { ignoreSearch: true })
               || await c2.match("/index.html", { ignoreSearch: true })
               || await c2.match("/app.html", { ignoreSearch: true });
        if (hit) return hit;
      } catch (err2) {}
      return new Response(
        "<!doctype html><html lang='ar' dir='rtl'><meta charset='utf-8'>" +
        "<meta name='viewport' content='width=device-width,initial-scale=1'>" +
        "<body style='font-family:system-ui;background:#e8f2fb;color:#123;text-align:center;padding:48px 24px'>" +
        "<h2>مفيش إنترنت دلوقتي</h2><p>افتح التطبيق مرة والنت شغال، وبعدها هيشتغل معاك حتى لو النت قطع.</p>" +
        "<button onclick='location.reload()' style='margin-top:16px;padding:12px 24px;border:0;border-radius:12px;background:#2563eb;color:#fff;font-size:16px'>جرّب تاني</button>" +
        "</body></html>",
        { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }
  })());
});
