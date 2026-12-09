"""Free chat: decode each whitespace-delimited alien segment."""
from lang import decode, is_alien_word


def judge_chat(text: str) -> dict:
    words = []
    translated = []
    for segment in text.split():
        correct = is_alien_word(segment)
        words.append({"text": segment, "correct": correct})
        translated.append(decode(segment) if correct else "???")

    success = sum(w["correct"] for w in words)
    total = len(words)
    ratio = success / total if total else 0.0
    result = "all_correct" if ratio == 1 else "partial" if success else "all_wrong"
    return {"reply": " ".join(translated), "ratio": ratio,
            "success": success, "total": total, "result": result, "words": words}
