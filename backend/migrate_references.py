"""Generate the Roboflow CLIP reference embedding bank.

Run from the backend directory:
    python migrate_references.py

Requires ROBOFLOW_API_KEY in backend/.env.
"""
import base64
import io
import json
import math
import os
import time
from pathlib import Path

import requests
from dotenv import load_dotenv
from PIL import Image

BASE_DIR = Path(__file__).resolve().parent
REFERENCE_DIR = BASE_DIR / "references"
OUTPUT_PATH = BASE_DIR / "references.json"
MODEL_VERSION = "ViT-B-32"
EMBED_URL = "https://serverless.roboflow.com/clip/embed_image"

# Match the live detector's centered 65% square ROI, then resize.
ROI_RATIO = 0.65
IMAGE_SIZE = (224, 224)
JPEG_QUALITY = 90


def prepare_reference(path: Path) -> bytes:
    with Image.open(path) as source:
        image = source.convert("RGB")
        width, height = image.size
        side = max(1, int(min(width, height) * ROI_RATIO))
        left = (width - side) // 2
        top = (height - side) // 2
        image = image.crop((left, top, left + side, top + side))
        image = image.resize(IMAGE_SIZE, Image.Resampling.LANCZOS)

        buffer = io.BytesIO()
        image.save(buffer, format="JPEG", quality=JPEG_QUALITY, optimize=True)
        return buffer.getvalue()


def embed_image(session: requests.Session, image_bytes: bytes, api_key: str) -> list[float]:
    response = session.post(
        EMBED_URL,
        headers={"Authorization": f"Bearer {api_key}"},
        json={
            "clip_version_id": MODEL_VERSION,
            "image": {
                "type": "base64",
                "value": base64.b64encode(image_bytes).decode("ascii"),
            },
        },
        timeout=(5, 30),
    )
    response.raise_for_status()

    vector = response.json()["embeddings"][0]
    if len(vector) != 512:
        raise ValueError(f"Expected 512 dimensions, got {len(vector)}")

    norm = math.sqrt(sum(float(value) ** 2 for value in vector))
    if not math.isfinite(norm) or norm == 0:
        raise ValueError("Roboflow returned an invalid embedding")

    return [float(value) / norm for value in vector]


def main() -> None:
    load_dotenv(BASE_DIR / ".env")
    api_key = os.getenv("ROBOFLOW_API_KEY")
    if not api_key:
        raise RuntimeError("ROBOFLOW_API_KEY is missing from backend/.env")

    if not REFERENCE_DIR.is_dir():
        raise FileNotFoundError(f"Reference directory not found: {REFERENCE_DIR}")

    supported = {".jpg", ".jpeg", ".png", ".webp"}
    files = [
        (folder.name, path)
        for folder in sorted(REFERENCE_DIR.iterdir())
        if folder.is_dir()
        for path in sorted(folder.iterdir())
        if path.is_file() and path.suffix.lower() in supported
    ]
    if not files:
        raise RuntimeError("No reference images found")

    print(f"Found {len(files)} reference images.")
    print(f"Model: {MODEL_VERSION}")
    print("Each image will be center-cropped (65%), resized to 224x224, and embedded.")

    entries = []
    with requests.Session() as session:
        for index, (label, path) in enumerate(files, start=1):
            print(f"[{index}/{len(files)}] {label}/{path.name} ...", flush=True)
            image_bytes = prepare_reference(path)
            vector = embed_image(session, image_bytes, api_key)
            entries.append({
                "label": label,
                "filename": path.name,
                "embedding": vector,
            })
            print(f"  OK: {len(vector)} dimensions")

            # Be gentle with the hosted endpoint.
            if index < len(files):
                time.sleep(0.2)

    payload = {
        "model": MODEL_VERSION,
        "embedding_dimensions": 512,
        "normalization": "l2",
        "crop_policy": {
            "type": "center_square",
            "ratio_of_shorter_side": ROI_RATIO,
            "resize": list(IMAGE_SIZE),
            "jpeg_quality": JPEG_QUALITY,
        },
        "reference_count": len(entries),
        "references": entries,
    }

    temporary_path = OUTPUT_PATH.with_suffix(".json.tmp")
    temporary_path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    temporary_path.replace(OUTPUT_PATH)

    print(f"\nSaved {len(entries)} embeddings to {OUTPUT_PATH}")
    print("No API key was written to the output file.")


if __name__ == "__main__":
    main()
