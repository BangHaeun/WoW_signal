# WOW SIGNAL

외계 신호를 수신하고, 외계어와 실물 오브젝트, 손 제스처를 통해 외계인과 소통하는 웹 기반 인터랙티브 체험 프로젝트입니다.

## 체험 흐름

1. 주파수 탐색 및 외계 신호 연결
2. 외계어 변환 규칙 학습
3. 외계인과 자유채팅, 실물 오브젝트 인식 및 손하트 상호작용
4. 마지막 외계 신호 해독 및 결과에 따른 엔딩

## 기술 스택

| 영역 | 기술 | 역할 |
|---|---|---|
| Frontend | HTML, CSS, JavaScript | 체험 화면, 타이머, 채팅, 사전, 영상 연출 |
| Backend | Python, FastAPI, Uvicorn | API 제공 및 정적 웹 파일 서빙 |
| 서버 통신 | HTTP, JSON, Fetch API | 외계어 변환·판정, 이미지 전송 및 인식 결과 반환 |
| 물체 인식 | CLIP (ViT-B/32), PyTorch, Transformers | 이미지 특징 추출 및 Cosine Similarity 기반 물체 판정 |
| 영상 처리 | WebRTC MediaDevices, Canvas, OpenCV, Pillow, NumPy | 웹캠 스트림 공유, 프레임 추출, 중앙 ROI 처리 |
| 제스처 인식 | MediaPipe Hands | 브라우저에서 양손 관절 추적 및 하트 판정 |
| LLM API | Google Gemini API (google-genai) | 최종 해독문의 의미 기반 채점 |

## 프로젝트 구조

```text
WoW_signal/
├── backend/
│   ├── main.py          # FastAPI 서버 및 API
│   ├── detector.py      # CLIP 물체 인식
│   ├── lang.py          # 외계어 변환 규칙
│   ├── judge.py         # 자유채팅 번역 및 판정
│   ├── mission.py       # Gemini 최종 미션 채점
│   ├── references/      # 물체별 참조 이미지
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── css/
    ├── js/
    │   ├── config.js    # 체험 설정 및 영상 매핑
    │   ├── api.js       # HTTP API 호출
    │   ├── app.js       # 체험 진행 및 인식 제어
    │   └── mock.js      # 테스트 모드
    └── videos/          # 외계인 반응 영상
```

## 주요 기능 및 동작 방식

### 외계어 자유채팅

사용자의 외계어 문장을 공백 단위로 분리하여 각 segment를 규칙 기반으로 역변환합니다. 변환된 한국어와 실패한 segment의 `???`를 병합해 외계인의 답변으로 표시합니다. 전체 성공, 부분 성공, 전체 실패에 따라 반응 영상을 선택합니다.

### 실물 오브젝트 인식

- 브라우저에서 웹캠을 활성화하고 영상 스트림을 공유합니다.
- 물체 인식 화면을 열면 프레임을 추출하여 HTTP POST 요청으로 서버에 전송합니다. 요청 완료 후 약 1초 간격으로 반복합니다.
- 서버 시작 시 참조 이미지별 CLIP 특징 벡터를 추출하여 메모리에 저장합니다.
- 입력 이미지의 중앙 ROI(짧은 변의 65%)를 CLIP으로 인코딩하고 참조 벡터들과 Cosine Similarity를 계산합니다.
- 최대 유사도가 0.65 이상인 물체를 후보로 선정하며, 동일한 물체가 3회 연속 인식되면 최종 확정합니다.
- 인식 결과에 대응하는 외계어와 설정된 반응 영상을 표시합니다.

인식 대상: 우주선(UFO), 외계인(alien), 알(egg), 조개(shell).

### 손하트 이스터에그

자유채팅 중 내 영상의 분할 화면을 열면 MediaPipe Hands를 이용해 양손의 관절 좌표를 추적합니다. 양손 검지 끝과 엄지 끝 사이의 거리, 하트의 세로 높이를 손바닥 크기로 정규화하여 판정합니다. 약 0.5초 간격으로 검사하며 2회 연속 성공 시 하트 반응을 호출하고, 반응 후 5초의 재인식 제한을 적용합니다.

### 최종 신호 해독

Gemini API를 통해 사용자의 해독문에 포함된 시간, 장소, 만남의 의미를 구조화된 boolean 값으로 판정하고 세 조건을 모두 만족하는지에 따라 엔딩을 결정합니다.

## HTTP API

| Method | Endpoint | 역할 |
|---|---|---|
| POST | /api/translate | 한국어 → 외계어 변환 |
| POST | /api/judge | 외계어 자유채팅 역변환 및 성공률 판정 |
| POST | /api/recognize | 웹캠 이미지 기반 물체 인식 |
| POST | /api/decode | 최종 해독문 의미 채점 |

## 실행

프로젝트 최상위 폴더에서 의존성을 설치합니다.

```bash
pip install -r backend/requirements.txt
```

`backend/.env`에 Gemini API 키를 설정합니다.

```dotenv
GEMINI_API_KEY=your_api_key
```

서버를 실행합니다.

```bash
cd backend
python -m uvicorn main:app --reload --port 8000
```

- 일반 모드: http://localhost:8000/
- 리허설 모드: http://localhost:8000/?fast

최초 CLIP 모델 및 MediaPipe 리소스 로딩에는 인터넷 연결이 필요합니다. 브라우저에서 웹캠 접근 권한을 허용합니다.

## 협업

작업 전 최신 변경사항을 pull하고 수정한 파일을 확인한 뒤 커밋합니다. API 키는 로컬 `backend/.env`에서 관리합니다.
