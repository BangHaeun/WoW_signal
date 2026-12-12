"""WOW SIGNAL - Roboflow-hosted CLIP object recognition.

The backend stores reference embeddings locally and sends only the live ROI
image to Roboflow Serverless for embedding extraction.
"""
import base64
import json
import math
import os
from pathlib import Path

import cv2
import numpy as np
import requests
from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parent
REFERENCE_BANK_PATH = BASE_DIR / "references.json"
MODEL_VERSION = "ViT-B-32"
EMBED_URL = "https://serverless.roboflow.com/clip/embed_image"

THRESHOLD = float(os.getenv("CLIP_THRESHOLD", "0.65"))
ROI_RATIO = 0.65
IMAGE_SIZE = (224, 224)
JPEG_QUALITY = 90
REQUEST_TIMEOUT = (5, 20)


class DollDetector:
    def __init__(self):
        load_dotenv(BASE_DIR / ".env")
        self.api_key = os.getenv("ROBOFLOW_API_KEY")
        if not self.api_key:
            raise RuntimeError(
                "ROBOFLOW_API_KEY is missing. Set it in backend/.env "
                "or the hosting provider's environment variables."
            )

        self.labels: list[str] = []
        self.reference_features: np.ndarray | None = None
        self.load_references()

        # A Session reuses HTTP connections. No model is loaded in this process.
        self.session = requests.Session()
        self.session.headers.update({
            "Authorization": f"Bearer {self.api_key}",
        })

        print(
            f"Roboflow CLIP ready: {len(self.labels)} references, "
            f"model={MODEL_VERSION}, threshold={THRESHOLD:.3f}"
        )

    def load_references(self) -> None:
        if not REFERENCE_BANK_PATH.is_file():
            raise FileNotFoundError(
                f"{REFERENCE_BANK_PATH} not found. "
                "Run python migrate_references.py first."
            )

        payload = json.loads(REFERENCE_BANK_PATH.read_text(encoding="utf-8"))
        if payload.get("model") != MODEL_VERSION:
            raise ValueError(
                f"Reference bank model is {payload.get('model')!r}; "
                f"expected {MODEL_VERSION!r}. Re-run migrate_references.py."
            )
        if payload.get("embedding_dimensions") != 512:
            raise ValueError("Reference bank must contain 512-dimensional embeddings.")

        references = payload.get("references", [])
        if not references:
            raise ValueError("Reference bank is empty.")

        labels = []
        vectors = []
        for item in references:
            label = item.get("label")
            vector = item.get("embedding")
            if not isinstance(label, str) or not label:
                raise ValueError("A reference entry has no valid label.")
            if not isinstance(vector, list) or len(vector) != 512:
                raise ValueError(f"Invalid embedding for reference {item.get('filename')!r}.")

            vector_array = np.asarray(vector, dtype=np.float32)
            if not np.all(np.isfinite(vector_array)):
                raise ValueError(f"Non-finite embedding for {item.get('filename')!r}.")
            norm = float(np.linalg.norm(vector_array))
            if norm == 0:
                raise ValueError(f"Zero embedding for {item.get('filename')!r}.")

            labels.append(label)
            vectors.append(vector_array / norm)

        self.labels = labels
        self.reference_features = np.stack(vectors).astype(np.float32)

    def extract_features(self, frame: np.ndarray) -> np.ndarray:
        """Send one BGR ROI frame to Roboflow and return a normalized vector."""
        if frame is None or frame.size == 0:
            raise ValueError("Input image is empty.")

        resized = cv2.resize(frame, IMAGE_SIZE, interpolation=cv2.INTER_AREA)
        ok, encoded_image = cv2.imencode(
            ".jpg",
            resized,
            [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY],
        )
        if not ok:
            raise ValueError("Could not encode input image as JPEG.")

        image_base64 = base64.b64encode(encoded_image.tobytes()).decode("ascii")
        response = self.session.post(
            EMBED_URL,
            json={
                "clip_version_id": MODEL_VERSION,
                "image": {
                    "type": "base64",
                    "value": image_base64,
                },
            },
            timeout=REQUEST_TIMEOUT,
        )
        response.raise_for_status()

        try:
            vector = response.json()["embeddings"][0]
        except (KeyError, IndexError, TypeError) as exc:
            raise RuntimeError("Roboflow returned an unexpected embedding response.") from exc

        if not isinstance(vector, list) or len(vector) != 512:
            raise ValueError(
                f"Expected a 512-dimensional embedding, got "
                f"{len(vector) if isinstance(vector, list) else 'invalid response'}."
            )

        feature = np.asarray(vector, dtype=np.float32)
        if not np.all(np.isfinite(feature)):
            raise ValueError("Roboflow returned a non-finite embedding.")

        norm = float(np.linalg.norm(feature))
        if norm == 0:
            raise ValueError("Roboflow returned a zero embedding.")

        return feature / norm

    def recognize(self, frame: np.ndarray, *, heart_only: bool = False):
        if self.reference_features is None:
            raise RuntimeError("Reference embeddings have not been loaded.")

        indices = [
            i for i, label in enumerate(self.labels)
            if (label == "heart") == heart_only
        ]
        if not indices:
            return None, 0.0

        feature = self.extract_features(frame)
        similarities = self.reference_features[indices] @ feature

        best_position = int(np.argmax(similarities))
        best_score = float(similarities[best_position])
        best_label = self.labels[indices[best_position]]

        if best_score >= THRESHOLD:
            return best_label, best_score

        return None, best_score

    def close(self) -> None:
        self.session.close()


def get_roi(frame: np.ndarray):
    """Return the centered square ROI used by the existing recognition API."""
    height, width = frame.shape[:2]
    size = max(1, int(min(width, height) * ROI_RATIO))

    x1 = (width - size) // 2
    y1 = (height - size) // 2
    x2 = x1 + size
    y2 = y1 + size

    return frame[y1:y2, x1:x2], (x1, y1, x2, y2)
