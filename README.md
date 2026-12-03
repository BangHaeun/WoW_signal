# WOW SIGNAL

## 구조

```
wow-signal/
├─ backend/    # 서버 (Python, FastAPI)
└─ frontend/   # 웹 화면 (HTML/CSS/JS)
```

- **서버:** 외계어 변환·판정, 웹캠 물체 인식, LLM(Gemini) 호출. API 키는 서버에만 둠
- **웹:** 화면, 게임 진행(단계 전환·타이머), 사전, 연출
- 서버를 실행하면 웹 화면도 서버가 같이 띄워 줌 → 브라우저로 `http://localhost:8000` 접속

## 서버 ↔ 웹 소통

| 상황 | 방향 | 방식 |
|---|---|---|
| 사용자가 외계어 문장을 보냄 | 웹 → 서버 → 웹 | HTTP 요청/응답 (`POST /api/judge`) 문장을 보내면 판정 결과와 외계인 대답을 돌려받음 |
| 웹캠으로 물체가 인식됨 | 서버 → 웹 | WebSocket (`/ws/events`) 카메라는 서버가 열고 인식만 함. 인식되면 서버가 웹에 알림 → 웹은 외계인 들여다보기 영상 재생 |

- 내 카메라 화면은 웹에 띄우지 않음. 웹은 "지금 화면에 보여주세요" 안내만 계속 표시
- 주고받는 데이터의 세부 형식은 언어 규칙·미션 확정 후 정함

## 실행

```bash
pip install -r backend/requirements.txt
cd backend
uvicorn main:app --reload --port 8000
```

## 협업

- 서버는 `backend/`, 웹은 `frontend/`만 작업
- API 키가 들어가는 `.env`는 커밋하지 않음
