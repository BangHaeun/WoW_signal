# WOW! SIGNAL 웹 화면

## 서버 없이 확인
frontend/ 에서 `python -m http.server 8000` → http://localhost:8000/?mock&fast
- `mock`: 가짜 판정. '물체 인식' 화면에서 숫자 1~4 = 우주선(UFO)·외계인(alien)·알(egg)·조개(shell) 인식 (서버 알림 흉내)
- `my-cam`: '내 영상'용으로 브라우저 웹캠을 엶 (카메라는 원래 서버가 열므로 같은 카메라면 충돌 가능)
- 2분할 화면에서 `h`: 손하트 영상 재생
- `fast`: 타이머 단축
- `no-tutorial`: 채팅 시작 시 튜토리얼 건너뛰기 (리허설용)
- Shift+Esc: 처음부터

## 영상
`videos/` 폴더에 아래 파일명으로 넣으면 자동 재생됩니다 (음소거 재생, 없으면 "[영상 자리]" 문구). 매핑은 js/config.js
| 파일 | 언제 |
|---|---|
| intro.mp4 | 채팅 시작(연결 확인) |
| stare.mp4 | 채팅 입력 대기 중 반복 + 물체 인식 화면 우측 하단 외계인 캠 반복 |
| scratch.mp4 / surprise.mp4 / reaction.mp4 | 외계어 아님 / 일부 맞음 / 모두 맞음 |
| object_ufo.mp4 · object_alien.mp4 · object_egg.mp4 · object_shell.mp4 | 물체 인식 완료 후 채팅으로 돌아오면 해당 물체 반응 (backend 라벨 UFO·alien·egg·shell) |
| heart.mp4 | 2분할 화면에서 손하트 인식 시 |

## 인식 방식 (backend 연동)
- 물체: '물체 인식' 화면을 연 동안 웹캠 프레임을 1초마다 `POST /api/recognize` 로 전송, 같은 물체 3회 연속이면 확정 → 인식 완료 표시 → 채팅 복귀 → 물체별 영상 → 외계어 대답
- 손하트: 2분할 화면을 연 동안 0.7초마다 `POST /api/heart` 로 프레임 전송, `{"heart":true}` 가 2회 연속이면 heart.mp4 재생 (재생 후 5초 쿨다운). backend/references/heart/ 에 손하트 참조 사진이 있어야 인식됨

## 서버 담당자용 API 약속 (제안)

`POST /api/judge` `{"text":"우룬뇨룡 친구"}`
```json
{"result":"partial","words":[{"text":"우룬뇨룡","correct":true},{"text":"친구","correct":false}],"reply":"..."}
```
- result: `korean` | `all_correct` | `partial` | `all_wrong`
- reply: 외계어 문자열. korean, all_wrong 이면 null

`POST /api/translate` `{"text":"안녕"}` → `{"alien":"우룬뇨룡"}`  (변환기 화면)

`POST /api/decode` `{"text":"100년 뒤 ..."}` → `{"success":true}`  (최종 채점. 없으면 웹의 키워드 채점 사용)

`WS /ws/events` 서버 → 웹 (카메라는 서버가 열고 실시간 인식. 하트는 `{"type":"gesture","gesture":"heart"}`): `{"type":"object_detected","object":"egg","alien":"우룰"}` (alien 생략 시 js/config.js 의 objects 표 사용)
- 웹은 '물체 인식' 화면을 연 동안에만 object_detected 에 반응: 안내 문구 → 들여다보는 영상 → 물체 영상 → 외계어 대답
- object: `UFO` | `alien` | `egg` | `shell`
- `confidence`(0~1 또는 0~100, 선택): 있으면 물체 인식 완료 화면에 `96%` 로 표시, 없으면 생략. `POST /api/recognize` 응답의 `confidence` 도 동일하게 사용
- 인식이 확정되면 웹은 웹캠 화면에 '인식 완료'(라벨·알림·외계인 카드)를 `CONFIG.recognizedHoldMs`(기본 2.2초) 동안 보여준 뒤 채팅으로 돌아가 영상 → 대답 순으로 진행
- 튜토리얼: 채팅 시작 후 외계인 인사 직후에 표시되며 그동안 5분 타이머는 멈춰 있음. 문구는 js/config.js 의 `tutorial`

## 화면 띄우기 (backend/main.py, API 라우트 아래에)
```python
from pathlib import Path
from fastapi.staticfiles import StaticFiles
app.mount("/", StaticFiles(directory=Path(__file__).parent.parent / "frontend", html=True))
```
