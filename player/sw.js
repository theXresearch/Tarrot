// X Player: 앱 화면만 저장해 인터넷 없이 열리게 한다. 영상은 IndexedDB에 있고 여기서 다루지 않는다.
// 배포할 때 V와 index.html의 ?v= 를 같은 값으로 올린다.
const V=6,C="xplayer-v"+V,FILES=["./",...["history","core","sub","convert","engine","play","gesture","setting","lib"].map(n=>n+".js?v="+V),"vendor/mediabunny.min.js","manifest.json","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("xplayer-")&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||u.searchParams.has("t"))return;
if(e.request.mode==="navigate")return e.respondWith((async()=>{const c=await caches.open(C),old=await c.match("./");if(!old)return fetch(e.request);try{const r=await Promise.race([fetch("./",{cache:"no-cache"}),new Promise((_,n)=>setTimeout(n,3000))]);if(r&&r.ok){await c.put("./",r.clone());return r}}catch(x){}return(await c.match("./"))||old})());
e.respondWith((async()=>{const c=await caches.open(C),m=await c.match(e.request);if(m)return m;const f=await fetch(e.request);if(f.ok&&f.status===200)await c.put(e.request,f.clone()).catch(()=>{});return f})())});
