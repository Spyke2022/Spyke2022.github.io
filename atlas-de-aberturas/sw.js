// guarda tudo no aparelho: depois da 1a abertura funciona sem internet
const C='atlas-1.1-4c06ecdd',A=["./", "apple-touch-icon.png", "icone-192.png", "icone-512.png", "icone-maskable-512.png", "index.html", "inst-latin-ext.woff2", "inst-latin.woff2", "manifest.webmanifest", "news-latin-ext-i.woff2", "news-latin-ext.woff2", "news-latin-i.woff2", "news-latin.woff2", "three.min.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('atlas-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
