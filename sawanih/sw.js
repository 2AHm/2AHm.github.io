const CACHE='sawanih-shell-6d147e51815f';
const ASSETS=["./", "./app.js", "./app.webmanifest", "./fonts/Amiri-Regular.ttf", "./fonts/f01.ttf", "./fonts/f02.woff2", "./fonts/f03.woff2", "./fonts/f04.woff2", "./fonts/f05.woff2", "./fonts/f06.woff2", "./fonts/f07.woff2", "./fonts/f08.woff2", "./fonts/f09.woff2", "./fonts/f10.woff2", "./fonts/f11.woff2", "./fonts/f12.woff2", "./fonts/f13.woff2", "./fonts/f14.woff2", "./fonts/f15.woff2", "./fonts/f16.woff2", "./fonts/f17.woff2", "./fonts/f18.woff2", "./fonts/f19.woff2", "./fonts/f20.woff2", "./fonts/f21.woff2", "./fonts/f22.ttf", "./harfbuzz.wasm", "./hb.js", "./icon-192.png", "./icon-512.png", "./index.html", "./sawanih.css", "./sync.js", "./firebase-config.js", "./firebase-sync.js", "./vendor/firebase-app-compat.js", "./vendor/firebase-auth-compat.js", "./vendor/firebase-firestore-compat.js"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sawanih-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()).then(()=>self.clients.matchAll({type:'window',includeUncontrolled:true})).then(cs=>{cs.forEach(c=>{try{c.postMessage({type:'sawanih-sw-updated',cache:CACHE});}catch(_){}});})));
self.addEventListener('fetch',e=>{
 const q=e.request,u=new URL(q.url), scope=new URL(self.registration.scope);
 if(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 /* مشاركة من تطبيق تاني (share target) */
 if(q.method==='POST'&&u.pathname===scope.pathname+'share'){
  e.respondWith((async()=>{
   let t='';
   try{const f=await q.formData();t=[f.get('title')||'',f.get('text')||'',f.get('url')||''].filter(Boolean).join('\n');}catch(_){}
   try{const c=await caches.open(CACHE);await c.put('./__shared',new Response(t,{headers:{'Content-Type':'text/plain; charset=utf-8'}}));}catch(_){}
   const to=new URL('./',scope);to.hash='new=1&shared=1';
   return Response.redirect(to.href,303);
  })());
  return;
 }
 /* قراءة المشاركة مرة واحدة */
 if(u.pathname===scope.pathname+'__shared'){
  e.respondWith((async()=>{
   const c=await caches.open(CACHE);const r=await c.match('./__shared');
   if(!r)return new Response('',{status:404});
   await c.delete('./__shared');return r;
  })());
  return;
 }
 if(q.method!=='GET')return;
 if(q.mode==='navigate'){
  /* تحديث إجباري: الصفحة اللي جاية بـ?r= بتتجاب من الشبكة على طول، مفيش كاش */
  if(u.search.indexOf('r=')>-1){e.respondWith(fetch(q,{cache:'no-store'}).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html')).then(m=>m||fetch(q))));return;}
  /* الصفحة: الشبكة الأول (النسخة الجديدة توصل لوحدها)، والكاش بديل */
  e.respondWith((async()=>{
   let fresh=null;
   try{fresh=await Promise.race([fetch(q,{cache:'no-store'}),new Promise(r=>setTimeout(()=>r(null),2500))]);}catch(_){}
   const c=await caches.open(CACHE);
   if(fresh&&fresh.ok){try{c.put('./index.html',fresh.clone());}catch(_){}return fresh;}
   const m=await c.match('./index.html');
   return m||fetch(q);
  })());
  return;
 }
 e.respondWith(caches.open(CACHE).then(c=>c.match(q).then(x=>x||fetch(q))));
});
self.addEventListener('notificationclick',e=>{
 const n=e.notification,d=n.data||{};
 if(n.tag.startsWith('konnasha-remind-')){
  const u=new URL('./',self.registration.scope);u.hash='new=1';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async list=>{
   const c=list.find(x=>x.url.startsWith(self.registration.scope));
   if(c){try{c.postMessage({type:'konnasha-new'});}catch(_){}
    try{await c.focus();}catch(_){}
    return;}
   try{return await self.clients.openWindow(u.href);}catch(_){return;}
  }));
  return;
 }
 if(!n.tag.startsWith('konnasha-note-'))return;
 if(e.action==='unpin'){n.close();return;}
 const u=new URL('./',self.registration.scope);if(d.id)u.hash='note='+encodeURIComponent(d.id);
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
  const c=list.find(x=>x.url.startsWith(self.registration.scope));
  if(c){c.postMessage({type:'konnasha-open',id:d.id});return c.focus();}
  return self.clients.openWindow(u.href);
 }));
});
