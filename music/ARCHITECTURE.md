# X Music 구조와 원칙

| 파일 | 맡은 일 |
| --- | --- |
| store.js, store-worker.js | DB와 음악 파일. 재연결, 옛 형식 변환 |
| media.js, tags.js | 형식 판별, 태그, 구간 추출 |
| player.js | 재생, 잠금 화면, 멈춤 처리(`trouble` 한 곳) |
| ui.js, base.js, import.js, main.js | 화면, 가져오기, 시작 |
| ai.js, ai-worker.js | 분류, 말로 찾기, 정리함, 백업 |

1. 곡은 파일형 Blob으로 저장한다. 곡 전체를 메모리에 올리지 않는다(1.1~1.5 장애의 원인).
2. iOS는 저장소 연결을 언제든 끊는다. 모든 접근은 `DB.run`을 거친다.
3. 파일 이름과 표시 길이를 믿지 않는다. 내용으로 판단한다.
4. 사용자 데이터를 바꿀 때는 새것을 원본과 대조한 뒤에만 옛것을 지운다.
5. 새 기능은 검증된 오픈소스부터 찾는다: Mediabunny(MPL-2.0, 변환·추출), music-metadata(MIT, 태그), idb(ISC), pwa-audio-player(MIT, 잠금 화면).
6. 배포 전 `python3 tests/run.py`를 돌린다. Linux WebKit은 m4a, webm을 가끔 무작위로 거부한다.
