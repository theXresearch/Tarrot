// Muxic: 앱 화면만 캐시한다. 음악 파일은 IndexedDB에 있으며 여기서 다루지 않는다.
// 배포할 때 V를 올리고 index.html의 ?v= 도 같은 값으로 바꾼다.
const V=71,AI="xmusic-ai1",C="xmusic-v"+V,FILES=["./",...["lang", "tags", "store", "places", "media", "base", "radio", "online", "lyrics", "drive", "player", "import", "library", "ai", "inspect", "check", "files", "home", "ui", "video", "studio", "settings", "gestures", "main"].map(n=>n+".js?v="+V),"vendor/music-metadata.js?v="+V,"store-worker.js","check-worker.js?v="+V,"listen-worker.js?v="+V,"vendor/chromaprint.js","vendor/chromaprint.wasm","ai-worker.js","ai/head.json","manifest.json","muxic-180.png","muxic-192.png","muxic-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("xmusic-")&&k!==C&&k!==AI).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const hit=async(n,r)=>{const c=await caches.open(n),m=await c.match(r);if(m)return m;const f=await fetch(r);if(f.ok)await c.put(r,f.clone()).catch(()=>{});return f};
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
// AI 모델(45MB)은 처음 쓸 때 받아 따로 보관하고 앱을 업데이트해도 지우지 않는다
if(/\/ai\/(listen\/.+|.+\.(onnx|wasm|js))$/.test(u.pathname))return e.respondWith(hit(AI,e.request));
// 첫 화면은 새 버전을 먼저 받고, 3초 안에 안 되거나 인터넷이 없으면 저장본을 쓴다
if(e.request.mode==="navigate"&&!u.pathname.endsWith("gdrive.html"))return e.respondWith((async()=>{const c=await caches.open(C),old=await c.match("./");if(!old)return fetch(e.request);try{const r=await Promise.race([fetch("./",{cache:"no-cache"}),new Promise((_,n)=>setTimeout(n,3000))]);if(r&&r.ok){await c.put("./",r.clone());return r}}catch(x){}return(await c.match("./"))||old})());
if(u.pathname.endsWith("gdrive.html"))return;
e.respondWith(hit(C,e.request))});
