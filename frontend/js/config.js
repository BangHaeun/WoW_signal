// 전시 현장에서 바꿀 값은 이 파일에 모아 둡니다.
const params = new URLSearchParams(location.search);
const FAST = params.has('fast');           // ?fast  : 리허설용 짧은 타이머
const CONFIG = {
  mock: params.has('mock'),                // ?mock  : 서버 없이 테스트 (숫자 1~5 = 물체 인식)
  // 카메라는 서버가 열고 인식함 → /ws/events 로 알림. 웹은 카메라를 열지 않음(충돌 방지)
  // ?my-cam : '내 영상' 미리보기용으로만 브라우저 웹캠을 엶 (서버와 같은 카메라면 충돌할 수 있음)
  myCam: params.has('my-cam'),
  idleResetSec: 90,
  practiceSec: FAST ? 10 : 30,
  chatSec: FAST ? 40 : 300,
  decodeSec: 30,
  endingResetSec: 60,
  greeting: '우룬뇨룡',
  // 못 알아들었을 때 외계인의 말풍선
  notUnderstood: '?',
  finalMessage: '부륵 뇨룐 다르 아라르르니린 즈르가라오르소로 즈륵조롭 무룬누루고르 더를 고롯으르두루.',
  // videos/ 폴더에 같은 이름으로 넣으면 자동 재생. 파일이 없으면 대체 문구 표시
  // idle(대기)은 반복 재생됨. 대화 입력을 기다리는 동안 stare 가 계속 돎
  videos: {
    intro:     { src: 'videos/intro.mp4',     label: '연결 확인 (인트로)' },
    curious:   { src: 'videos/scratch.mp4',   label: '관찰하며 머리를 긁적임' },   // 외계어가 아닐 때, 모르는 물체
    surprised: { src: 'videos/surprise.mp4',  label: '놀라며 반가워함' },           // 외계어를 일부 맞게 썼을 때
    happy:     { src: 'videos/reaction.mp4',  label: '대화 중간 리액션' },          // 외계어를 모두 맞게 썼을 때
    idle:      { src: 'videos/stare.mp4',     label: '빤히 쳐다봄(대기)' },         // 채팅 입력을 기다리는 동안 반복
    peek:      { src: 'videos/stare.mp4',     label: '빤히 쳐다봄' },               // 물체를 인식하는 동안
    heart:     { src: 'videos/heart.mp4',     label: '손하트' },
    stone:     { src: 'videos/stone.mp4',     label: '돌을 주워 와서 보여줌' },
    earth:     { src: 'videos/earth.mp4',     label: '저 멀리 지구를 보여줌' },
    flower:    { src: 'videos/flower.mp4',    label: '외계의 꽃을 보여줌' },
    fire:      { src: 'videos/fire.mp4',      label: '불쇼' },
    rocket:    { src: 'videos/rocket.mp4',    label: '거대한 우주선을 보여줌' },
  },
  objects: { stone: '더럴모릉으르', earth: '즈르가라', flower: '꺼렃', fire: '바랄', rocket: '러러코릇' },
};
