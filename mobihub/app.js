/* MobiHub OS — core: firebase, auth, router, dashboard
   تصميم&تطوير Eng.khaled Mohammed — CODE.X © 2026 */
(function () {
  "use strict";

  var CONFIG = {
    apiKey: "AIzaSyBBgtLWO2CFQZYP1MSv2cPAKg0JqcpJzvE",
    authDomain: "applications-9327a.firebaseapp.com",
    projectId: "applications-9327a",
    storageBucket: "applications-9327a.firebasestorage.app",
    messagingSenderId: "29116189833",
    appId: "1:29116189833:web:ba2773a54745ebe9b94a58"
  };

  var MH = window.MH = {};
  MH.CONFIG = CONFIG;
  MH.tab = "home";
  MH.user = null;
  MH.shop = null;
  MH.devices = [];
  MH.tickets = [];
  MH.rulesBlocked = false;

  /* ---------- helpers ---------- */
  MH.$ = function (s, r) { return (r || document).querySelector(s); };
  MH.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  MH.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  };
  MH.money = function (n) {
    var v = Number(n || 0);
    return v.toLocaleString("ar-EG", { maximumFractionDigits: 0 }) + " ج.م";
  };
  MH.num = function (n) { return Number(n || 0).toLocaleString("ar-EG", { maximumFractionDigits: 0 }); };
  MH.wa = function (phone, text) {
    var p = String(phone || "").replace(/[^\d]/g, "");
    if (p.indexOf("00") === 0) p = p.slice(2);
    if (p.indexOf("20") === 0) p = p;
    else if (p.charAt(0) === "0") p = "20" + p.slice(1);
    return "https://wa.me/" + p + "?text=" + encodeURIComponent(text || "");
  };
  MH.msg = function (host, text, kind) {
    if (typeof host === "string") host = MH.$(host);
    if (!host) return;
    host.innerHTML = text ? '<div class="msg ' + (kind || "info") + '">' + MH.esc(text) + "</div>" : "";
  };
  MH.busy = function (btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> ' + (label || "لحظة…"); }
    else { btn.disabled = false; btn.innerHTML = btn.dataset.label || label || "تم"; }
  };
  MH.err = function (e) {
    var code = (e && e.code) || "";
    var map = {
      "auth/invalid-email": "البريد الإلكتروني غير صحيح",
      "auth/user-not-found": "مفيش حساب بالبريد ده",
      "auth/wrong-password": "كلمة السر غلط",
      "auth/invalid-credential": "البريد أو كلمة السر غلط",
      "auth/invalid-login-credentials": "البريد أو كلمة السر غلط",
      "auth/email-already-in-use": "البريد ده متسجل قبل كده — جرّب تسجيل الدخول",
      "auth/weak-password": "كلمة السر ضعيفة — ٦ حروف على الأقل",
      "auth/too-many-requests": "محاولات كتير — استنى شوية وجرب تاني",
      "auth/network-request-failed": "مفيش نت — اتأكد من الاتصال",
      "permission-denied": "مفيش صلاحية للقراءة/الكتابة — قواعد Firestore لسه مش متنزّلة",
      "unavailable": "السيرفر مش متاح دلوقتي — جرب تاني"
    };
    if (code === "permission-denied") MH.rulesBlocked = true;
    return map[code] || (e && e.message) || "حصل خطأ — جرب تاني";
  };
  MH.openSheet = function (title, html) {
    var host = MH.$("#sheet-host");
    host.innerHTML = '<div class="sheet"><div class="inner"><h3>' + MH.esc(title) + "</h3>" + html +
      '<div style="margin-top:14px"><button class="btn ghost" id="sheet-close">إغلاق</button></div></div></div>';
    MH.$("#sheet-close").onclick = function () { host.innerHTML = ""; };
    host.querySelector(".sheet").addEventListener("click", function (ev) {
      if (ev.target.classList.contains("sheet")) host.innerHTML = "";
    });
  };
  MH.closeSheet = function () { MH.$("#sheet-host").innerHTML = ""; };

  /* ---------- firebase ---------- */
  firebase.initializeApp(CONFIG);
  var auth = MH.auth = firebase.auth();
  var db = MH.db = firebase.firestore();
  MH.FieldValue = firebase.firestore.FieldValue;
  try { db.enablePersistence({ synchronizeTabs: true }).catch(function () {}); } catch (e) {}

  MH.shopRef = function () { return db.collection("shops").doc(MH.user.uid); };
  MH.devicesRef = function () { return MH.shopRef().collection("devices"); };
  MH.ticketsRef = function () { return MH.shopRef().collection("tickets"); };

  /* ---------- auth UI ---------- */
  function showAuth() {
    MH.$("#auth").classList.remove("hide");
    MH.$("#app").classList.add("hide");
  }
  function showApp() {
    MH.$("#auth").classList.add("hide");
    MH.$("#app").classList.remove("hide");
  }

  var tabLogin = MH.$("#tab-login"), tabSignup = MH.$("#tab-signup");
  tabLogin.onclick = function () {
    tabLogin.classList.add("on"); tabSignup.classList.remove("on");
    MH.$("#form-login").classList.remove("hide"); MH.$("#form-signup").classList.add("hide");
  };
  tabSignup.onclick = function () {
    tabSignup.classList.add("on"); tabLogin.classList.remove("on");
    MH.$("#form-signup").classList.remove("hide"); MH.$("#form-login").classList.add("hide");
  };

  MH.$("#form-login").onsubmit = function (ev) {
    ev.preventDefault();
    var btn = MH.$("#login-btn");
    MH.msg("#login-msg", "");
    MH.busy(btn, true, "بيدخل…");
    auth.signInWithEmailAndPassword(MH.$("#login-email").value.trim(), MH.$("#login-pass").value)
      .catch(function (e) { MH.msg("#login-msg", MH.err(e), "err"); })
      .then(function () { MH.busy(btn, false, "دخول"); });
  };

  MH.$("#forgot").onclick = function (ev) {
    ev.preventDefault();
    var email = MH.$("#login-email").value.trim();
    if (!email) { MH.msg("#login-msg", "اكتب بريدك الأول وبعدين اضغط نسيت كلمة السر", "err"); return; }
    auth.sendPasswordResetEmail(email)
      .then(function () { MH.msg("#login-msg", "بعتنا لينك استرجاع على " + email, "ok"); })
      .catch(function (e) { MH.msg("#login-msg", MH.err(e), "err"); });
  };

  MH.$("#form-signup").onsubmit = function (ev) {
    ev.preventDefault();
    var btn = MH.$("#signup-btn");
    var data = {
      name: MH.$("#su-shop").value.trim(),
      city: MH.$("#su-city").value.trim(),
      phone: MH.$("#su-phone").value.trim(),
      email: MH.$("#su-email").value.trim()
    };
    MH.msg("#signup-msg", "");
    MH.busy(btn, true, "بنعمل الحساب…");
    auth.createUserWithEmailAndPassword(data.email, MH.$("#su-pass").value)
      .then(function (cred) {
        return db.collection("shops").doc(cred.user.uid).set({
          name: data.name, city: data.city, phone: data.phone, email: data.email,
          active: true, createdAt: MH.FieldValue.serverTimestamp()
        });
      })
      .then(function () {
        // الوثيقة اتكتبت — نعيد تحميل المحل عشان ما نقعش على شاشة الاستكمال
        MH.needsSetup = false;
        MH.tab = "home";
        return MH.loadShop();
      })
      .catch(function (e) {
        var m = MH.err(e);
        if (e && e.code === "permission-denied") m = "الحساب اتعمل، بس قاعدة البيانات رافضة الحفظ — قواعد Firestore لسه مش متنزّلة.";
        MH.msg("#signup-msg", m, "err");
      })
      .then(function () { MH.busy(btn, false, "إنشاء الحساب"); });
  };

  MH.$("#btn-logout").onclick = function () { auth.signOut(); };

  /* ---------- session ---------- */
  auth.onAuthStateChanged(function (user) {
    MH.user = user || null;
    if (!user) { MH.shop = null; showAuth(); return; }
    // الجلسة المجهولة بتاعة تطبيق تاني على نفس الدومين مش بتاعتنا
    if (user.isAnonymous) { auth.signOut(); return; }
    showApp();
    MH.loadShop();
  });

  MH.loadShop = function () {
    return MH.shopRef().get().then(function (snap) {
      if (snap.exists) {
        MH.shop = snap.data();
        MH.rulesBlocked = false;
        MH.needsSetup = false;
      } else {
        // الحساب موجود بس وثيقة المحل لسه مش متعملة (مثلًا القواعد كانت مقفولة وقت التسجيل)
        MH.shop = null;
        MH.needsSetup = true;
        MH.rulesBlocked = false;
        MH.$("#shop-name").textContent = MH.user.email || "";
        MH.tab = "setup";
        MH.render();
        return;
      }
      MH.$("#shop-name").textContent = MH.shop.name || MH.user.email || "محل جديد";
      if (MH.shop.active === false) {
        MH.$("#screen").innerHTML = '<div class="card"><h3>الحساب موقوف</h3><p>المحل ده متوقف من لوحة التحكم. كلّم الإدارة لتفعيله تاني.</p></div>';
        return;
      }
      MH.render();
      MH.loadDevices();
      MH.loadTickets();
      if (MH.loadOffers) MH.loadOffers();
    }).catch(function (e) {
      MH.rulesBlocked = true;
      MH.shop = MH.shop || { name: MH.user.email || "محل جديد", city: "", phone: "", active: true };
      MH.$("#shop-name").textContent = MH.shop.name;
      MH.render();
    });
  };

  /* ---------- data ---------- */
  MH.loadDevices = function () {
    return MH.devicesRef().orderBy("createdAt", "desc").limit(300).get().then(function (q) {
      MH.devices = q.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; });
      MH.rulesBlocked = false;
      if (MH.shop && MH.shop.deviceCount !== MH.devices.length) {
        MH.shop.deviceCount = MH.devices.length;
        MH.shopRef().update({ deviceCount: MH.devices.length }).catch(function () {});
      }
      MH.refreshStats();
      if (MH.tab === "stock" || MH.tab === "home") MH.render();
    }).catch(function (e) { MH.rulesBlocked = true; MH.refreshStats(); });
  };

  MH.loadTickets = function () {
    return MH.ticketsRef().orderBy("createdAt", "desc").limit(200).get().then(function (q) {
      MH.tickets = q.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; });
      if (MH.tab === "tickets" || MH.tab === "home") MH.render();
    }).catch(function () {});
  };

  MH.stats = function () {
    var inStock = 0, soldCount = 0, profit = 0, stockCost = 0, openTickets = 0;
    MH.devices.forEach(function (d) {
      if (d.status === "sold") { soldCount++; profit += Number(d.profit || 0); }
      else { inStock++; stockCost += Number(d.buyPrice || 0); }
    });
    MH.tickets.forEach(function (t) { if (t.status !== "delivered") openTickets++; });
    return { inStock: inStock, soldCount: soldCount, profit: profit, stockCost: stockCost, openTickets: openTickets };
  };
  MH.refreshStats = function () { if (MH.tab === "home") MH.render(); };

  /* ---------- router ---------- */
  MH.go = function (tab) {
    MH.tab = tab;
    MH.$$("#tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === tab); });
    MH.render();
    window.scrollTo(0, 0);
  };
  MH.$$("#tabs button").forEach(function (b) {
    b.onclick = function () { MH.go(b.dataset.tab); };
  });

  MH.views = {};
  MH.binds = {};
  MH.render = function () {
    var el = MH.$("#screen");
    var fn = MH.views[MH.tab] || MH.views.home;
    el.innerHTML = fn ? fn() : "";
    var bind = MH.binds[MH.tab];
    if (bind) bind();
  };

  /* ---------- home ---------- */
  function rulesBanner() {
    if (!MH.rulesBlocked) return "";
    return '<div class="msg err">قواعد Firestore لسه مش متنزّلة على المشروع، فالبيانات مش بتتحفظ. ' +
      'الملف <b>firestore.rules</b> جاهز — تنزيله من الكونسول يخلي كل حاجة تشتغل.</div>';
  }

  function viewHome() {
    var s = MH.stats();
    var recent = MH.devices.slice(0, 5);
    return '' +
      rulesBanner() +
      '<div class="tabhead"><h2>أهلاً، ' + MH.esc((MH.shop && MH.shop.name) || "") + '</h2></div>' +
      '<div class="stats">' +
        '<div class="stat"><div class="k">أجهزة في المخزون</div><div class="v blue">' + MH.num(s.inStock) + '</div></div>' +
        '<div class="stat"><div class="k">صافي الربح</div><div class="v green">' + MH.money(s.profit) + '</div></div>' +
        '<div class="stat"><div class="k">رأس المال في المخزون</div><div class="v">' + MH.money(s.stockCost) + '</div></div>' +
        '<div class="stat"><div class="k">تذاكر صيانة مفتوحة</div><div class="v">' + MH.num(s.openTickets) + '</div></div>' +
      '</div>' +
      '<div class="card"><h3>إضافة سريعة</h3><div class="btns">' +
        '<button class="btn sm" id="h-add">➕ جهاز جديد</button>' +
        '<button class="btn sm ghost" id="h-ticket">🛠️ تذكرة صيانة</button>' +
        '<button class="btn sm dark" id="h-market">🔁 البورصة</button>' +
      '</div></div>' +
      '<div class="card"><h3>آخر الأجهزة</h3>' + (recent.length ? recent.map(deviceRow).join("") : '<div class="empty">لسه مفيش أجهزة — ابدأ بإضافة أول جهاز</div>') + '</div>' +
      '<footer>تصميم&amp;تطوير <b>Eng.khaled Mohammed</b><br><b>CODE.X © 2026</b></footer>';
  }

  function bindHome() {
    var a = MH.$("#h-add"); if (a) a.onclick = function () { MH.go("stock"); setTimeout(function () { MH.addDeviceSheet(); }, 60); };
    var t = MH.$("#h-ticket"); if (t) t.onclick = function () { MH.go("tickets"); setTimeout(function () { MH.ticketSheet(); }, 60); };
    var m = MH.$("#h-market"); if (m) m.onclick = function () { MH.go("market"); };
  }

  MH.deviceRow = deviceRow;
  function deviceRow(d) {
    var sold = d.status === "sold";
    return '<div class="item">' +
      '<div class="top"><div><div class="name">' + MH.esc(d.brand || "") + " " + MH.esc(d.model || "") + '</div>' +
      '<div class="sub">IMEI: ' + MH.esc(d.imei || "—") + '</div></div>' +
      '<div style="text-align:left"><div class="price ' + (sold ? "" : "green") + '">' + MH.money(sold ? d.soldPrice : d.sellPrice) + '</div>' +
      '<span class="pill ' + (sold ? "sold" : (d.condition === "used" ? "used" : "new")) + '">' +
      (sold ? "اتباع" : (d.condition === "used" ? "مستعمل" : "جديد")) + '</span></div></div>' +
      '<div class="meta">' +
        '<span>شراء: ' + MH.money(d.buyPrice) + '</span>' +
        (sold ? '<span>ربح: ' + MH.money(d.profit) + '</span>' : '<span>متوقع: ' + MH.money(Number(d.sellPrice || 0) - Number(d.buyPrice || 0)) + '</span>') +
        (d.offerId && !sold ? '<span class="pill live">معروض في البورصة</span>' : "") +
      '</div>' +
      (sold ? "" : '<div class="btns" style="margin-top:10px">' +
        '<button class="btn sm green" data-sell="' + d.id + '">بيع</button>' +
        '<button class="btn sm ghost" data-offer="' + d.id + '">' + (d.offerId ? "تحديث العرض" : "اعرض في البورصة") + '</button>' +
        '<button class="btn sm red" data-del="' + d.id + '">حذف</button></div>') +
      '</div>';
  }

  /* ---------- account ---------- */
  function viewAccount() {
    var u = MH.user || {};
    var s = MH.shop || {};
    return '<div class="tabhead"><h2>حسابي</h2></div>' +
      '<div class="card"><h3>بيانات المحل</h3>' +
        '<label>اسم المحل</label><input id="ac-name" value="' + MH.esc(s.name || "") + '">' +
        '<div class="row"><div><label>المدينة</label><input id="ac-city" value="' + MH.esc(s.city || "") + '"></div>' +
        '<div><label>رقم الموبايل</label><input id="ac-phone" value="' + MH.esc(s.phone || "") + '"></div></div>' +
        '<label>البريد</label><input value="' + MH.esc(u.email || "") + '" disabled>' +
        '<div style="margin-top:12px"><button class="btn" id="ac-save">حفظ التعديلات</button></div>' +
        '<div id="ac-msg"></div>' +
      '</div>' +
      '<div class="card"><h3>إدارة</h3><div class="btns">' +
        '<button class="btn sm dark" id="ac-admin">لوحة تحكم المالك</button>' +
        '<button class="btn sm ghost" id="ac-refresh">تحديث البيانات</button>' +
      '</div></div>' +
      '<footer>تصميم&amp;تطوير <b>Eng.khaled Mohammed</b><br><b>CODE.X © 2026</b></footer>';
  }

  function bindAccount() {
    var btn = MH.$("#ac-save");
    if (btn) btn.onclick = function () {
      MH.busy(btn, true, "بيحفظ…");
      MH.shopRef().update({
        name: MH.$("#ac-name").value.trim(),
        city: MH.$("#ac-city").value.trim(),
        phone: MH.$("#ac-phone").value.trim()
      }).then(function () {
        MH.shop.name = MH.$("#ac-name").value.trim();
        MH.$("#shop-name").textContent = MH.shop.name;
        MH.msg("#ac-msg", "اتحفظ", "ok");
      }).catch(function (e) { MH.msg("#ac-msg", MH.err(e), "err"); })
        .then(function () { MH.busy(btn, false, "حفظ التعديلات"); });
    };
    var ad = MH.$("#ac-admin");
    if (ad) ad.onclick = function () { MH.go("admin"); };
    var rf = MH.$("#ac-refresh");
    if (rf) rf.onclick = function () { MH.loadShop(); MH.loadDevices(); MH.loadTickets(); MH.msg("#ac-msg", "بيتحدّث…", "info"); };
  }

  MH.views.home = viewHome;
  MH.binds.home = bindHome;
  MH.views.account = viewAccount;
  MH.binds.account = bindAccount;


  /* ---------- استكمال بيانات المحل ---------- */
  MH.views.setup = function () {
    return '<div class="tabhead"><h2>استكمال بيانات المحل</h2></div>' +
      '<div class="card"><p class="badge-line">حسابك اتسجل بالفعل، محتاج بس بيانات المحل عشان تبدأ.</p>' +
      '<label>اسم المحل</label><input id="su2-shop" placeholder="مثال: موبي هب — سموحة">' +
      '<div class="row"><div><label>المدينة</label><input id="su2-city" placeholder="الإسكندرية"></div>' +
      '<div><label>رقم الموبايل</label><input id="su2-phone" type="tel" placeholder="01012345678"></div></div>' +
      '<div id="su2-msg"></div>' +
      '<div style="margin-top:12px"><button class="btn" id="su2-save">حفظ وابدأ</button></div></div>' +
      '<footer>تصميم&amp;تطوير <b>Eng.khaled Mohammed</b><br><b>CODE.X © 2026</b></footer>';
  };
  MH.binds.setup = function () {
    var btn = MH.$("#su2-save");
    if (!btn) return;
    btn.onclick = function () {
      var name = MH.$("#su2-shop").value.trim();
      if (!name) { MH.msg("#su2-msg", "اكتب اسم المحل", "err"); return; }
      MH.busy(btn, true, "بيحفظ…");
      MH.shopRef().set({
        name: name,
        city: MH.$("#su2-city").value.trim(),
        phone: MH.$("#su2-phone").value.trim(),
        email: MH.user.email || "",
        active: true,
        createdAt: MH.FieldValue.serverTimestamp()
      }).then(function () {
        MH.needsSetup = false;
        MH.tab = "home";
        MH.loadShop();
      }).catch(function (e) { MH.msg("#su2-msg", MH.err(e), "err"); })
        .then(function () { MH.busy(btn, false, "حفظ وابدأ"); });
    };
  };

  /* service worker */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
/* MobiHub OS — المخزون والبيع والصيانة */
(function () {
  "use strict";
  var MH = window.MH;

  MH.stockFilter = "stock";
  MH.stockQuery = "";

  /* ================= المخزون ================= */
  MH.views.stock = function () {
    var list = MH.devices.filter(function (d) {
      var sold = d.status === "sold";
      if (MH.stockFilter === "stock" && sold) return false;
      if (MH.stockFilter === "sold" && !sold) return false;
      if (MH.stockQuery) {
        var hay = ((d.brand || "") + " " + (d.model || "") + " " + (d.imei || "")).toLowerCase();
        if (hay.indexOf(MH.stockQuery.toLowerCase()) < 0) return false;
      }
      return true;
    });
    return '' +
      '<div class="tabhead"><h2>المخزون</h2><button class="btn sm" id="st-add">➕ جهاز جديد</button></div>' +
      '<div class="search"><input id="st-q" placeholder="ابحث بالموديل أو الـIMEI" value="' + MH.esc(MH.stockQuery) + '"><span class="ic">🔍</span></div>' +
      '<div class="btns" style="margin-bottom:10px">' +
        '<button class="btn sm ' + (MH.stockFilter === "stock" ? "" : "ghost") + '" data-f="stock">في المخزون</button>' +
        '<button class="btn sm ' + (MH.stockFilter === "sold" ? "" : "ghost") + '" data-f="sold">اتباعت</button>' +
        '<button class="btn sm ' + (MH.stockFilter === "all" ? "" : "ghost") + '" data-f="all">الكل</button>' +
      '</div>' +
      (list.length ? list.map(MH.deviceRow).join("") : '<div class="empty">مفيش أجهزة هنا — اضغط «جهاز جديد»</div>') +
      '<footer>تصميم&amp;تطوير <b>Eng.khaled Mohammed</b><br><b>CODE.X © 2026</b></footer>';
  };

  MH.binds.stock = function () {
    var add = MH.$("#st-add"); if (add) add.onclick = function () { MH.addDeviceSheet(); };
    var q = MH.$("#st-q");
    if (q) {
      q.oninput = function () {
        MH.stockQuery = q.value;
        var pos = q.selectionStart;
        MH.render();
        var nq = MH.$("#st-q");
        if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
      };
    }
    MH.$$("[data-f]").forEach(function (b) {
      b.onclick = function () { MH.stockFilter = b.dataset.f; MH.render(); };
    });
    MH.$$("[data-sell]").forEach(function (b) { b.onclick = function () { MH.sellSheet(b.dataset.sell); }; });
    MH.$$("[data-offer]").forEach(function (b) { b.onclick = function () { MH.offerSheet(b.dataset.offer); }; });
    MH.$$("[data-del]").forEach(function (b) { b.onclick = function () { MH.deleteDevice(b.dataset.del); }; });
  };

  MH.deviceById = function (id) {
    for (var i = 0; i < MH.devices.length; i++) if (MH.devices[i].id === id) return MH.devices[i];
    return null;
  };

  /* ---------- إضافة جهاز ---------- */
  MH.addDeviceSheet = function () {
    MH.openSheet("جهاز جديد", '' +
      '<div class="row"><div><label>الماركة</label><input id="dv-brand" placeholder="Samsung / iPhone"></div>' +
      '<div><label>الموديل</label><input id="dv-model" placeholder="A15 / 13 Pro"></div></div>' +
      '<label>IMEI / السيريال</label><input id="dv-imei" inputmode="numeric" placeholder="15 رقم">' +
      '<div class="row"><div><label>سعر الشراء</label><input id="dv-buy" type="number" inputmode="numeric" placeholder="0"></div>' +
      '<div><label>سعر البيع</label><input id="dv-sell" type="number" inputmode="numeric" placeholder="0"></div></div>' +
      '<label>الحالة</label><select id="dv-cond"><option value="new">جديد</option><option value="used">مستعمل</option></select>' +
      '<label><input type="checkbox" id="dv-publish" style="width:auto;margin-left:6px"> أعرضه في البورصة فورًا</label>' +
      '<div id="dv-msg"></div>' +
      '<div style="margin-top:12px"><button class="btn" id="dv-save">حفظ الجهاز</button></div>');

    MH.$("#dv-save").onclick = function () {
      var btn = this;
      var d = {
        brand: MH.$("#dv-brand").value.trim(),
        model: MH.$("#dv-model").value.trim(),
        imei: MH.$("#dv-imei").value.trim(),
        buyPrice: Number(MH.$("#dv-buy").value || 0),
        sellPrice: Number(MH.$("#dv-sell").value || 0),
        condition: MH.$("#dv-cond").value,
        status: "in_stock",
        createdAt: MH.FieldValue.serverTimestamp()
      };
      if (!d.model) { MH.msg("#dv-msg", "اكتب موديل الجهاز", "err"); return; }
      MH.busy(btn, true, "بيحفظ…");
      MH.devicesRef().add(d).then(function (ref) {
        var publish = MH.$("#dv-publish") && MH.$("#dv-publish").checked;
        if (publish) return MH.publishOffer(ref.id, d);
      }).then(function () {
        MH.closeSheet();
        MH.loadDevices();
      }).catch(function (e) {
        MH.msg("#dv-msg", MH.err(e), "err");
      }).then(function () { MH.busy(btn, false, "حفظ الجهاز"); });
    };
  };

  /* ---------- بيع ---------- */
  MH.sellSheet = function (id) {
    var d = MH.deviceById(id);
    if (!d) return;
    MH.openSheet("بيع " + (d.brand || "") + " " + (d.model || ""), '' +
      '<div class="badge-line">سعر الشراء: ' + MH.money(d.buyPrice) + '</div>' +
      '<label>سعر البيع النهائي</label><input id="sl-price" type="number" inputmode="numeric" value="' + (d.sellPrice || "") + '">' +
      '<div class="msg info" id="sl-profit">—</div>' +
      '<div id="sl-msg"></div>' +
      '<div style="margin-top:8px"><button class="btn green" id="sl-save">تأكيد البيع</button></div>');

    var upd = function () {
      var p = Number(MH.$("#sl-price").value || 0) - Number(d.buyPrice || 0);
      MH.$("#sl-profit").textContent = "صافي الربح: " + MH.money(p);
    };
    MH.$("#sl-price").oninput = upd; upd();

    MH.$("#sl-save").onclick = function () {
      var btn = this;
      var soldPrice = Number(MH.$("#sl-price").value || 0);
      if (!soldPrice) { MH.msg("#sl-msg", "اكتب سعر البيع", "err"); return; }
      MH.busy(btn, true, "بيسجل…");
      MH.devicesRef().doc(id).update({
        status: "sold",
        soldPrice: soldPrice,
        profit: soldPrice - Number(d.buyPrice || 0),
        soldAt: MH.FieldValue.serverTimestamp()
      }).then(function () {
        if (d.offerId) {
          MH.db.collection("offers").doc(d.offerId).update({ active: false }).catch(function () {});
        }
        MH.closeSheet();
        MH.loadDevices();
      }).catch(function (e) { MH.msg("#sl-msg", MH.err(e), "err"); })
        .then(function () { MH.busy(btn, false, "تأكيد البيع"); });
    };
  };

  /* ---------- حذف ---------- */
  MH.deleteDevice = function (id) {
    var d = MH.deviceById(id);
    if (!d) return;
    if (!confirm("تحذف الجهاز ده نهائي؟")) return;
    MH.devicesRef().doc(id).delete().then(function () {
      if (d.offerId) MH.db.collection("offers").doc(d.offerId).delete().catch(function () {});
      MH.loadDevices();
    }).catch(function (e) { alert(MH.err(e)); });
  };

  /* ---------- عرض في البورصة ---------- */
  MH.offerSheet = function (id) {
    var d = MH.deviceById(id);
    if (!d) return;
    MH.openSheet("اعرض في البورصة", '' +
      '<div class="badge-line">اللي هيتعرض: الماركة والموديل والحالة والسعر — <b>سعر الشراء مش بيتعرض</b>.</div>' +
      '<div class="row"><div><label>السعر المعروض</label><input id="of-price" type="number" value="' + (d.sellPrice || "") + '"></div>' +
      '<div><label>آخر ٤ أرقام IMEI (اختياري)</label><input id="of-imei" maxlength="4" value="' + MH.esc(String(d.imei || "").slice(-4)) + '"></div></div>' +
      '<label>ملاحظة للتجار (اختياري)</label><textarea id="of-note" placeholder="مثال: جديد متبرشم، ضمان الوكيل"></textarea>' +
      '<div id="of-msg"></div>' +
      '<div style="margin-top:10px"><button class="btn" id="of-save">نشر العرض</button></div>');

    MH.$("#of-save").onclick = function () {
      var btn = this;
      var price = Number(MH.$("#of-price").value || 0);
      if (!price) { MH.msg("#of-msg", "اكتب سعر العرض", "err"); return; }
      MH.busy(btn, true, "بينشر…");
      MH.publishOffer(id, {
        brand: d.brand, model: d.model, condition: d.condition, price: price,
        imeiLast4: MH.$("#of-imei").value.trim(), note: MH.$("#of-note").value.trim()
      }).then(function () {
        MH.closeSheet(); MH.loadDevices();
      }).catch(function (e) { MH.msg("#of-msg", MH.err(e), "err"); })
        .then(function () { MH.busy(btn, false, "نشر العرض"); });
    };
  };

  MH.publishOffer = function (deviceId, d) {
    var ref = MH.db.collection("offers").doc(deviceId);
    var data = {
      shopId: MH.user.uid,
      shopName: (MH.shop && MH.shop.name) || "",
      city: (MH.shop && MH.shop.city) || "",
      phone: (MH.shop && MH.shop.phone) || "",
      brand: d.brand || "",
      model: d.model || "",
      condition: d.condition || "new",
      price: Number(d.price || d.sellPrice || 0),
      imeiLast4: d.imeiLast4 || "",
      note: d.note || "",
      active: true,
      updatedAt: MH.FieldValue.serverTimestamp()
    };
    return ref.set(data, { merge: true }).then(function () {
      return MH.devicesRef().doc(deviceId).update({ offerId: deviceId, offerPrice: data.price });
    });
  };

  /* ================= الصيانة ================= */
  var TSTAT = {
    received: { label: "تم الاستلام", cls: "live" },
    repairing: { label: "تحت الإصلاح", cls: "used" },
    ready: { label: "جاهز للتسليم", cls: "new" },
    delivered: { label: "تم التسليم", cls: "sold" }
  };
  MH.TSTAT = TSTAT;

  MH.views.tickets = function () {
    var list = MH.tickets;
    return '' +
      '<div class="tabhead"><h2>الصيانة</h2><button class="btn sm" id="tk-add">➕ تذكرة جديدة</button></div>' +
      (list.length ? list.map(function (t) {
        var st = TSTAT[t.status] || TSTAT.received;
        return '<div class="item"><div class="top"><div><div class="name">' + MH.esc(t.customer || "") + '</div>' +
          '<div class="sub">' + MH.esc(t.device || "") + ' — ' + MH.esc(t.problem || "") + '</div></div>' +
          '<span class="pill ' + st.cls + '">' + st.label + '</span></div>' +
          '<div class="meta"><span>📞 ' + MH.esc(t.phone || "—") + '</span><span>التكلفة: ' + MH.money(t.cost) + '</span>' +
          (t.createdAt && t.createdAt.toDate ? '<span>' + t.createdAt.toDate().toLocaleDateString("ar-EG") + '</span>' : "") + '</div>' +
          '<div class="btns" style="margin-top:10px">' +
            '<button class="btn sm ghost" data-tst="' + t.id + '">تغيير الحالة</button>' +
            '<button class="btn sm green" data-twa="' + t.id + '">واتساب للعميل</button>' +
            '<button class="btn sm red" data-tdel="' + t.id + '">حذف</button>' +
          '</div></div>';
      }).join("") : '<div class="empty">مفيش تذاكر صيانة لسه</div>') +
      '<footer>تصميم&amp;تطوير <b>Eng.khaled Mohammed</b><br><b>CODE.X © 2026</b></footer>';
  };

  MH.binds.tickets = function () {
    var add = MH.$("#tk-add"); if (add) add.onclick = function () { MH.ticketSheet(); };
    MH.$$("[data-tst]").forEach(function (b) {
      b.onclick = function () { MH.ticketStatusSheet(b.dataset.tst); };
    });
    MH.$$("[data-twa]").forEach(function (b) {
      b.onclick = function () {
        var t = ticketById(b.dataset.twa); if (!t) return;
        var st = (TSTAT[t.status] || TSTAT.received).label;
        var text = "أهلاً " + (t.customer || "") + "، بخصوص " + (t.device || "جهازك") + " في " +
          ((MH.shop && MH.shop.name) || "") + ": الحالة الآن «" + st + "».";
        window.open(MH.wa(t.phone, text), "_blank");
      };
    });
    MH.$$("[data-tdel]").forEach(function (b) {
      b.onclick = function () {
        if (!confirm("تحذف التذكرة؟")) return;
        MH.ticketsRef().doc(b.dataset.tdel).delete().then(function () { MH.loadTickets(); });
      };
    });
  };

  function ticketById(id) {
    for (var i = 0; i < MH.tickets.length; i++) if (MH.tickets[i].id === id) return MH.tickets[i];
    return null;
  }

  MH.ticketSheet = function () {
    MH.openSheet("تذكرة صيانة", '' +
      '<div class="row"><div><label>اسم العميل</label><input id="tk-name" placeholder="اسم العميل"></div>' +
      '<div><label>رقم الموبايل</label><input id="tk-phone" type="tel" placeholder="01012345678"></div></div>' +
      '<label>الجهاز</label><input id="tk-device" placeholder="Samsung A15">' +
      '<label>العطل / الحالة</label><textarea id="tk-problem" placeholder="مثال: شاشة مكسورة"></textarea>' +
      '<div class="row"><div><label>التكلفة التقديرية</label><input id="tk-cost" type="number" placeholder="0"></div>' +
      '<div><label>الحالة</label><select id="tk-status"><option value="received">تم الاستلام</option>' +
      '<option value="repairing">تحت الإصلاح</option><option value="ready">جاهز للتسليم</option></select></div></div>' +
      '<div id="tk-msg"></div>' +
      '<div style="margin-top:12px"><button class="btn" id="tk-save">حفظ التذكرة</button></div>');

    MH.$("#tk-save").onclick = function () {
      var btn = this;
      var t = {
        customer: MH.$("#tk-name").value.trim(),
        phone: MH.$("#tk-phone").value.trim(),
        device: MH.$("#tk-device").value.trim(),
        problem: MH.$("#tk-problem").value.trim(),
        cost: Number(MH.$("#tk-cost").value || 0),
        status: MH.$("#tk-status").value,
        createdAt: MH.FieldValue.serverTimestamp()
      };
      if (!t.customer || !t.device) { MH.msg("#tk-msg", "اسم العميل والجهاز مطلوبين", "err"); return; }
      MH.busy(btn, true, "بيحفظ…");
      MH.ticketsRef().add(t).then(function () { MH.closeSheet(); MH.loadTickets(); })
        .catch(function (e) { MH.msg("#tk-msg", MH.err(e), "err"); })
        .then(function () { MH.busy(btn, false, "حفظ التذكرة"); });
    };
  };

  MH.ticketStatusSheet = function (id) {
    var t = ticketById(id); if (!t) return;
    var html = '<div class="btns" style="flex-direction:column">';
    Object.keys(TSTAT).forEach(function (k) {
      html += '<button class="btn ' + (t.status === k ? "" : "ghost") + '" data-set="' + k + '">' + TSTAT[k].label + "</button>";
    });
    html += "</div>";
    MH.openSheet("حالة التذكرة", html);
    MH.$$("[data-set]").forEach(function (b) {
      b.onclick = function () {
        MH.ticketsRef().doc(id).update({ status: b.dataset.set, updatedAt: MH.FieldValue.serverTimestamp() })
          .then(function () { MH.closeSheet(); MH.loadTickets(); })
          .catch(function (e) { alert(MH.err(e)); });
      };
    });
  };
})();
/* MobiHub OS — البورصة ولوحة تحكم المالك */
(function () {
  "use strict";
  var MH = window.MH;

  MH.offers = [];
  MH.offerQuery = "";
  MH.offerScope = "all"; // all | others | mine

  /* ================= البورصة ================= */
  MH.loadOffers = function () {
    return MH.db.collection("offers").orderBy("updatedAt", "desc").limit(200).get().then(function (q) {
      MH.offers = q.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; })
        .filter(function (o) { return o.active !== false; });
      if (MH.tab === "market") MH.render();
    }).catch(function () {});
  };

  MH.views.market = function () {
    var list = MH.offers.filter(function (o) {
      if (MH.offerScope === "mine" && o.shopId !== MH.user.uid) return false;
      if (MH.offerScope === "others" && o.shopId === MH.user.uid) return false;
      if (MH.offerQuery) {
        var hay = ((o.brand || "") + " " + (o.model || "") + " " + (o.shopName || "") + " " + (o.city || "")).toLowerCase();
        if (hay.indexOf(MH.offerQuery.toLowerCase()) < 0) return false;
      }
      return true;
    });
    return '' +
      '<div class="tabhead"><h2>بورصة التجار</h2><button class="btn sm ghost" id="mk-refresh">تحديث</button></div>' +
      '<div class="search"><input id="mk-q" placeholder="ابحث: موديل، ماركة، محل، مدينة" value="' + MH.esc(MH.offerQuery) + '"><span class="ic">🔍</span></div>' +
      '<div class="btns" style="margin-bottom:10px">' +
        '<button class="btn sm ' + (MH.offerScope === "all" ? "" : "ghost") + '" data-sc="all">الكل</button>' +
        '<button class="btn sm ' + (MH.offerScope === "others" ? "" : "ghost") + '" data-sc="others">عروض محلات تانية</button>' +
        '<button class="btn sm ' + (MH.offerScope === "mine" ? "" : "ghost") + '" data-sc="mine">عروضي</button>' +
      '</div>' +
      (list.length ? list.map(function (o) {
        var mine = o.shopId === MH.user.uid;
        return '<div class="item"><div class="top"><div><div class="name">' + MH.esc(o.brand || "") + " " + MH.esc(o.model || "") + '</div>' +
          '<div class="sub">' + MH.esc(o.shopName || "محل") + (o.city ? " — " + MH.esc(o.city) : "") + '</div></div>' +
          '<div style="text-align:left"><div class="price">' + MH.money(o.price) + '</div>' +
          '<span class="pill ' + (o.condition === "used" ? "used" : "new") + '">' + (o.condition === "used" ? "مستعمل" : "جديد") + '</span></div></div>' +
          (o.note ? '<div class="badge-line">' + MH.esc(o.note) + '</div>' : "") +
          '<div class="meta">' + (o.imeiLast4 ? '<span>IMEI …' + MH.esc(o.imeiLast4) + '</span>' : "") + (mine ? '<span class="pill live">عرضي</span>' : "") + '</div>' +
          (mine ? '<div class="btns" style="margin-top:10px"><button class="btn sm ghost" data-unp="' + o.id + '">إلغاء العرض</button></div>' :
            '<div class="btns" style="margin-top:10px">' +
              '<button class="btn sm green" data-wa="' + o.id + '">واتساب</button>' +
              '<button class="btn sm" data-req="' + o.id + '">اطلب الجهاز</button></div>') +
          '</div>';
      }).join("") : '<div class="empty">مفيش عروض مطابقة دلوقتي</div>') +
      '<footer>تصميم&amp;تطوير <b>Eng.khaled Mohammed</b><br><b>CODE.X © 2026</b></footer>';
  };

  MH.binds.market = function () {
    var r = MH.$("#mk-refresh"); if (r) r.onclick = function () { MH.loadOffers(); };
    var q = MH.$("#mk-q");
    if (q) q.oninput = function () {
      MH.offerQuery = q.value;
      var pos = q.selectionStart;
      MH.render();
      var nq = MH.$("#mk-q");
      if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
    };
    MH.$$("[data-sc]").forEach(function (b) { b.onclick = function () { MH.offerScope = b.dataset.sc; MH.render(); }; });
    MH.$$("[data-wa]").forEach(function (b) {
      b.onclick = function () {
        var o = offerById(b.dataset.wa); if (!o) return;
        window.open(MH.wa(o.phone, "أهلاً " + (o.shopName || "") + "، شفت عرض " + (o.brand || "") + " " + (o.model || "") +
          " بـ" + MH.money(o.price) + " على MobiHub. متاح؟"), "_blank");
      };
    });
    MH.$$("[data-req]").forEach(function (b) { b.onclick = function () { MH.requestOffer(b.dataset.req); }; });
    MH.$$("[data-unp]").forEach(function (b) {
      b.onclick = function () {
        if (!confirm("تلغي عرض الجهاز في البورصة؟")) return;
        MH.db.collection("offers").doc(b.dataset.unp).update({ active: false }).then(function () { MH.loadOffers(); });
      };
    });
  };

  function offerById(id) {
    for (var i = 0; i < MH.offers.length; i++) if (MH.offers[i].id === id) return MH.offers[i];
    return null;
  }

  MH.requestOffer = function (id) {
    var o = offerById(id); if (!o) return;
    MH.openSheet("طلب الجهاز", '' +
      '<div class="badge-line">' + MH.esc(o.brand || "") + " " + MH.esc(o.model || "") + " — " + MH.money(o.price) + " — " + MH.esc(o.shopName || "") + '</div>' +
      '<label>رسالتك للتاجر</label><textarea id="rq-msg">أهلاً، عايز أطلب ' + MH.esc(o.brand || "") + " " + MH.esc(o.model || "") + ' المعروض بـ' + MH.money(o.price) + '. متاح؟</textarea>' +
      '<div id="rq-res"></div>' +
      '<div style="margin-top:10px"><button class="btn" id="rq-send">إرسال الطلب + واتساب</button></div>');
    MH.$("#rq-send").onclick = function () {
      var btn = this;
      var msg = MH.$("#rq-msg").value;
      MH.busy(btn, true, "بيبعت…");
      MH.db.collection("requests").add({
        offerId: id,
        toShopId: o.shopId,
        toShopName: o.shopName || "",
        fromShopId: MH.user.uid,
        fromShopName: (MH.shop && MH.shop.name) || "",
        fromPhone: (MH.shop && MH.shop.phone) || "",
        brand: o.brand || "", model: o.model || "", price: Number(o.price || 0),
        message: msg,
        createdAt: MH.FieldValue.serverTimestamp()
      }).then(function () {
        MH.closeSheet();
        window.open(MH.wa(o.phone, msg), "_blank");
      }).catch(function (e) {
        MH.msg("#rq-res", MH.err(e), "err");
      }).then(function () { MH.busy(btn, false, "إرسال الطلب + واتساب"); });
    };
  };

  /* ================= لوحة تحكم المالك ================= */
  MH.adminShops = null;
  MH.adminErr = "";

  MH.views.admin = function () {
    if (MH.adminShops === null) { loadShops(); }
    var shops = MH.adminShops || [];
    var active = shops.filter(function (s) { return s.active !== false; }).length;
    var devices = shops.reduce(function (a, s) { return a + Number(s.deviceCount || 0); }, 0);
    return '' +
      '<div class="tabhead"><h2>لوحة تحكم المالك</h2><button class="btn sm ghost" id="ad-back">رجوع</button></div>' +
      (MH.adminErr ? '<div class="msg err">' + MH.esc(MH.adminErr) + '</div>' : "") +
      '<div class="stats">' +
        '<div class="stat"><div class="k">إجمالي المحلات</div><div class="v blue">' + MH.num(shops.length) + '</div></div>' +
        '<div class="stat"><div class="k">محلات نشطة</div><div class="v green">' + MH.num(active) + '</div></div>' +
        '<div class="stat"><div class="k">إجمالي الأجهزة</div><div class="v">' + MH.num(devices) + '</div></div>' +
        '<div class="stat"><div class="k">عروض في البورصة</div><div class="v">' + MH.num(MH.offers.length) + '</div></div>' +
      '</div>' +
      '<div class="card"><h3>المحلات</h3>' +
        (shops.length ? shops.map(function (s) {
          return '<div class="item"><div class="top"><div><div class="name">' + MH.esc(s.name || "—") + '</div>' +
            '<div class="sub">' + MH.esc(s.city || "") + ' — ' + MH.esc(s.phone || "") + '</div>' +
            '<div class="sub">' + MH.esc(s.email || "") + '</div></div>' +
            '<span class="pill ' + (s.active === false ? "off" : "live") + '">' + (s.active === false ? "موقوف" : "نشط") + '</span></div>' +
            '<div class="meta"><span>أجهزة: ' + MH.num(s.deviceCount || 0) + '</span>' +
            (s.createdAt && s.createdAt.toDate ? '<span>من ' + s.createdAt.toDate().toLocaleDateString("ar-EG") + '</span>' : "") + '</div>' +
            '<div class="btns" style="margin-top:10px">' +
              '<button class="btn sm ' + (s.active === false ? "green" : "red") + '" data-tgl="' + s.id + '">' +
              (s.active === false ? "تفعيل" : "إيقاف") + '</button>' +
              '<button class="btn sm ghost" data-wa2="' + s.id + '">واتساب</button>' +
            '</div></div>';
        }).join("") : '<div class="empty">مفيش بيانات — لو ظهرلك خطأ صلاحيات يبقى القواعد لسه مش متنزّلة</div>') +
      '</div>' +
      '<footer>تصميم&amp;تطوير <b>Eng.khaled Mohammed</b><br><b>CODE.X © 2026</b></footer>';
  };

  function loadShops() {
    MH.db.collection("shops").orderBy("createdAt", "desc").limit(500).get().then(function (q) {
      MH.adminShops = q.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; });
      MH.adminErr = "";
      if (MH.tab === "admin") MH.render();
    }).catch(function (e) {
      MH.adminShops = [];
      MH.adminErr = "مش قادر أقرأ المحلات: " + MH.err(e) + ". لوحة التحكم للمالك بس، ولازم قواعد Firestore تكون متنزّلة.";
      if (MH.tab === "admin") MH.render();
    });
  }

  MH.binds.admin = function () {
    var b = MH.$("#ad-back"); if (b) b.onclick = function () { MH.go("account"); };
    MH.$$("[data-tgl]").forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.dataset.tgl;
        var shop = null;
        (MH.adminShops || []).forEach(function (s) { if (s.id === id) shop = s; });
        if (!shop) return;
        var next = shop.active === false;
        MH.db.collection("shops").doc(id).update({ active: next }).then(function () {
          shop.active = next; MH.render();
        }).catch(function (e) { alert(MH.err(e)); });
      };
    });
    MH.$$("[data-wa2]").forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.dataset.wa2, shop = null;
        (MH.adminShops || []).forEach(function (s) { if (s.id === id) shop = s; });
        if (!shop) return;
        window.open(MH.wa(shop.phone, "أهلاً " + (shop.name || "") + "، بخصوص حسابك على MobiHub"), "_blank");
      };
    });
  };
})();
