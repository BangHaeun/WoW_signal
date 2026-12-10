import cv2
from PIL import Image
from detector import DollDetector, get_roi

THRESHOLD = 0.65

detector = DollDetector()
camera = cv2.VideoCapture(0)

labels = sorted(set(detector.labels) - {"heart"})
scores = {label: 0.0 for label in labels}
frame_count = 0

try:
    while True:
        ret, frame = camera.read()
        if not ret:
            break

        frame_count += 1
        roi, (x1, y1, x2, y2) = get_roi(frame)

        if frame_count % 5 == 0:
            rgb = cv2.cvtColor(roi, cv2.COLOR_BGR2RGB)
            image = Image.fromarray(rgb)
            feature = detector.extract_features([image])
            similarities = (feature @ detector.reference_features.T)[0].cpu().numpy()

            for label in labels:
                scores[label] = max(
                    float(similarities[i])
                    for i, name in enumerate(detector.labels)
                    if name == label
                )

        best_label = max(scores, key=scores.get)
        best_score = scores[best_label]
        detected = best_score >= THRESHOLD

        green = (0, 255, 0)
        red = (0, 0, 255)
        white = (255, 255, 255)
        color = green if detected else red

        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)

        for i, label in enumerate(labels):
            text_color = green if detected and label == best_label else white
            cv2.putText(
                frame, f"{label}: {scores[label]:.3f}",
                (20, 40 + i * 35), cv2.FONT_HERSHEY_SIMPLEX,
                0.85, text_color, 2
            )

        status = f"DETECTED: {best_label}" if detected else "NOT DETECTED"
        cv2.putText(
            frame, status, (20, frame.shape[0] - 50),
            cv2.FONT_HERSHEY_SIMPLEX, 0.9, color, 2
        )
        cv2.putText(
            frame, f"Threshold: {THRESHOLD:.2f}",
            (20, frame.shape[0] - 15),
            cv2.FONT_HERSHEY_SIMPLEX, 0.7, white, 2
        )
        cv2.imshow("CLIP Similarity Test", frame)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break
finally:
    camera.release()
    cv2.destroyAllWindows()
