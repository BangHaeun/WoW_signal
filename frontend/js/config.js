// 전시 현장에서 바꿀 값은 이 파일에 모아 둡니다.
const params = new URLSearchParams(location.search);
const FAST = params.has('fast');           // ?fast  : 리허설용 짧은 타이머
const CONFIG = {
  mock: params.has('mock'),                // ?mock  : 서버 없이 테스트 (숫자 1~5 = 물체 인식)
  // 'browser': 디자인대로 웹이 촬영 → POST /api/recognize
  // 'server' : 서버가 카메라를 열고 /ws/events 로 알림 (?server-cam)
  camera: params.has('server-cam') ? 'server' : 'browser',
  idleResetSec: 90,
  practiceSec: FAST ? 10 : 30,
  chatSec: FAST ? 40 : 300,
  decodeSec: 30,
  endingResetSec: 60,
  greeting: '우룬뇨룡',
  // 기획서 표기 그대로 사용
  notUnderstood: '개래지리 보롯 라라가라',
  finalMessage: '부륵 뇨룐 다르 아라르르니린 즈르가라오르소로 즈륵조롭 무룬누루고르 더를 고롯으르두루.',
  // videos/ 폴더에 같은 이름으로 넣으면 자동 재생. 없으면 대체 화면 표시
  videos: {
    idle:      { src: 'videos/idle.mp4',      label: '외계인 대기' },
    curious:   { src: 'videos/curious.mp4',   label: '고개를 갸웃거림' },
    happy:     { src: 'videos/happy.mp4',     label: '박수 치며 기뻐함' },
    surprised: { src: 'videos/surprised.mp4', label: '조금 놀라며 좋아함' },
    heart:     { src: 'videos/heart.mp4',     label: '손하트' },
    peek:      { src: 'videos/peek.mp4',      label: '물체를 들여다봄' },
    stone:     { src: 'videos/stone.mp4',     label: '돌을 주워 와서 보여줌' },
    earth:     { src: 'videos/earth.mp4',     label: '저 멀리 지구를 보여줌' },
    flower:    { src: 'videos/flower.mp4',    label: '외계의 꽃을 보여줌' },
    fire:      { src: 'videos/fire.mp4',      label: '불쇼' },
    rocket:    { src: 'videos/rocket.mp4',    label: '거대한 우주선을 보여줌' },
  },
  objects: { stone: '더럴모릉으르', earth: '즈르가라', flower: '꺼렃', fire: '바랄', rocket: '러러코릇' },
};
