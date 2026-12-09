
"""WOW SIGNAL - FastAPI 서버"""

import base64
import io
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from detector import DollDetector, get_roi
from lang import encode
from judge import judge_chat
from mission import grade_mission


BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"

detector = None

OBJECT_NAMES = {
    "UFO": "우주선",
    "alien": "외계인",
    "egg": "알",
    "shell": "조개",
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    global detector

    print("Loading object detector...")
    detector = DollDetector()
    print("Detector ready.")

    yield

    detector = None


app = FastAPI(lifespan=lifespan)


class TextRequest(BaseModel):
    text: str


class ImageRequest(BaseModel):
    image: str


@app.post("/api/translate")
def translate(data: TextRequest):
    return {"alien": encode(data.text)}


@app.post("/api/judge")
def judge(data: TextRequest):
    return judge_chat(data.text)


@app.post("/api/decode")
async def decode_mission(data: TextRequest):
    return await run_in_threadpool(
        grade_mission, data.text
    )


@app.post("/api/recognize")
async def recognize(data: ImageRequest):
    if detector is None:
        raise HTTPException(503, "Detector not ready")

    try:
        # 브라우저에서 전송한 JPEG Base64 디코딩
        encoded = data.image.split(",", 1)[-1]
        image_bytes = base64.b64decode(
            encoded, validate=True
        )

        if len(image_bytes) > 10 * 1024 * 1024:
            raise ValueError("Image too large")

        image = cv2.imdecode(
            np.frombuffer(image_bytes, np.uint8),
            cv2.IMREAD_COLOR,
        )

        if image is None:
            raise ValueError("Invalid image")

        # 기존 detector.py와 동일한 중앙 영역 사용
        roi, _ = get_roi(image)

        label, score = await run_in_threadpool(
            detector.recognize, roi
        )

        print(f"Recognition: {label}, score={score:.3f}")

        if label is None or label not in OBJECT_NAMES:
            return {
                "object": None,
                "alien": None,
                "score": score,
            }

        korean = OBJECT_NAMES[label]

        return {
            "object": label,
            "alien": encode(korean),
            "score": score,
        }

    except (ValueError, base64.binascii.Error) as exc:
        raise HTTPException(400, str(exc))


@app.post("/api/heart")
async def recognize_heart(data: ImageRequest):
    if detector is None:
        raise HTTPException(503, "Detector not ready")
    try:
        encoded = data.image.split(",", 1)[-1]
        image_bytes = base64.b64decode(encoded, validate=True)
        if len(image_bytes) > 10 * 1024 * 1024:
            raise ValueError("Image too large")
        image = cv2.imdecode(np.frombuffer(image_bytes, np.uint8), cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError("Invalid image")
        label, score = await run_in_threadpool(
            detector.recognize, image, heart_only=True
        )
        return {"heart": label == "heart", "score": score}
    except (ValueError, base64.binascii.Error) as exc:
        raise HTTPException(400, str(exc))


# 프론트엔드 정적 파일 제공
app.mount(
    "/",
    StaticFiles(directory=FRONTEND_DIR, html=True),
    name="frontend",
)
