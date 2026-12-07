# WOW! SIGNAL 웹 화면

## 서버 없이 확인
frontend/ 에서 `python -m http.server 8000` → http://localhost:8000/?mock&fast
- `mock`: 가짜 판정. 입력칸 밖을 클릭한 뒤 숫자 1~5 = 돌멩이·지구·꽃·불·로켓 인식
- `fast`: 타이머 단축
- Shift+Esc: 처음부터

## 영상
`videos/` 에 idle, curious, happy, surprised, peek, stone, earth, flower, fire, rocket (.mp4)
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

`WS /ws/events` 서버 → 웹: `{"type":"object_detected","object":"stone"}`
- object: `stone` | `earth` | `flower` | `fire` | `rocket`

## 화면 띄우기 (backend/main.py, API 라우트 아래에)
```python
from pathlib import Path
from fastapi.staticfiles import StaticFiles
app.mount("/", StaticFiles(directory=Path(__file__).parent.parent / "frontend", html=True))
```
