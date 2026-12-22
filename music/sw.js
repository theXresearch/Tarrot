// X Music: 앱 화면만 캐시한다. 음악 파일은 IndexedDB에 있으며 여기서 다루지 않는다.
const AI="xmusic-ai1",C="xmusic-v4",FILES=["./","tags.js","app.js","ai.js","ai-worker.js","ai/head.json","manifest.json","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("xmusic-")&&k!==C&&k!==AI).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// 저장본을 먼저 보여주므로 인터넷이 없어도 열린다. 새 버전은 C 값을 올려 배포한다.
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
// AI 모델(45MB)은 처음 쓸 때 받아 따로 보관하고 앱을 업데이트해도 지우지 않는다
if(/\/ai\/.+\.(onnx|wasm|js)$/.test(u.pathname))return e.respondWith(caches.open(AI).then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(async n=>{if(n.ok)await c.put(e.request,n.clone()).catch(()=>{});return n}))));
e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request))))});
