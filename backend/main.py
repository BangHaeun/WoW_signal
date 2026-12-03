# 서버 진입점 (FastAPI)
# 실행: uvicorn main:app --reload --port 8000

from pathlib import Path

from fastapi import FastAPI, WebSocket
from fastapi.staticfiles import StaticFiles

app = FastAPI()


# 웹 → 서버: 사용자가 보낸 외계어 문장 판정
@app.post("/api/judge")
async def judge():
    # 서버: 외계어 해석 → 판정 → 외계인 대답 만들어 돌려줌
    return {}


# 서버 → 웹: 웹캠 물체 인식 알림
@app.websocket("/ws/events")
async def events(ws: WebSocket):
    await ws.accept()
    # 서버: 물체가 인식되면 여기로 웹에 알림 전송


# 웹 화면 파일 제공 (맨 마지막에 둘 것)
app.mount("/", StaticFiles(directory=Path(__file__).parent.parent / "frontend", html=True), name="web")
