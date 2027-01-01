# X Player
받아 둔 영상을 인터넷 없이 보는 아이폰 홈 화면 앱. 영상은 폰 안(IndexedDB `xplayer`)에만 저장하고 어디로도 보내지 않는다.

| 파일 | 하는 일 |
|---|---|
| history.js | 버전과 업데이트 기록 (앱 안 설정 → 앱 정보에 그대로 나옴) |
| core.js | 설정 기본값(DEF), 저장소, 공용 도구 |
| sub.js | 자막 SRT·VTT·SMI·ASS |
| convert.js | MKV·TS → MP4 바꿔 담기 (vendor/mediabunny, MPL-2.0) |
| engine.js | 재생 엔진: 두 재생기, 화면이 꺼질 때 소리 넘기기, 끊김 감시와 복구, 재생 기록. iPhone 규칙은 파일 맨 위에 |
| play.js | 보기 화면: 이어 보기, 다음 영상, 버튼, 잠금 화면, 비율, 돌리기 |
| gesture.js | 손짓, 두 손가락 확대 |
| setting.js | 설정 화면과 보기 중 메뉴 (GROUPS 표), 암호 |
| lib.js | 목록, 폴더, 넣기, 시작 |

- 배포: `history.js`에 새 버전을 적고 `sw.js`의 V와 `index.html`의 `?v=`를 함께 올린다.
- 시험: `LANG=C.UTF-8 PW=<playwright 경로> node tests/run.js <chromium|webkit> <영상 폴더>`. 리눅스 WebKit은 blob 영상 일부를 열지 못하므로 조각(fragmented) MP4로 시험한다 (같은 파일이 http로는 열림).
