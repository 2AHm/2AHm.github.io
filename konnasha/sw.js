const CACHE='konnasha-shell-21f4e67bba1f';
const ASSETS=["./", "./app.js", "./app.webmanifest", "./fonts/f01.ttf", "./fonts/f02.woff2", "./fonts/f03.woff2", "./fonts/f04.woff2", "./fonts/f05.woff2", "./fonts/f06.woff2", "./fonts/f07.woff2", "./fonts/f08.woff2", "./fonts/f09.woff2", "./fonts/f10.woff2", "./fonts/f11.woff2", "./fonts/f12.woff2", "./fonts/f13.woff2", "./fonts/f14.woff2", "./fonts/f15.woff2", "./fonts/f16.woff2", "./fonts/f17.woff2", "./fonts/f18.woff2", "./fonts/f19.woff2", "./fonts/f20.woff2", "./fonts/f21.woff2", "./fonts/f22.ttf", "./icon-192.png", "./icon-512.png", "./index.html", "./konnasha.css"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('konnasha-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const q=e.request,u=new URL(q.url), scope=new URL(self.registration.scope);
 if(q.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 e.respondWith(caches.open(CACHE).then(c=>q.mode==='navigate'?c.match('./index.html').then(x=>x||fetch(q)):c.match(q).then(x=>x||fetch(q))));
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
