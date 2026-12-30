/* service worker للتثبيت فقط: مابيعملش كاش خالص.
   وجوده هو اللي بيخلّي كروم يعتبر التطبيق «قابل للتثبيت» ويبعت beforeinstallprompt.
   أي طلب بيمشي على الشبكة عادي زي ما هو — مفيش respondWith ومفيش caches. */
self.addEventListener("install", function (e) { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) { /* pass-through: مفيش كاش */ });
