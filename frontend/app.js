// 웹: 게임 진행 (단계 전환, 타이머), 화면 갱신

// 웹 → 서버: 사용자가 외계어 문장을 보내면 판정 요청
// fetch("/api/judge", { method: "POST", ... })

// 서버 → 웹: 웹캠 인식 알림 받기
// const ws = new WebSocket(`ws://${location.host}/ws/events`)
// 인식 알림이 오면 → 외계인 들여다보기 영상 재생
