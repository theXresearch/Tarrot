// X Share: 상위 폴더(타로 앱) 서비스워커가 이 앱 요청을 가로채지 않도록 하는 빈 워커
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
