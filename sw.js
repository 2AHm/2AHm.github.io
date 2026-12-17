/* رفيق — service worker
   القاعدة: الصفحة بتتقدم من الكاش على طول، عشان الفتح يبقى فوري ومفيش تحميل
   تاني لكل حاجة في كل مرة. النسخة الجديدة بتوصل لوحدها لما المتصفح يلاقي
   الـ sw.js اتغير: بيعمل كاش جديد باسم البيلد الجديد ويجهّز فيه الصفحة.
   الملفات التقيلة (النص، التفسير، رياض، الاقتباسات، الخطوط) ليها كاش ثابت
   مش بيتمسح مع كل بيلد، وبتتحدث في الخلفية بهدوء. */
const CACHE = 'rafiq-8ac71a0d';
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
        .filter((k) => k !== CACHE && k !== DATA)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isData(url) {
  return url.pathname.indexOf('/data/') > -1 || url.pathname.indexOf('/fonts/') > -1;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* ملف بيتنزّل (APK أو ZIP أو PDF): يتساب للشبكة زي ما هو.
     من غير السطر ده، الضغط على لينك rafiq.apk والتطبيق متثبت كان بيرجّع
     الصفحة من الكاش بدل ما الملف يتنزّل. */
  if (req.mode === 'navigate' && /\.(apk|zip|pdf)$/i.test(url.pathname)) return;

  /* الصفحة: من الكاش على طول، ولو مفيش كاش (أول مرة) من الشبكة */
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.open(CACHE).then((c) =>
        c.match(req).then((m) => m || c.match('./index.html')).then((m) => {
          if (m) return m;
          return fetch(req, { cache: 'reload' }).then((res) => {
            if (res && res.ok) c.put(req, res.clone());
            return res;
          });
        })
      ).catch(() => fetch(req))
    );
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
