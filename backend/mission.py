
"""WOW SIGNAL - 최종 미션 Gemini 의미 채점"""

import json
import os
import time
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv(Path(__file__).resolve().parent / ".env")

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

SYSTEM_INSTRUCTION = """
당신은 WOW SIGNAL 체험의 마지막 신호 해독 채점기입니다.

원문의 의미:
'백 년 뒤 우리는 지구에서 직접 만나게 될 것이다.'

사용자의 한국어 해독문에 다음 세 의미가 모두 있는지 판단하세요.

1. time:
현재 신호를 보낸 시점으로부터 100년 후,
백 년 뒤, 한 세기 뒤라는 미래 시점.

2. place:
만남의 장소가 지구라는 점.

3. meeting:
인간(우리)과 외계인(그들)이 실제로 직접 만난다는 사건.

판정 규칙:
- 동의어를 인정합니다.
- 생략된 주어는 문맥에 따라 복원할 수 있습니다.
- 조사, 어미, 어순 차이는 무시합니다.
- 단순히 단어가 등장한다는 이유만으로 통과시키지 마세요.
- 부정, 의문, 가정, 시간이나 장소의 역전은 인정하지 않습니다.
- 추가 정보가 있어도 핵심 의미와 모순되지 않으면 인정합니다.
- 세 가지 의미를 각각 boolean으로 반환하세요.
"""

RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "time": {"type": "BOOLEAN"},
        "place": {"type": "BOOLEAN"},
        "meeting": {"type": "BOOLEAN"},
    },
    "required": ["time", "place", "meeting"],
}


def grade_mission(text: str) -> dict[str, bool]:
    """최종 해독문 채점. 오류 발생 시 실패 처리."""

    if not isinstance(text, str) or not text.strip():
        return {"success": False}

    if len(text) > 1000:
        return {"success": False}

    try:
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            return {"success": False}

        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=5000),
        )

        for attempt in range(2):
            try:
                response = client.models.generate_content(
                    model=MODEL,
                    contents=(
                        "사용자 해독문: "
                        + json.dumps(text.strip(), ensure_ascii=False)
                    ),
                    config=types.GenerateContentConfig(
                        system_instruction=SYSTEM_INSTRUCTION,
                        temperature=0,
                        response_mime_type="application/json",
                        response_schema=RESPONSE_SCHEMA,
                    ),
                )
                break

            except Exception as exc:
                if "503" in str(exc) and attempt == 0:
                    time.sleep(0.5)
                    continue
                return {"success": False}

        data = json.loads(response.text)
        fields = ("time", "place", "meeting")

        if any(type(data.get(f)) is not bool for f in fields):
            return {"success": False}

        return {"success": all(data[f] for f in fields)}

    except Exception:
        return {"success": False}


def main():
    print("WOW SIGNAL 최종 미션 채점 테스트 (종료: q)")

    while True:
        try:
            text = input("\n한국어 해독문: ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break

        if text.lower() == "q":
            break

        result = grade_mission(text)

        print("판정:", "성공" if result["success"] else "실패")
        print("JSON:", json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
