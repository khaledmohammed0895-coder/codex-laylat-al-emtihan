/* service worker لتطبيق الطالب (مراجعة ليلة الامتحان)
   - فتح التطبيق (navigation): شبكة الأول — لو فيه نت بيجيب آخر نسخة، ولو مفيش بيرجع
     آخر نسخة محفوظة من الكاش بدل صفحة الخطأ بتاعة المتصفح.
   - الأصول الثابتة (manifest/أيقونات): من الكاش فورًا مع تحديث في الخلفية.
   - مسارات admin/ ملهاش أي دخل هنا — بتفضل شبكة زي ما هي بالحرف.
   - version.json بيتقرا من الشبكة دايمًا (عشان فحص التحديث الذاتي).
   - اسم الكاش متغيّر بـVERSION، والكاشات القديمة بتتمسح وقت activate. */

var VERSION = "2026-12-30-a";
var CACHE = "cx-app-" + VERSION;
var PRECACHE = ["./", "./index.html", "./manifest.json"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    (async function () {
      var c = await caches.open(CACHE);
      for (var i = 0; i < PRECACHE.length; i++) {
        try { await c.add(new Request(PRECACHE[i], { cache: "reload" })); } catch (err) {}
      }
      /* اسم ملف التطبيق بيتغيّر مع كل نشر — بنقراه من index.html ونجيبه،
         كده أول زيارة واحدة كفاية إن التطبيق يفتح أوفلاين. */
      try {
        var idx = (await c.match("./index.html")) || (await c.match("./"));
        if (idx) {
          var html = await idx.clone().text();
          var m = html.match(/app-[a-z0-9]+\.html/i);
          if (m) {
            try { await c.add(new Request("./" + m[0], { cache: "reload" })); } catch (err) {}
          }
        }
      } catch (err) {}
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    (async function () {
      var keys = await caches.keys();
      await Promise.all(
        keys.map(function (k) {
          if (k.indexOf("cx-app-") === 0 && k !== CACHE) return caches.delete(k);
          return Promise.resolve(false);
        })
      );
      await self.clients.claim();
    })()
  );
});

function offlinePage() {
  return new Response(
    '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>مراجعة ليلة الامتحان</title></head>' +
      '<body style="font-family:system-ui,Tahoma,sans-serif;padding:28px;text-align:center;background:#f4efe3;color:#1d2b28">' +
      '<h2 style="margin:18px 0 8px">مفيش اتصال بالنت</h2>' +
      '<p style="line-height:1.9;margin:0">افتح التطبيق مرة وأنت متصل عشان النسخة تتحفظ عندك وتشتغل أوفلاين.</p>' +
      "</body></html>",
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

async function navFirst(req) {
  var c = await caches.open(CACHE);
  try {
    var res = await fetch(req, { cache: "no-store" });
    if (res && res.ok && !res.redirected) {
      try { await c.put(req, res.clone()); } catch (err) {}
    }
    return res;
  } catch (err) {
    var hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    var idx = (await c.match("./index.html", { ignoreSearch: true })) || (await c.match("./", { ignoreSearch: true }));
    if (idx) return idx;
    return offlinePage();
  }
}

async function staleWhileRevalidate(req) {
  var c = await caches.open(CACHE);
  var hit = await c.match(req, { ignoreSearch: true });
  var net = fetch(req)
    .then(function (res) {
      if (res && res.ok && !res.redirected) {
        c.put(req, res.clone()).catch(function () {});
      }
      return res;
    })
    .catch(function () { return null; });
  if (hit) return hit;
  var res = await net;
  if (res) return res;
  return new Response("", { status: 504, statusText: "offline" });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;              /* فايربيس وجوجل: مفيش تدخل */
  if (url.pathname.indexOf("/admin/") !== -1) return;           /* لوحة الإدارة زي ما هي */
  if (/\/version\.json$/.test(url.pathname)) return;            /* فحص التحديث من الشبكة دايمًا */

  if (req.mode === "navigate") {
    e.respondWith(navFirst(req));
    return;
  }
  e.respondWith(staleWhileRevalidate(req));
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
