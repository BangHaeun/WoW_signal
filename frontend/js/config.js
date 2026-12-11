// 전시 현장에서 바꿀 값은 이 파일에 모아 둡니다.
const params = new URLSearchParams(location.search);
const FAST = params.has('fast');           // ?fast  : 리허설용 짧은 타이머
const CONFIG = {
  mock: params.has('mock'),                // ?mock  : 서버 없이 테스트 (숫자 1~5 = 물체 인식)
  // 브라우저 웹캠을 물체 인식과 손하트 인식에 공유
  myCam: !params.has('no-cam'),
  // ?no-tutorial : 튜토리얼 건너뛰기 (리허설용)
  tutorialOn: !params.has('no-tutorial'),
  // 시간제한이 없는 화면(응답 도착·숫자 퍼즐·통신 규칙·엔딩)에서 이 시간 동안 조작이 없으면 처음으로 돌아감
  idleResetSec: 60,
  practiceSec: FAST ? 10 : 30,             // 변환기 사용 가능 시간 (1회 사용해도 변환기 오류가 남)
  practiceDoneHoldMs: FAST ? 1200 : 2500,  // 변환 결과를 읽을 시간 → 이후 변환기 오류 연출
  practiceErrorMs: FAST ? 1500 : 3200,     // '변환기에 오류가 생겼습니다.' 표시 시간
  noticeSec: FAST ? 3 : 7,                 // '외계인이 통신을 시작했습니다' 안내 표시 시간 → 채팅 시작
  chatSec: FAST ? 40 : 300,
  decodeSec: 120,                          // 최종 미션 2분
  recognizedHoldMs: 2200,                  // 물체 인식 완료 표시를 유지하는 시간
  greeting: '우룬뇨룡',
  // 채팅 입력창 위 예시 문장 (누르면 그대로 전송)
  examples: [
    '무룬누루즈르 머럿후룬 으르아랏이릴 그르두루르른두루',   // 만나지 못한 이웃을 기다린다
    '우루리림두룹거러 파라리린 즈르가라',                    // 아름답고 푸른 지구
  ],
  // 못 알아들었을 때 외계인의 말풍선
  notUnderstood: '?',
  // 최종 미션 문장 '백 년 뒤 우리는 지구에서 직접 만나게 될 것이다.' 를 한글 암호 변환 규칙표대로 변환한 값
  finalMessage: '부륵 뇨룐 다르 아라르르니린 즈르가라오르소로 즈륵조롭 무룬누루고르 더를 고롯으르두루.',
  // videos/ 폴더에 같은 이름으로 넣으면 자동 재생. 파일이 없으면 대체 문구 표시
  // idle(대기)은 반복 재생됨. 대화 입력을 기다리는 동안·물체 인식 화면 우측 하단 외계인 캠에서 stare 가 계속 돎
  videos: {
    intro:     { src: 'videos/intro.mp4',     label: '연결 확인 (인트로)' },
    curious:   { src: 'videos/scratch.mp4',   label: '관찰하며 머리를 긁적임' },   // 외계어가 아닐 때, 모르는 물체
    surprised: { src: 'videos/surprise.mp4',  label: '놀라며 반가워함' },           // 외계어를 일부 맞게 썼을 때
    happy:     { src: 'videos/reaction.mp4',  label: '대화 중간 리액션' },          // 외계어를 모두 맞게 썼을 때
    idle:      { src: 'videos/stare.mp4',     label: '빤히 쳐다봄(대기)' },         // 채팅 입력을 기다리는 동안 반복
    heart:     { src: 'videos/heart.mp4',     label: '손하트에 반응' },             // 2분할 화면에서 손하트 인식 시
    // 물체 인식 완료 후 채팅 화면으로 돌아오면 재생. 키 = backend 인식 라벨(references/ 폴더 이름)
    UFO:       { src: 'videos/object_ufo.mp4',   label: '우주선을 보고 반응' },
    alien:     { src: 'videos/object_alien.mp4', label: '외계인(인형)을 보고 반응' },
    egg:       { src: 'videos/object_egg.mp4',   label: '알을 보고 반응' },
    shell:     { src: 'videos/object_shell.mp4', label: '조개를 보고 반응' },
  },
  // backend 가 alien 을 안 줄 때(mock 등) 쓰는 외계어 (lang.encode 결과와 동일)
  objects: { UFO: '아라자라소론', alien: '오리겨리으른', egg: '우룰', shell: '저러가리' },
  // 물체 인식 완료 화면에 표시할 한국어 이름
  objectNames: { UFO: '우주선', alien: '외계인', egg: '알', shell: '조개' },
  // 튜토리얼 문구 (target: 하이라이트할 버튼, place/align: 말풍선 위치)
  tutorial: {
    intro: { title: '외계인이 인사를 건넸어요!', desc: '지금부터 통화에 쓰는 기능 5개를 하나씩 알려 드릴게요.' },
    steps: [
      { target: 'input',  place: 'top',   align: 'left',  title: '대화창에 외계어를 입력해요', desc: '외계어를 쓰고 전송을 누르면 외계인에게 말을 걸 수 있어요.' },
      { target: 'object', place: 'top',   align: 'left',  title: '물체를 보여 줘요', desc: '웹캠 앞에 물건을 들어 보이면 외계인이 알아보고, 물체의 이름을 외계어로 말해줘요.' },
      { target: 'dict',   place: 'top',   align: 'right', title: '사전을 열어 보세요', desc: '대화를 통해 알게 된 외계어가 자동으로 쌓여요. 외계어 뜻을 추측해 적어보고, 외계어 규칙을 파악해 보세요.' },
      { target: 'myview', place: 'left',                  title: '내 화면이에요', desc: '웹캠에 비친 내 모습이에요. 누르면 외계인과 나를 크게 나란히 볼 수 있어요.' },
      { target: 'end',    place: 'right',                 title: '통화를 끊을 수 있어요', desc: '채팅 중 누르면 통화가 끝나고, 외계인의 최종 미션으로 넘어가요.' },
    ],
  },
};
