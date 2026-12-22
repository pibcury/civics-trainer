// App files: network first, so updates arrive; cache when offline. Photos: cache first.
const APP="app-v3",PICS="pics-v1",FILES=["./","index.html","questions.js","images.js","app.js","manifest.json","icon-180.png"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(APP).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("app-")&&x!==APP).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);if(e.request.method!=="GET")return;
  if(u.hostname.endsWith(".wikimedia.org"))e.respondWith(caches.open(PICS).then(async c=>{const h=await c.match(e.request.url);if(h)return h;const r=await fetch(e.request);if(r.ok)c.put(e.request.url,r.clone());return r}));
  else if(u.origin===location.origin)e.respondWith(fetch(e.request,{cache:"no-cache"}).then(r=>{if(r.ok){const k=r.clone();caches.open(APP).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match("./"))));
});
