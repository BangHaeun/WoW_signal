# WOW! SIGNAL 웹 화면

## 서버 없이 확인
frontend/ 에서 `python -m http.server 8000` → http://localhost:8000/?mock&fast
- `mock`: 가짜 판정. '물체 인식' 화면에서 숫자 1~5 = 돌멩이·지구·꽃·불·로켓 인식 (서버 알림 흉내)
- `my-cam`: '내 영상'용으로 브라우저 웹캠을 엶 (카메라는 원래 서버가 열므로 같은 카메라면 충돌 가능)
- 2분할 화면에서 `h`: 하트 이스터에그
- `fast`: 타이머 단축
- Shift+Esc: 처음부터

## 영상
`videos/` : intro(채팅 시작), scratch(모를 때), surprise(일부 맞게 썼을 때), reaction(모두 맞게 썼을 때·대화 중간 리액션), stare(채팅 입력 대기 중 반복 + 물체 인식 중). intro·scratch·surprise·stare 는 이 폴더에 같이 넣어 주세요. heart, stone, earth, flower, fire, rocket 은 추후 추가 (매핑은 js/config.js)
영상은 음소거로 재생됩니다.

## 서버 담당자용 API 약속 (제안)

`POST /api/judge` `{"text":"우룬뇨룡 친구"}`
```json
{"result":"partial","words":[{"text":"우룬뇨룡","correct":true},{"text":"친구","correct":false}],"reply":"..."}
```
- result: `korean` | `all_correct` | `partial` | `all_wrong`
- reply: 외계어 문자열. korean, all_wrong 이면 null

`POST /api/translate` `{"text":"안녕"}` → `{"alien":"우룬뇨룡"}`  (변환기 화면)

`POST /api/decode` `{"text":"100년 뒤 ..."}` → `{"success":true}`  (최종 채점. 없으면 웹의 키워드 채점 사용)

`WS /ws/events` 서버 → 웹 (카메라는 서버가 열고 실시간 인식. 하트는 `{"type":"gesture","gesture":"heart"}`): `{"type":"object_detected","object":"stone","alien":"더럴모릉으르"}` (alien 생략 시 js/config.js 의 objects 표 사용)
- 웹은 '물체 인식' 화면을 연 동안에만 object_detected 에 반응: 안내 문구 → 들여다보는 영상 → 물체 영상 → 외계어 대답
- object: `stone` | `earth` | `flower` | `fire` | `rocket`

## 화면 띄우기 (backend/main.py, API 라우트 아래에)
```python
from pathlib import Path
from fastapi.staticfiles import StaticFiles
app.mount("/", StaticFiles(directory=Path(__file__).parent.parent / "frontend", html=True))
```
