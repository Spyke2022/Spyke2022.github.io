// o jogo fica guardado no aparelho e abre sem internet; a pagina de instalacao e os instaladores vem sempre da rede
const C='candeeiro-1.2-0deb11dd',A=["jogar/", "jogar/aberturas.js", "jogar/amigos.js", "jogar/conta.js", "jogar/cripto.js", "jogar/estilo.css", "jogar/icone.png", "jogar/jogo.js", "jogar/motor.js", "jogar/tabuleiro.js", "jogar/tabuleiro2d.js", "jogar/texto-latin-ext.woff2", "jogar/texto-latin.woff2", "jogar/three.min.js", "jogar/titulo-latin-ext-i.woff2", "jogar/titulo-latin-ext.woff2", "jogar/titulo-latin-i.woff2", "jogar/titulo-latin.woff2"];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('candeeiro-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),r=new URL('jogar/',self.registration.scope);
 if(e.request.method!=='GET'||!u.href.startsWith(r.href))return;
 const k=u.pathname.endsWith('/index.html')?r.href:e.request;
 e.respondWith(caches.open(C).then(c=>c.match(k,{ignoreSearch:true})).then(x=>x||fetch(e.request)))});
