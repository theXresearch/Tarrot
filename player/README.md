# X Player
받아 둔 영상을 인터넷 없이 보는 아이폰 홈 화면 앱. 영상은 폰 안(IndexedDB `xplayer`)에만 저장하고 어디로도 보내지 않는다.
- `app.js` 저장(DB) → 넣기(add) → 목록(render) → 보기(Play). 소리는 `<audio>`가, 화면은 소리 없는 `<video>`가 맡아 잠금 화면에서도 이어진다. 안 되는 파일은 `<video>` 하나로 저절로 바뀐다.
- 배포: `sw.js`의 V와 `index.html`의 `app.js?v=`를 함께 올린다.
- 시험: `LANG=C.UTF-8 PW=<playwright 경로> node tests/run.js <chromium|webkit> <영상 폴더>`. 리눅스 WebKit은 blob 영상 일부를 열지 못하므로 조각(fragmented) MP4로 시험한다 (같은 파일이 http로는 열림).
