
"""WOW SIGNAL - CLIP 기반 웹캠 물체 인식 테스트"""

from pathlib import Path

import cv2
import numpy as np
import torch
from PIL import Image
from transformers import CLIPModel, CLIPProcessor


# ===== 설정 =====
BASE_DIR = Path(__file__).resolve().parent
REFERENCE_DIR = BASE_DIR / "references"

MODEL_NAME = "openai/clip-vit-base-patch32"

# 테스트용 초기값. 실제 웹캠 결과를 보고 조정할 것.
THRESHOLD = 0.75

# 웹캠 중앙 인식 영역의 크기
ROI_RATIO = 0.65

# 몇 프레임마다 CLIP을 실행할지
FRAME_INTERVAL = 5


class DollDetector:
    def __init__(self):
        self.device = "cuda" if torch.cuda.is_available() else "cpu"

        print(f"Device: {self.device}")
        print("Loading CLIP model...")

        self.processor = CLIPProcessor.from_pretrained(MODEL_NAME)
        self.model = CLIPModel.from_pretrained(MODEL_NAME)
        self.model.to(self.device)
        self.model.eval()

        self.labels = []
        self.reference_features = None

        self.load_references()

    @torch.inference_mode()
    def extract_features(self, images):
        inputs = self.processor(
            images=images,
            return_tensors="pt",
        )

        pixel_values = inputs["pixel_values"].to(self.device)

        features = self.model.get_image_features(
            pixel_values=pixel_values
        )

        # transformers 버전에 따른 반환 형태 처리
        if hasattr(features, "pooler_output"):
            features = features.pooler_output
        elif hasattr(features, "image_embeds"):
            features = features.image_embeds

        features = torch.nn.functional.normalize(
            features, dim=-1
        )

        return features

    def load_references(self):
        images = []
        labels = []

        if not REFERENCE_DIR.exists():
            raise FileNotFoundError(
                f"Reference folder not found: {REFERENCE_DIR}"
            )

        for folder in sorted(REFERENCE_DIR.iterdir()):
            if not folder.is_dir():
                continue

            for path in sorted(folder.iterdir()):
                if path.suffix.lower() not in {
                    ".jpg", ".jpeg", ".png", ".webp"
                }:
                    continue

                try:
                    with Image.open(path) as image:
                        images.append(image.convert("RGB").copy())
                    labels.append(folder.name)
                except Exception as e:
                    print(f"Skipping {path}: {e}")

        if not images:
            raise RuntimeError("No reference images found.")

        print(f"Loaded {len(images)} reference images.")

        # 참조 이미지 특징은 시작할 때 한 번만 계산
        self.reference_features = self.extract_features(images)
        self.labels = labels

    @torch.inference_mode()
    def recognize(self, frame, *, heart_only=False):
        indices = [i for i, label in enumerate(self.labels)
                   if (label == 'heart') == heart_only]
        if not indices:
            return None, 0.0

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        image = Image.fromarray(rgb)

        feature = self.extract_features([image])

        similarities = (
            feature @ self.reference_features[indices].T
        )[0].cpu().numpy()

        best_index = int(np.argmax(similarities))
        best_score = float(similarities[best_index])
        best_label = self.labels[indices[best_index]]

        if best_score >= THRESHOLD:
            return best_label, best_score

        return None, best_score


def get_roi(frame):
    height, width = frame.shape[:2]

    size = int(min(width, height) * ROI_RATIO)

    x1 = (width - size) // 2
    y1 = (height - size) // 2

    x2 = x1 + size
    y2 = y1 + size

    return frame[y1:y2, x1:x2], (x1, y1, x2, y2)


def main():
    detector = DollDetector()

    camera = cv2.VideoCapture(0)

    if not camera.isOpened():
        print("Cannot open webcam.")
        return

    print("\nWebcam started.")
    print("Show the doll inside the rectangle.")
    print("Press Q to quit.\n")

    frame_count = 0
    label = None
    score = 0.0

    try:
        while True:
            ret, frame = camera.read()

            if not ret:
                break

            frame_count += 1

            roi, (x1, y1, x2, y2) = get_roi(frame)

            if frame_count % FRAME_INTERVAL == 0:
                label, score = detector.recognize(roi)

            detected = label is not None

            color = (
                (0, 255, 0) if detected
                else (0, 0, 255)
            )

            cv2.rectangle(
                frame, (x1, y1), (x2, y2), color, 2
            )

            status = (
                f"Detected: {label}"
                if detected
                else "No match"
            )

            cv2.putText(
                frame,
                status,
                (20, 40),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.8,
                color,
                2,
            )

            cv2.putText(
                frame,
                f"Similarity: {score:.3f}",
                (20, 75),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (255, 255, 255),
                2,
            )

            cv2.imshow("WOW SIGNAL - Object Detection", frame)

            if cv2.waitKey(1) & 0xFF == ord("q"):
                break

    finally:
        camera.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
