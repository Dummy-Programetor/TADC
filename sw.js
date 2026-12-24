const CACHE="tadc-v25";
const BASE=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(async c=>{await c.addAll(BASE);await self.skipWaiting()})));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("tadc-")&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Primero internet; sin conexión usa la copia guardada
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    try{const r=await fetch(e.request,{cache:"no-cache"});if(r.ok)c.put(e.request,r.clone());return r}
    catch(x){const hit=await c.match(e.request,{ignoreSearch:true});if(hit)return hit;throw x}}))});

// Al tocar la notificación, abre la app
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>l.length?l[0].focus():self.clients.openWindow("./")))});

// Aviso enviado por el servidor (funciona con la app cerrada)
self.addEventListener("push",e=>e.waitUntil(self.registration.showNotification("TADC Assistant",{body:"Tu límite diario gratis ya se renovó. Ya puedes seguir charlando.",icon:"icon-192.png",tag:"limite"})));
