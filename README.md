# WOW SIGNAL 👽

**1420.40575 MHz, 우주 너머에서 응답이 도착했습니다.**

어느 날 포착된 미지의 전파 신호. 화면 너머에는 우리와 전혀 다른 언어를 사용하는 외계인이 있습니다.

WOW SIGNAL은 플레이어가 인류의 통신 담당자가 되어 외계 생명체와 첫 교신을 시도하는 웹 기반 인터랙티브 시뮬레이션 게임입니다. 낯선 언어의 규칙을 추론하고, 실제 물건을 보여주며 단어의 의미를 알아내고, 몸짓으로도 소통할 수 있습니다.

📡 제한된 교신 시간 동안 단서를 모아 나만의 외계어 사전을 완성하세요. 마지막 신호를 해독하는 당신의 선택이 인류의 미래를 결정합니다.

## Web Demo

**[👽 Play WOW SIGNAL](https://wow-signal-final.onrender.com)**

웹캠이 연결된 컴퓨터와 최신 웹 브라우저에서 접속해 주세요. 별도의 설치나 API 키 입력 없이 플레이할 수 있습니다. 첫 접속 시 무료 서버의 기동 지연이 발생할 수 있습니다.

## Play Loop

| 단계 | 플레이 |
|---|---|
| 01. 신호 탐색 | 주파수를 탐색하고 외계 신호에 연결합니다. |
| 02. 접속 인증 | 숫자 퍼즐을 풀고 통신 규칙을 확인합니다. |
| 03. 언어 학습 | 30초 또는 1회 사용이 허용되는 외계어 변환기로 언어의 규칙을 탐색합니다. |
| 04. 자유 교신 | 5분 동안 외계어 채팅과 실물 오브젝트를 활용해 단어의 의미를 추론하고 사전에 기록합니다. |
| 05. 최종 미션 | 2분 동안 마지막 외계 신호를 한국어로 해독합니다. |
| 06. 엔딩 | 해독 결과에 따라 인류의 미래가 달라집니다. |

자유 교신의 핵심 반복 구조는 **입력 → 외계인의 반응 관찰 → 단어 및 규칙 추론 → 사전 기록 → 다음 입력**입니다.

---

## Project Structure (Common)

두 버전에서 공유하는 주요 파일 및 디렉터리입니다.

```text
WoW_signal/
├── README.md
├── backend/
│   ├── main.py
│   ├── detector.py
│   ├── lang.py
│   ├── judge.py
│   ├── mission.py
│   ├── requirements.txt
│   └── references/
│       ├── UFO/
│       ├── alien/
│       ├── egg/
│       └── shell/
└── frontend/
    ├── index.html
    ├── assets/
    ├── css/
    │   └── style.css
    ├── js/
    │   ├── app.js
    │   ├── api.js
    │   ├── config.js
    │   └── mock.js
    └── videos/
```

## Tech Stack (Common)

| 영역 | 기술 | 역할 |
|---|---|---|
| Frontend | HTML, CSS, JavaScript | 화면 구성, 게임 상태 관리, 영상 피드백 |
| Backend | Python, FastAPI, Uvicorn | HTTP API 및 정적 파일 서빙 |
| Communication | HTTP, JSON, Fetch API | 텍스트·이미지 요청 및 결과 반환 |
| Object Recognition | CLIP ViT-B/32, Cosine Similarity | 이미지 임베딩 및 참조 특징 비교 (추론 환경은 버전별 상이) |
| Image Processing | OpenCV, Pillow, NumPy | 이미지 디코딩, ROI 추출, 특징 비교 |
| Gesture Recognition | MediaPipe Hands | 양손 관절 추적 및 제스처 판정 |
| Camera | MediaDevices, Canvas API | 웹캠 스트림 공유 및 프레임 추출 |
| LLM API | Google Gemini API, google-genai | 최종 해독문 의미 채점 |

## System Architecture (Common)

```mermaid
flowchart TD
    U[Player] --> F[Browser / Frontend]
    F -->|Text or JPEG / HTTP POST| B[FastAPI / Uvicorn]
    B --> L[lang.py / Language conversion]
    B --> J[judge.py / Chat evaluation]
    B --> D[detector.py / CLIP embeddings]
    B --> M[mission.py / Semantic grading]
    J --> L
    D --> R[(Reference embeddings)]
    M --> G[Gemini API]
    F --> H[MediaPipe Hands]
    H --> V[Gesture feedback]
    B -->|JSON response| F
    F --> O[Chat / Dictionary / Video / Ending]
```

CLIP 추론 위치는 버전별로 다르며, 특징 비교와 게임 피드백 구조는 공통입니다. 브라우저에서 하나의 웹캠 스트림을 공유합니다. 물체 인식 화면에서는 프레임을 서버에 전송하고, 분할 화면에서는 브라우저 내부에서 손하트를 판정합니다.

## 1. Web Version — Deployment & Optimization (`main`)

**기본 실행 경로**입니다. 별도 설치 없이 [웹 배포판](https://wow-signal-final.onrender.com)에서 플레이할 수 있습니다.

### Deployment

| 영역 | 기술 및 구성 |
|---|---|
| Hosting | Render Free Web Service |
| Branch | `main` |
| Web server | FastAPI + Uvicorn |
| Object inference | Roboflow Serverless CLIP (ViT-B-32) |
| Semantic grading | Google Gemini API |
| Media delivery | FastAPI StaticFiles, HTTP browser cache |
| Offline media processing | FFmpeg |

- Build command: `pip install -r backend/requirements.txt`
- Start command: `uvicorn main:app --app-dir backend --host 0.0.0.0 --port $PORT`
- 환경 변수: `ROBOFLOW_API_KEY`, `GEMINI_API_KEY` (Render 환경 변수로 설정)
- 무료 인스턴스는 비활성 상태에서 절전될 수 있으며, 첫 접속 시 서버 기동 지연이 발생할 수 있습니다.

### Web Architecture

```mermaid
flowchart LR
    F[Browser] -->|224 x 224 JPEG ROI| B[Render / FastAPI]
    B -->|Image| C[Roboflow CLIP]
    C -->|512D embedding| B
    R[(references.json)] --> B
    B -->|Cosine similarity result| F
    B -->|Final decoding| G[Gemini API]
    G -->|Grading result| B
    B -->|Static media| F
    F --> H[MediaPipe Hands]
```

웹 배포판 추가 파일:

| 파일 | 역할 |
|---|---|
| `backend/references.json` | 사전 추출한 512차원 참조 임베딩 |
| `backend/migrate_references.py` | 참조 이미지 임베딩 생성 및 갱신 |
| `frontend/audio/` | 배경음악 리소스 |

### Optimization

기존 로컬 실행 구조를 무료 웹 서버 환경에 적용하면서 서버 리소스와 영상 전송 지연을 중심으로 두 가지 최적화를 수행했습니다.

#### A. Inference & Server Optimization

무료 서버의 메모리 및 연산 자원 제약에 대응하고 불필요한 외부 추론 요청을 줄이기 위한 최적화입니다.

- **External Inference:** PyTorch 및 Hugging Face Transformers 기반 CLIP 추론을 Roboflow Serverless API로 이전. FastAPI는 특징 벡터 정규화와 Cosine Similarity 기반 물체 판정을 담당합니다.
- **Precomputed Embeddings:** 참조 이미지의 512차원 특징 벡터를 사전 추출하여 JSON으로 저장. 서버 기동 시 모델 다운로드 및 참조 이미지 추론을 수행하지 않습니다.
- **ROI Optimization:** 브라우저에서 중앙 관심 영역을 224×224 JPEG로 변환하여 전송. 서버의 중복 ROI 추출을 제거합니다.
- **Adaptive Request Control:** 32×32 축소 프레임의 변화량으로 불필요한 인식 요청을 줄이고, 정적 화면은 주기적으로 재확인합니다. 후보 인식 중에는 3회 연속 판정을 유지합니다.
- **Rate Limiting & Backoff:** 프론트엔드 인식 세션당 30초/20회 요청 기준, 오류 시 지수적 재시도 지연, 서버의 요청 빈도 및 인식 동시 처리량 제한을 적용합니다.
- **Semantic Grading Cache:** 동일하게 정규화된 해독문에 대한 Gemini 채점 결과를 서버 메모리에서 일정 시간 재사용합니다.

#### B. Media & Network Optimization

영상 기반 피드백의 로딩 지연을 줄여 웹 환경에서 상호작용의 연속성을 유지하기 위한 최적화입니다.

- **Video Re-encoding:** FFmpeg의 H.264/libx264, CRF 18 기반 재인코딩. 시각적 품질을 고려하면서 전송 용량을 줄이고 오디오 트랙을 제거합니다.
- **Resolution Standardization:** 4K UFO 영상을 FHD(1920×1080)로 변환하여 다른 반응 영상과 해상도를 통일합니다.
- **MP4 Fast Start:** `moov` 메타데이터를 파일 앞부분에 배치하여 재생에 필요한 정보에 먼저 접근할 수 있도록 합니다.
- **Browser Caching:** 반복 재생되는 기본 대기 영상(`stare.mp4`)에 `Cache-Control: public, max-age=3600`을 적용하여 유효한 브라우저 캐시의 영상 데이터를 재사용할 수 있도록 합니다.

| 대상 | 최적화 전 | 최적화 후 | 용량 감소 |
|---|---:|---:|---:|
| 전체 MP4 10개 | 178.4 MB | 72.5 MB | 59.4% |
| 기본 대기 영상 | 8.73 MB | 2.74 MB | 68.6% |

용량은 `shadow-main`과 `main`의 실제 MP4 파일 크기를 기준으로 계산했습니다(1 MB = 1,000,000 bytes). 로딩 시간 감소율 및 실제 캐시 적중률은 별도로 측정하지 않았습니다. 영상 변환은 배포 전에 수행하므로 Render에서 추가 인코딩 연산이 발생하지 않습니다.

## 2. Local Version — Installation & Run (`shadow-main`)

웹 배포 이전의 로컬 추론 구조를 보존한 [`shadow-main`](https://github.com/BangHaeun/WoW_signal/tree/shadow-main) 브랜치입니다. CLIP을 로컬 컴퓨터에서 직접 실행하는 대체 경로로, Roboflow API는 필요하지 않습니다. 웹 배포 이후의 최적화 및 일부 변경사항은 포함하지 않습니다.

### 실행 환경

- Python 3.10 이상, Git
- 웹캠이 연결된 컴퓨터와 최신 웹 브라우저
- Google Gemini API Key
- 모델 및 외부 라이브러리 로딩을 위한 인터넷 연결

### 1. 저장소 복제 및 의존성 설치

```bash
git clone --branch shadow-main --single-branch https://github.com/BangHaeun/WoW_signal.git WoW_signal-local
cd WoW_signal-local
python -m pip install -r backend/requirements.txt
```

### 2. 환경 변수 설정

`backend/.env` 파일을 생성하고 발급받은 Gemini API 키를 입력합니다.

```dotenv
GEMINI_API_KEY=your_api_key
```

### 3. 로컬 서버 실행

```bash
cd backend
python -m uvicorn main:app --reload --port 8000
```

Uvicorn이 FastAPI 애플리케이션을 실행하며, FastAPI가 API와 프론트엔드 정적 파일을 함께 제공합니다. 최초 실행 시 Hugging Face에서 CLIP 모델을 다운로드하고, 서버 시작 시 참조 이미지의 특징 벡터를 생성합니다. PyTorch는 CUDA 사용 가능 여부에 따라 GPU 또는 CPU에서 추론합니다.

### 4. 브라우저 접속

| 모드 | 주소 |
|---|---|
| 일반 플레이 | [localhost:8000](http://localhost:8000/) |
| 리허설 | [localhost:8000/?fast](http://localhost:8000/?fast) |

연결 시작 버튼을 누르고 웹캠 접근을 허용합니다. 서버 종료는 `Ctrl+C`입니다.

---

## Pipelines & Implementation (Common)

### 1. 외계어 변환 — `backend/lang.py`

한글 완성형 음절의 유니코드 값을 초성·중성·종성으로 분해하고, 정의된 암호 규칙에 따라 두 음절로 재조합합니다.

- 겹모음 분해: ㅐ → ㅏ/ㅣ, ㅘ → ㅗ/ㅏ 등. ㅙ와 ㅞ는 한 단계 분해합니다.
- 모음 대각선 변환: ㅏ ↔ ㅜ, ㅓ ↔ ㅗ, ㅑ ↔ ㅠ, ㅕ ↔ ㅛ, ㅡ ↔ ㅣ.
- 음절 확장: 단모음은 변환된 모음을 반복하며 두 번째 음절의 초성을 ㄹ로 설정합니다.
- 받침 처리: 일반 받침과 된소리 받침은 두 번째 음절에 배치하고, 겹받침은 두 음절에 나누어 배치합니다.
- 역변환: 음절 쌍의 구조와 모음·받침 조합을 검증한 뒤 원래 한글 음절을 복원합니다.

예시: 가 → 구루, 값 → 굽룻, 닭 → 둘룩.

`encode()`는 한국어를 외계어로 변환하고, `decode()`는 역변환하며, `is_alien_word()`는 외계어 규칙의 유효성을 검사합니다.

### 2. 자유 교신 판정 — `backend/judge.py`

```text
Alien text → Whitespace segmentation → Rule validation
           → Korean decoding / ??? → Merge reply
           → Success ratio → Reaction
```

입력 문장을 공백 단위로 분리하여 각 segment를 검사합니다. 유효한 segment는 한국어로 역변환하고 실패한 segment는 `???`로 표시합니다.

| 판정 | 조건 |
|---|---|
| all_correct | 모든 segment 변환 성공 |
| partial | 일부 segment 변환 성공 |
| all_wrong | 변환 성공 segment 없음 |

성공 비율은 성공 segment 수를 전체 segment 수로 나누어 계산합니다. 프론트엔드는 판정 결과에 따라 외계인의 반응 영상을 선택합니다.

### 3. 실물 오브젝트 인식 — `backend/detector.py`

```text
Reference images → CLIP encoder → L2-normalized feature bank

Webcam → ROI extraction / JPEG / HTTP → CLIP encoder
       → Cosine similarity → Maximum score → Threshold
       → 3 consecutive matches → Object feedback
```

- 물체별 참조 이미지의 특징 벡터를 메모리에 저장합니다. 웹 배포판은 사전 계산된 벡터를 불러오고, 로컬 실행판은 서버 시작 시 직접 추출합니다.
- 중앙 정방형 ROI(짧은 변의 65%)에서 특징을 추출합니다. 웹 배포판은 브라우저에서, 로컬 실행판은 서버에서 ROI를 추출합니다.
- 정규화된 입력 벡터와 참조 벡터의 내적을 통해 Cosine Similarity를 계산합니다.
- 최대 유사도가 기본 임계값 0.65 이상이면 후보 물체로 반환합니다.
- 프론트엔드는 인식을 반복하며, 동일 클래스가 3회 연속 반환되면 최종 확정합니다. 세부 요청 제어 방식은 버전별로 다릅니다.
- 인식 완료 화면, 웹캠 스냅샷, 외계어 단어 및 물체별 반응 영상으로 피드백을 제공합니다.

인식 대상은 우주선(UFO), 외계인(alien), 알(egg), 조개(shell)입니다.

### 4. 손하트 제스처 — `frontend/js/app.js`

```text
Split view → MediaPipe Hands → Two-hand landmarks
           → Geometric conditions → 2 consecutive matches
           → Heart reaction video
```

양손의 검지 끝(8), 엄지 끝(4), 손목(0), 중지 MCP(9) 좌표를 사용합니다. 손바닥 길이로 정규화한 검지 간 거리와 엄지 간 거리가 각각 0.4 미만이고, 하트의 세로 높이가 0.5 초과일 때 하트 후보로 판정합니다.

약 0.5초 간격으로 검사하며 2회 연속 성공 시 반응을 재생하고 5초의 재인식 제한을 적용합니다.

### 5. 최종 해독문 채점 — `backend/mission.py`

사용자의 한국어 해독문을 Gemini API에 전달하여 시간, 장소, 만남의 세 가지 핵심 의미를 각각 boolean으로 판정합니다. 구조화된 JSON 응답을 검증하고 세 조건을 모두 만족할 때 성공 엔딩으로 연결합니다. 동의어와 문맥에 따른 표현 차이를 고려합니다.

### 6. 서버 및 프론트엔드 연동

`backend/main.py`는 인식기 초기화, API 요청 처리, 이미지 디코딩 및 정적 파일 제공을 담당합니다.

| Method | Endpoint | 입력 | 출력 |
|---|---|---|---|
| POST | /api/translate | text | alien |
| POST | /api/judge | text | reply, result, ratio, words, success, total |
| POST | /api/recognize | image (Base64 JPEG) | object, alien, score |
| POST | /api/decode | text | success |

### 파일별 역할

| 파일 | 역할 |
|---|---|
| backend/main.py | FastAPI 라우팅 및 인식기 생명주기 관리 |
| backend/lang.py | 한글 암호 변환 및 역변환 |
| backend/judge.py | 자유채팅 segment 판정 |
| backend/detector.py | CLIP 특징 추출 및 유사도 기반 인식 |
| backend/mission.py | Gemini 의미 채점 |
| backend/references/ | 물체별 참조 이미지 |
| backend/requirements.txt | Python 의존성 |
| frontend/index.html | 화면 구조 및 라이브러리 로딩 |
| frontend/css/style.css | 화면 디자인 및 레이아웃 |
| frontend/js/app.js | 게임 상태, 타이머, 사전, 카메라, 인식 루프, 영상 피드백 |
| frontend/js/api.js | HTTP 요청 및 응답 처리 |
| frontend/js/config.js | 플레이 시간, 문구, 영상 매핑 및 실행 옵션 |
| frontend/js/mock.js | 프론트엔드 테스트용 판정 |
| frontend/assets/ | 화면 이미지 리소스 |
| frontend/videos/ | 외계인 반응 영상 |

