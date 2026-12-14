
"""WOW SIGNAL - FastAPI 서버"""

import asyncio
import base64
import hashlib
import time
from collections import OrderedDict
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
import numpy as np
import requests
from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from detector import DollDetector
from lang import encode
from judge import judge_chat
from mission import grade_mission


BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"

detector = None

RATE_CAPACITY = 5.0
RATE_REFILL_PER_SECOND = 2.0
RATE_BUCKETS = OrderedDict()
MAX_RATE_BUCKETS = 5000
INFERENCE_SEMAPHORE = asyncio.Semaphore(3)
MAX_IMAGE_BYTES = 300 * 1024

DECODE_CACHE = OrderedDict()
DECODE_CACHE_TTL = 600
DECODE_CACHE_MAX = 512


def allow_request(client_id: str) -> bool:
    now = time.monotonic()
    tokens, last = RATE_BUCKETS.get(client_id, (RATE_CAPACITY, now))
    tokens = min(RATE_CAPACITY, tokens + (now - last) * RATE_REFILL_PER_SECOND)
    if tokens < 1.0:
        RATE_BUCKETS[client_id] = (tokens, now)
        RATE_BUCKETS.move_to_end(client_id)
        return False
    RATE_BUCKETS[client_id] = (tokens - 1.0, now)
    RATE_BUCKETS.move_to_end(client_id)
    while len(RATE_BUCKETS) > MAX_RATE_BUCKETS:
        RATE_BUCKETS.popitem(last=False)
    return True


def decode_cache_key(text: str) -> str:
    normalized = " ".join(text.lower().split()).strip()
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def get_cached_decode(key: str):
    entry = DECODE_CACHE.get(key)
    if entry is None:
        return None
    expires_at, value = entry
    if expires_at <= time.monotonic():
        del DECODE_CACHE[key]
        return None
    DECODE_CACHE.move_to_end(key)
    return value


def set_cached_decode(key: str, value: dict) -> None:
    now = time.monotonic()
    expired = [k for k, (expires, _) in DECODE_CACHE.items() if expires <= now]
    for k in expired:
        DECODE_CACHE.pop(k, None)
    DECODE_CACHE[key] = (now + DECODE_CACHE_TTL, value)
    DECODE_CACHE.move_to_end(key)
    while len(DECODE_CACHE) > DECODE_CACHE_MAX:
        DECODE_CACHE.popitem(last=False)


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
async def decode_mission(data: TextRequest, request: Request):
    if len(data.text) > 1000:
        raise HTTPException(413, "Text too long")
    client_id = request.client.host if request.client else "unknown"
    if not allow_request(f"decode:{client_id}"):
        raise HTTPException(429, "Too many decode requests")
    key = decode_cache_key(data.text)
    cached = get_cached_decode(key)
    if cached is not None:
        return cached
    result = await run_in_threadpool(grade_mission, data.text)
    set_cached_decode(key, result)
    return result


@app.post("/api/recognize")
async def recognize(data: ImageRequest, request: Request):
    if detector is None:
        raise HTTPException(503, "Detector not ready")

    client_id = request.client.host if request.client else "unknown"
    if not allow_request(client_id):
        raise HTTPException(429, "Too many recognition requests")

    try:
        encoded = data.image.split(",", 1)[-1]
        if len(encoded) > ((MAX_IMAGE_BYTES + 2) // 3) * 4:
            raise HTTPException(413, "Image too large")
        image_bytes = base64.b64decode(encoded, validate=True)
        if len(image_bytes) > MAX_IMAGE_BYTES:
            raise HTTPException(413, "Image too large")

        image = cv2.imdecode(np.frombuffer(image_bytes, np.uint8), cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError("Invalid image")

        async with INFERENCE_SEMAPHORE:
            label, score = await run_in_threadpool(detector.recognize, image)

        print(f"Recognition: {label}, score={score:.3f}")
        if label is None or label not in OBJECT_NAMES:
            return {"object": None, "alien": None, "score": score}

        return {
            "object": label,
            "alien": encode(OBJECT_NAMES[label]),
            "score": score,
        }
    except HTTPException:
        raise
    except (ValueError, base64.binascii.Error) as exc:
        raise HTTPException(400, str(exc))
    except requests.RequestException as exc:
        print(f"Roboflow request failed: {exc}")
        raise HTTPException(502, "Object recognition service unavailable")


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


class MediaStaticFiles(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if path == "videos/stare.mp4" and response.status_code in {200, 206, 304}:
            response.headers["Cache-Control"] = "public, max-age=3600"
        return response


# 프론트엔드 정적 파일 제공
app.mount(
    "/",
    MediaStaticFiles(directory=FRONTEND_DIR, html=True),
    name="frontend",
)
