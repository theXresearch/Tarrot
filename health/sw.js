const C="health-830cd8ca",M="xr-model-v1";const FILES=["./","./index.html","./zxing.min.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png","./fdb.json"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("health-")&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// 음식 인식 모델·인식 라이브러리: 한 번 받으면 앱을 업데이트해도 지우지 않고 계속 씀 (인터넷 없이 인식)
const heavy=u=>u.pathname.endsWith(".tflite")||(u.hostname==="cdn.jsdelivr.net"&&/@tensorflow|tesseract/.test(u.pathname));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET")return;
if(heavy(u)){e.respondWith(caches.open(M).then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok)c.put(e.request,n.clone());return n}))));return}
if(u.origin!==location.origin)return;
e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(n=>{const cp=n.clone();caches.open(C).then(c=>c.put(e.request,cp));return n}).catch(()=>caches.match("./index.html"))))});
