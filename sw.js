/* رفيق — service worker
   القاعدة: الصفحة بتتقدم من الكاش على طول، عشان الفتح يبقى فوري ومفيش تحميل
   تاني لكل حاجة في كل مرة. النسخة الجديدة بتوصل لوحدها لما المتصفح يلاقي
   الـ sw.js اتغير: بيعمل كاش جديد باسم البيلد الجديد ويجهّز فيه الصفحة.
   الملفات التقيلة (النص، التفسير، رياض، الاقتباسات، الخطوط) ليها كاش ثابت
   مش بيتمسح مع كل بيلد، وبتتحدث في الخلفية بهدوء. */
const CACHE = 'rafiq-ecf9af50';
const DATA = 'rafiq-data'; /* ثابت: المحتوى بيتحدّث ملف ملف، مش بكاش جديد */
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './icon-180.png'];
/* نص المصحف وبنك الاقتباسات محتاجينهم من أول فتحة، فبنحفظهم مع التثبيت.
   التفسير ورياض بيتحفظوا أول ما يتفتحوا (في isData تحت). */
const BOOT_DATA = ['./data/banks.js', './data/quran.js'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    Promise.all([
      caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))),
      caches.open(DATA).then((c) => c.addAll(BOOT_DATA.map((u) => new Request(u))))
    ]).catch(() => {})
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => /^rafiq-(?:data-)?[0-9a-f]{8}$/.test(k) && k !== CACHE && k !== DATA)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then((cs) => { cs.forEach((c) => { try { c.postMessage({ type: 'rafiq-sw-updated', cache: CACHE }); } catch (e) {} }); })
  );
});

/* الصفحة تسأل عن النسخة اللي شغالة */
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'rafiq-sw-version' && e.source) {
    try { e.source.postMessage({ type: 'rafiq-sw-version', cache: CACHE }); } catch (err) {}
  }
});

function isData(url) {
  return url.pathname.indexOf('/data/') > -1 || url.pathname.indexOf('/fonts/') > -1;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* كناشة والتطبيق الجديد /pa/ ليهم service worker بتاعهم — نسيبهم للشبكة */
  if (/^\/(sawanih|konnasha|pa)(?:\/|$)/.test(url.pathname)) return;

  /* ملف بيتنزّل (APK أو ZIP أو PDF): يتساب للشبكة زي ما هو.
     من غير السطر ده، الضغط على لينك rafiq.apk والتطبيق متثبت كان بيرجّع
     الصفحة من الكاش بدل ما الملف يتنزّل. */
  if (req.mode === 'navigate' && /\.(apk|zip|pdf)$/i.test(url.pathname)) return;

  /* الصفحة: الشبكة الأول (عشان النسخة الجديدة توصل من غير مسح يدوي)،
     ولو الشبكة بطّلت أو فشلت بنرجع للكاش. مهلة قصيرة عشان الفتح مايعلقش. */
  if (req.mode === 'navigate') {
    e.respondWith((function () {
      var net = new Promise(function (resolve) {
        var done = false;
        var t = setTimeout(function () { if (!done) { done = true; resolve(null); } }, 2500);
        fetch(req, { cache: 'no-store' }).then(function (res) {
          if (done) return;
          done = true; clearTimeout(t); resolve(res && res.ok ? res : null);
        }).catch(function () { if (!done) { done = true; clearTimeout(t); resolve(null); } });
      });
      return net.then(function (fresh) {
        if (fresh) {
          return caches.open(CACHE).then(function (c) {
            try { c.put('./index.html', fresh.clone()); } catch (err) {}
            return fresh;
          });
        }
        return caches.open(CACHE).then(function (c) {
          return c.match(req).then(function (m) { return m || c.match('./index.html'); }).then(function (m) {
            if (m) return m;
            return fetch(req, { cache: 'reload' });
          });
        });
      });
    })());
    return;
  }

  /* نص المصحف والتفسير والاقتباسات والخطوط: كاش ثابت على نسخة النصوص.
     مش بنعيد تحميلهم في كل فتح: اسم الكاش بيتغير بس لما الملفات نفسها تتغير.
     استثناء واحد: الطلب اللي جاي بـcache:'reload' (شاشة التنزيل وهي بتتحقق،
     وقايمة المانيفست) لازم يشوف الشبكة. من غيره نسخة قديمة في الكاش بتفضل
     تترجّع للأبد، والعداد يفضل يقول «ناقص ملف» ومفيش حاجة تصلّحه. */
  if (isData(url)) {
    const fresh = (req.cache === 'reload');
    e.respondWith(
      caches.open(DATA).then((c) => {
        const fromNet = () => fetch(req).then((res) => {
          if (res && res.ok) c.put(req, res.clone());
          return res;
        });
        if (fresh) {
          return fromNet().catch(() => c.match(req).then((m) => m || new Response('', { status: 504 })));
        }
        return c.match(req).then((m) => m || fromNet().catch(() => m || new Response('', { status: 504 })));
      })
    );
    return;
  }

  /* الباقي: كاش، ولو مفيش نجيب من الشبكة ونحفظ */
  e.respondWith(
    caches.match(req).then((m) => m || fetch(req).then((res) => {
      if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
      return res;
    }).catch(() => m))
  );
});

/* ===== التثبيت في شريط الإشعارات =====
   الإشعار نفسه بيتعمل من الصفحة (showNotification) عشان يفضل في الشريط
   بعد ما التطبيق يتقفل. هنا بنفهم بس اللي بيحصل له بعد كده:
   - دوس على الإشعار: يفتح التطبيق على الحاجة المثبتة
   - «شيل التثبيت»: يقفل الإشعار ويقول للصفحة تشيل التثبيت
   - مسح الإشعار من الشريط بإيده: بيتسجل عشان الصفحة تشيل التثبيت
     لما تتفتح تاني (مفيش صفحة مفتوحة وقت المسح، فبنكتب في IndexedDB) */
const PINDB = 'rafiq-pins';
function pinDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(PINDB, 1);
    r.onupgradeneeded = () => { try { r.result.createObjectStore('k'); } catch (e) {} };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function pinSet(key, val) {
  return pinDb().then((db) => new Promise((res, rej) => {
    const tx = db.transaction('k', 'readwrite');
    tx.objectStore('k').put(val, key);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  })).catch(() => false);
}
function pinTellAll(msg) {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((list) => { list.forEach((c) => { try { c.postMessage(msg); } catch (e) {} }); return list; })
    .catch(() => []);
}

self.addEventListener('notificationclick', (e) => {
  const n = e.notification;
  const data = n.data || {};
  const id = data.pin || '';
  if (e.action === 'unpin') {
    try { n.close(); } catch (err) {}
    e.waitUntil((id ? pinSet('off:' + id, Date.now()) : Promise.resolve())
      .then(() => pinTellAll({ type: 'pin-off', id })));
    return;
  }
  try { n.close(); } catch (err) {}
  e.waitUntil(pinTellAll({ type: 'pin-open', id }).then((list) => {
    for (const c of list) { if (c && typeof c.focus === 'function') { try { return c.focus(); } catch (err) {} } }
    if (self.clients.openWindow) return self.clients.openWindow('./?pin=' + encodeURIComponent(id));
    return null;
  }));
});

self.addEventListener('notificationclose', (e) => {
  const id = (e.notification && e.notification.data && e.notification.data.pin) || '';
  if (id) e.waitUntil(pinSet('off:' + id, Date.now()));
});
