const CACHE="tadc-v2";
const BASE=["./","index.html","worker.js","manifest.webmanifest","icon-192.png","icon-512.png"];
const LIB="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(async c=>{await c.addAll(BASE);await c.add(LIB).catch(()=>{});await self.skipWaiting()})));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
// Guarda la app y el motor de la IA; el modelo lo guarda la propia librería
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);
  if(e.request.method!=="GET"||(u.origin!==location.origin&&u.hostname!=="cdn.jsdelivr.net"))return;
  e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:u.origin===location.origin});if(hit)return hit;
    const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}))});
