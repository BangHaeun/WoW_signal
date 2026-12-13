const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const all = sel => document.querySelectorAll(sel);

// Background music starts after the first user gesture because browsers
// generally block audible autoplay before user interaction.
function startBackgroundMusic() {
  const audio = $('bgm');
  if (!audio || audio.dataset.started === 'true') return;
  audio.volume = 0.35;
  audio.play().then(() => {
    audio.dataset.started = 'true';
    document.removeEventListener('pointerdown', startBackgroundMusic, true);
    document.removeEventListener('keydown', startBackgroundMusic, true);
  }).catch(() => {
    // Keep listeners so a later user gesture can retry playback.
  });
}
document.addEventListener('pointerdown', startBackgroundMusic, true);
document.addEventListener('keydown', startBackgroundMusic, true);

let stage = 'cover';
let run = 0;
let ticker = null;
let busy = false;
let stream = null;
const dict = new Map();

const fit = () => $('app').style.setProperty(
  '--scale',
  Math.min(innerWidth / 1440, innerHeight / 900)
);
addEventListener('resize', fit);
fit();

function setStage(name) {
  stage = name;
  run++;
  lastInput = Date.now();   // 화면이 바뀌면 무반응 시간을 다시 잼
  clearInterval(ticker);
  all('.screen').forEach(s =>
    s.classList.toggle('active', s.id === `s-${name}`)
  );
  closeDict();
}

const fmtTime = left =>
  `${String(Math.floor(left / 60)).padStart(2, '0')}:` +
  `${String(left % 60).padStart(2, '0')}`;

function countdown(sec, el, done) {
  clearInterval(ticker);
  const end = Date.now() + sec * 1000;

  const tick = () => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    el.textContent = fmtTime(left);

    if (!left) {
      clearInterval(ticker);
      done();
    }
  };

  ticker = setInterval(tick, 200);
  tick();
}

/* ---------- 공통 ---------- */

all('.calls').forEach(box => {
  box.innerHTML = ['mic', 'cam', 'end'].map(k =>
    `<button type="button" data-k="${k}" class="${k === 'end' ? 'end-call' : ''}" aria-label="${{ mic: '마이크', cam: '카메라', end: '통화 종료' }[k]}"><svg><use href="#i-${k}"/></svg></button>`
  ).join('');
});

const reset = () => location.reload();

addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.classList.contains('end-call')) {
    if (stage === 'chat') startDecode();
    else reset();
  } else if (b.dataset.k) {
    b.classList.toggle('off');

    if (b.dataset.k === 'cam') {
      stream?.getVideoTracks().forEach(t => {
        t.enabled = !b.classList.contains('off');
      });
    }
  }
});

$('btn-restart').onclick = reset;

// 시간제한이 없는 화면(응답 도착·숫자 퍼즐·통신 규칙·엔딩)에서
// CONFIG.idleResetSec(60초) 동안 조작이 없으면 처음으로 돌아감
let lastInput = Date.now();
const IDLE_STAGES = ['arrived', 'access', 'rules', 'ending'];

['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t =>
  addEventListener(t, () => { lastInput = Date.now(); }, { passive: true })
);

setInterval(() => {
  if (
    IDLE_STAGES.includes(stage) &&
    Date.now() - lastInput > CONFIG.idleResetSec * 1000
  ) reset();
}, 1000);

/* ---------- 배경 ---------- */

const stars = $('stars').getContext('2d');

for (let i = 0; i < 70; i++) {
  stars.fillStyle = `rgba(255,255,255,${.2 + Math.random() * .6})`;
  stars.beginPath();
  stars.arc(
    Math.random() * 1440,
    Math.random() * 900,
    Math.random() * 1.8,
    0, 7
  );
  stars.fill();
}

for (let i = 0; i < 36; i++) {
  const col = document.createElement('span');
  col.textContent = Array.from(
    { length: 76 },
    () => '0123ABEJQU'[Math.random() * 10 | 0]
  ).join('\n');
  col.style.animationDuration = `${18 + Math.random() * 20}s`;
  $('rain').append(col);
}

/* ---------- 1. 주파수 탐색 (P1·P2·P3 영상 기준: 주파수 탐색 중 → 탐색 완료 → 유효 신호 감지) ---------- */

const SEARCH = [
  { cls: 'ph-scan',   sec: 3.5, badge: 'SCANNING',        title: '주파수 탐색 중…',  sub: '주변 우주의 전파 신호를 분석하고 있습니다.',         freq: '1398.20' },
  { cls: 'ph-found',  sec: 2.6, badge: 'SEARCH COMPLETE', title: '주파수 탐색 완료', sub: '중성 수소선의 주파수를 찾았습니다.',                 freq: '1420.40575' },
  { cls: 'ph-signal', sec: 6.0, badge: 'SIGNAL DETECTED', title: '유효 신호 감지',   sub: '주변 전파 신호 중 통신 가능성이 있는 신호를 찾는 중입니다.' },
];
const SEARCH_TOTAL = SEARCH.reduce((n, p) => n + p.sec, 0);

const canvas = $('scope');
canvas.width = 2880;           // 선명하게 보이도록 2배 해상도로 그리고
canvas.height = 1800;
const scope = canvas.getContext('2d');
scope.scale(2, 2);             // 좌표는 1440x900 기준

const MONO = '"IBM Plex Mono", Consolas, "Courier New", monospace';
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = t => t * t * (3 - 2 * t);
const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)));
const GREEN = [140, 224, 112];

// 영상에서 읽어 낸 포인터 움직임 (초, x)
const keyed = (frames, t) => {
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    if (t <= frames[i][0]) {
      const [t0, v0] = frames[i - 1], [t1, v1] = frames[i];
      return lerp(v0, v1, (t - t0) / (t1 - t0));
    }
  }
  return frames.at(-1)[1];
};
// 탐색 중(3.5초): 주파수 숫자와 포인터가 함께 상승 → 하강 → 상승해서 1420.40575 MHz 에 안착
// (각 구간은 부드럽게 가속·감속해서 방향이 바뀔 때도 끊기지 않음)
const PTR_STOP_SEC = 2.5;   // 유효 신호 감지(P3) 포인터 속도 기준
const FREQ_SCAN = [[0, 1392], [.85, 1411.5], [1.7, 1389], [3.5, 1420.40575]];   // 1392 → 1411.5 → 1389 → 1420.40575
const MHZ_X = mhz => 360 + (mhz - 1380) * 9;   // 눈금자: 360px = 1380 MHz, 9px = 1 MHz
const keyedSmooth = (frames, t) => {
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    if (t <= frames[i][0]) {
      const [t0, v0] = frames[i - 1], [t1, v1] = frames[i];
      return lerp(v0, v1, smooth((t - t0) / (t1 - t0)));
    }
  }
  return frames.at(-1)[1];
};
const PTR_SIGNAL = [[0, 360], [.5, 360], [.75, 414], [1, 553], [1.25, 753], [1.5, 869], [1.75, 896], [2, 828], [2.25, 666],
  [2.5, 550], [2.75, 548], [3, 574], [3.25, 697], [3.5, 786], [3.75, 807], [4, 768], [4.25, 694], [4.5, 645], [4.75, 691],
  [5, 706], [5.25, 719], [5.5, 723]];

// 배경 별 반짝임 · 별똥별
const SKY = Array.from({ length: 58 }, () => ({
  x: Math.random() * 1440, y: Math.random() * 900,
  r: .5 + Math.random() * 1.5, ph: Math.random() * 6.28, sp: .6 + Math.random() * 1.6,
  c: Math.random() < .2 ? [160, 235, 190] : Math.random() < .2 ? [170, 190, 255] : [255, 255, 255],
}));
let shoot = null;
let nextShoot = 1.2;

function drawSky(t, g = scope) {
  for (const s of SKY) {
    const a = .12 + .7 * (.5 + .5 * Math.sin(t * s.sp + s.ph)) ** 2;
    g.fillStyle = `rgba(${s.c},${a})`;
    g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill();
  }
  if (!shoot && t > nextShoot) {
    shoot = { x: 120 + Math.random() * 1100, y: 340 + Math.random() * 440, t0: t };
    nextShoot = t + 3 + Math.random() * 3;
  }
  if (shoot) {
    const k = (t - shoot.t0) / .9;
    if (k > 1) shoot = null;
    else {
      const ang = .5, len = 100;
      const hx = shoot.x + Math.cos(ang) * 170 * k, hy = shoot.y + Math.sin(ang) * 170 * k;
      const grad = g.createLinearGradient(hx, hy, hx - Math.cos(ang) * len, hy - Math.sin(ang) * len);
      grad.addColorStop(0, `rgba(255,255,255,${.7 * (1 - k)})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = grad; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx - Math.cos(ang) * len, hy - Math.sin(ang) * len); g.stroke();
    }
  }
}

// 1380~1460 MHz 눈금자 (oy: P2 에서는 17px 아래로 내려감)
function drawRuler(oy, alpha) {
  const g = scope;
  g.lineWidth = 1;
  for (let m = 0; m <= 80; m++) {
    const major = m % 10 === 0, mid = m % 5 === 0;
    g.strokeStyle = `rgba(255,255,255,${(major ? .62 : mid ? .4 : .28) * alpha})`;
    g.beginPath();
    g.moveTo(360 + m * 9 + .5, (major ? 656 : mid ? 660 : 670) + oy);
    g.lineTo(360 + m * 9 + .5, 678 + oy);
    g.stroke();
  }
  g.font = `500 12px ${MONO}`;
  g.fillStyle = `rgba(255,255,255,${.58 * alpha})`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 0; k <= 8; k++) g.fillText(String(1380 + k * 10), 360 + k * 90, 695 + oy);
}

function drawPointer(x, top, bottom, color, alpha = 1) {
  const g = scope;
  g.fillStyle = g.strokeStyle = `rgba(${color},${alpha})`;
  g.beginPath(); g.moveTo(x - 7, top); g.lineTo(x + 7, top); g.lineTo(x, top + 9); g.closePath(); g.fill();
  g.fillRect(x - 1, top + 8, 2, bottom - top - 8);
}

let noiseLine = [];
let noiseAt = -1;

// P1 · 주파수 탐색 중: 잡음 파형 + 포인터가 이리저리 움직임
function drawScan(t, fi) {
  const g = scope;
  if (t - noiseAt > .07 || noiseLine.length !== 121) {
    noiseAt = t;
    let y = 0;
    noiseLine = Array.from({ length: 121 }, () => (y = y * .35 + (Math.random() - .5) * 26));
  }
  g.strokeStyle = `rgba(135,135,135,${fi})`; g.lineWidth = 1.7; g.lineJoin = 'round';
  g.beginPath();
  noiseLine.forEach((v, i) => (i ? g.lineTo(360 + i * 6, 561 + v) : g.moveTo(360, 561 + v)));
  g.stroke();

  drawRuler(0, fi);
  // HI·21cm (1420.4 MHz) 표시
  g.fillStyle = `rgba(112,170,100,${fi})`;
  g.font = `700 11px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('HI · 21cm', 723, 633);
  g.fillRect(722.5, 648, 2, 30);
  drawPointer(MHZ_X(keyedSmooth(FREQ_SCAN, t)), 640, 702, [255, 255, 255], fi);
}

// P2 · 주파수 탐색 완료: 1420.4 MHz 에 고정, 초록 사인파가 커짐
function drawFound(t, fi) {
  const g = scope;
  const amp = 24.5 * smooth(clamp01((t - .2) / .8));
  g.strokeStyle = `rgba(140,224,112,${(.4 + .6 * clamp01(t / .9))})`; g.lineWidth = 2; g.lineJoin = 'round';
  g.beginPath();
  for (let x = 0; x <= 720; x += 3) {
    const y = 577.5 - amp * Math.sin(2 * Math.PI * (x - 10 - t * 90) / 120);
    x ? g.lineTo(360 + x, y) : g.moveTo(360, y);
  }
  g.stroke();

  drawRuler(17, fi);
  g.fillStyle = `rgba(140,224,112,${fi})`;
  g.font = `700 11px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('HI · 21cm', 723, 651);
  drawPointer(723.6, 657, 719, GREEN, fi);
}

// 해시 기반 의사난수 (스크롤해도 같은 셀은 같은 값)
const hash = (a, b, c = 0) => {
  const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

// P3 · 유효 신호 감지: 포인터가 훑으면서 워터폴에 협대역 신호가 또렷해지고, 5.5초에 고정
function drawSignal(t, fi) {
  const g = scope;
  const k = t * 5.8 / PTR_STOP_SEC;                 // 원래 5.8초 걸리던 탐색을 2.5초 만에 (워터폴 흐름은 실제 시간)
  const strength = clamp01((k - 2.75) / 2.5);      // 신호 선명도
  const lock = smooth(clamp01((k - 5.3) / .5));    // 포인터 고정
  const ptrX = lock >= 1 ? 723 : keyed(PTR_SIGNAL, k);

  // 주파수 축 (1420.38 ~ 1420.43 MHz)
  g.font = `500 11px ${MONO}`; g.fillStyle = `rgba(255,255,255,${.55 * fi})`; g.textBaseline = 'middle';
  ['1420.38', '1420.39', '1420.40', '1420.41', '1420.42', '1420.43'].forEach((label, k) => {
    g.textAlign = k === 0 ? 'left' : k === 5 ? 'right' : 'center';
    g.fillText(label, k === 0 ? 340 : k === 5 ? 1099 : 340 + k * 152, 421);
  });
  g.textAlign = 'left'; g.fillStyle = `rgba(255,255,255,${.35 * fi})`; g.fillText('MHz', 1108, 421);
  g.lineWidth = 1;
  for (let k = 0; k <= 50; k++) {
    const major = k % 10 === 0;
    g.strokeStyle = `rgba(255,255,255,${(major ? .62 : .26) * fi})`;
    g.beginPath(); g.moveTo(340 + k * 15.2 + .5, major ? 438 : 442); g.lineTo(340 + k * 15.2 + .5, 446); g.stroke();
  }

  // 워터폴
  g.fillStyle = `rgba(5,10,5,${.6 * fi})`; g.strokeStyle = `rgba(140,224,112,${.2 * fi})`;
  g.beginPath(); g.roundRect(340.5, 452.5, 759, 179, 6); g.fill(); g.stroke();
  const shift = Math.floor(t * 6);
  const flick = Math.floor(t * 9);
  const noiseGain = 1 - .28 * lock;
  for (let r = 0; r < 45; r++) {
    const row = r - shift;
    const jitter = (hash(row, 7) - .5) * 3.2 + Math.sin(row * .35) * 1.2;
    for (let c = 0; c < 190; c++) {
      const n = hash(c, row);
      let a = 0, white = 0;
      if (n > .8) a = (.12 + (n - .8) * 1.6) * noiseGain;
      const d = c - 95.7 - jitter;
      const core = Math.exp(-((d / 2.4) ** 2)) * strength;
      const halo = Math.exp(-((d / 7) ** 2)) * strength;
      const m = hash(c, row, flick % 5);
      if (m < .1 + .85 * core) { a = Math.max(a, .35 + .65 * core); white = core; }
      else if (m < .1 + .85 * core + .32 * halo) a = Math.max(a, .25 + .25 * halo);
      if (a <= .02) continue;
      const col = mix(GREEN, [232, 255, 224], clamp01(white * 1.1 - .15));
      g.fillStyle = `rgba(${col},${Math.min(1, a) * fi})`;
      g.fillRect(341 + c * 4, 453 + r * 4, 3, 3);
    }
  }
  g.font = `500 10px ${MONO}`; g.fillStyle = `rgba(255,255,255,${.38 * fi})`; g.textAlign = 'left';
  g.fillText('11:15Z', 348, 498); g.fillText('11:16Z', 348, 618);

  // 스펙트럼 선: 잡음 파형 하나에서 1420.4058 MHz 자리가 초록 봉우리로 솟아오름
  if (t - noiseAt > .09 || noiseLine.length !== 191) {
    noiseAt = t;
    noiseLine = Array.from({ length: 191 }, () => (Math.random() - .5) * 7);
  }
  const peak = 5 + 52 * smooth(clamp01((k - 3.6) / 1.7));
  const ga = (.35 + .65 * strength) * fi;
  const line = g.createLinearGradient(340, 0, 1100, 0);
  const gray = `rgba(185,195,185,${.42 * fi})`, green = `rgba(140,224,112,${ga})`;
  const at = x => (x - 340) / 760;
  line.addColorStop(0, gray);
  line.addColorStop(at(684), gray);
  line.addColorStop(at(702), green);
  line.addColorStop(at(746), green);
  line.addColorStop(at(764), gray);
  line.addColorStop(1, gray);
  g.strokeStyle = line; g.lineWidth = 1.6; g.lineJoin = 'round';
  g.beginPath();
  noiseLine.forEach((v, i) => {
    const x = 340 + i * 4;
    const bump = Math.exp(-(((x - 724) / 11.5) ** 2) / 2 * 1.2);
    const y = 692 + v * (1 - bump) - peak * bump;   // 봉우리 근처는 잡음이 잦아들고 선 자체가 솟음
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  });
  g.stroke();

  // 포인터 (훑을 땐 흰색 → 고정되면 초록)
  const pc = mix([255, 255, 255], [168, 225, 156], lock);
  drawPointer(ptrX, 434, 710, pc, fi);

  // 고정 후 표시: 대역폭 괄호, 신호 정보, VALID SIGNAL
  if (lock > 0) {
    g.strokeStyle = `rgba(140,224,112,${lock})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(695, 717); g.lineTo(695, 725); g.lineTo(753.5, 725); g.lineTo(753.5, 717); g.stroke();
  }
  const info = smooth(clamp01((k - 5.6) / .6));
  g.font = `700 11px ${MONO}`; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.letterSpacing = '1.3px';
  g.fillStyle = `rgba(140,224,112,${info})`;
  g.fillText('NARROWBAND  ·  1420.4058 MHz  ·  S/N 30', 724, 737);
  g.textAlign = 'right';
  g.fillStyle = `rgba(${mix([235, 235, 235], GREEN, lock)},${fi})`;
  g.fillText('VALID SIGNAL', 1100, 735);
  const w = g.measureText('VALID SIGNAL').width;   // 글자 간격 포함 폭
  g.letterSpacing = '0px';
  g.fillStyle = `rgba(140,224,112,${fi})`;
  g.shadowColor = 'rgba(140,224,112,.8)'; g.shadowBlur = 8;
  g.beginPath(); g.arc(1100 - w - 14, 735, 4.5, 0, 7); g.fill();
  g.shadowBlur = 0;
}

let searchT0 = 0;
let searchPhase = -1;

// 주파수 숫자: 포인터와 같은 FREQ_SCAN 을 따라 움직이다가 '탐색 완료'에서 1420.40575 MHz 고정
let freqShown = '';

function updateFreq(i, t) {
  let text;
  if (i === 0) text = keyedSmooth(FREQ_SCAN, t).toFixed(5);   // 매 프레임 연속으로 변함
  else if (i === 1) text = SEARCH[1].freq;                     // 고정 (1420.40575)
  else return;
  if (text === freqShown) return;
  freqShown = text;
  $('p-freq').innerHTML = `${text}<small>MHz</small>`;
}

function enterPhase(i) {
  const p = SEARCH[i];
  searchPhase = i;
  noiseLine = [];
  noiseAt = -1;
  $('s-search').className = `screen active ${p.cls}`;
  $('p-badge').textContent = p.badge;
  $('p-title').textContent = p.title;
  $('p-sub').textContent = p.sub;
  // 탐색 중 → 탐색 완료는 숫자가 이어지도록 지우지 않음
  if (i !== 1) {
    $('p-freq').innerHTML = '';
    freqShown = '';
  }

  // 문구가 부드럽게 나타나도록 애니메이션 다시 시작
  const box = $('p-text');
  box.style.animation = 'none';
  void box.offsetWidth;
  box.style.animation = '';
}

(function draw(now) {
  requestAnimationFrame(draw);
  if (stage !== 'search') return;

  const el = (now - searchT0) / 1000;
  if (el >= SEARCH_TOTAL) return setStage('arrived');   // 유효 신호 감지 직후 '응답이 도착했어요' 로

  let i = 0, start = 0;
  while (i < SEARCH.length - 1 && el >= start + SEARCH[i].sec) start += SEARCH[i++].sec;
  if (i !== searchPhase) enterPhase(i);

  const t = el - start;
  const fi = smooth(clamp01(t / .5));
  scope.clearRect(0, 0, 1440, 900);
  drawSky(el);
  [drawScan, drawFound, drawSignal][i](t, fi);
  updateFreq(i, t);
})(0);

async function openCamera() {
  if (
    !CONFIG.myCam ||
    stream ||
    !navigator.mediaDevices
  ) return;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720 },
      audio: false,
    });

    all('video.me').forEach(v => {
      v.srcObject = stream;
      v.classList.add('live');
      v.play().catch(() => {});
    });

  } catch (err) {
    console.warn('웹캠을 열 수 없습니다', err);
  }
}

$('btn-start').onclick = () => {
  setStage('search');
  openCamera();
  searchT0 = performance.now();
  searchPhase = -1;
};

/* ---------- 2. 응답 도착 ---------- */

$('btn-arrived').onclick = () => {
  setStage('access');
  $('access-input').focus();
};

$('access-input').oninput = e => {
  e.target.value = e.target.value.replace(/\D/g, '');
};

$('access-form').onsubmit = async e => {
  e.preventDefault();

  const input = $('access-input');
  if (!input.value || input.readOnly) return;

  const my = run;
  input.readOnly = true;
  $('access-msg').textContent = '확인 중...';
  $('access-progress').classList.add('run');

  await sleep(1500);
  if (my !== run) return;

  if (input.value === '11') return setStage('rules');

  $('access-progress').classList.remove('run');
  $('access-msg').textContent =
    '신호가 일치하지 않습니다. 다시 입력해 주세요.';
  input.value = '';
  input.readOnly = false;
};

/* ---------- 3. 외계어 변환기 ---------- */

$('pr-cipher').innerHTML = '<i>?</i>'.repeat(18);
let practiceDone = false;

$('btn-rules').onclick = () => {
  setStage('practice');
  practiceDone = false;
  $('s-practice').classList.remove('error');
  $('device').classList.remove('error', 'used');
  $('practice-error').hidden = true;
  $('practice-input').focus();
  // 30초가 지나면 변환기 오류
  countdown(CONFIG.practiceSec, $('practice-timer'), practiceError);
};

async function typeOut(text) {
  const my = run;

  for (let i = 1; i <= text.length && my === run; i++) {
    $('practice-result').textContent = text.slice(0, i);
    await sleep(60);
  }
}

// 변환기 1회 사용·30초 경과·'바로 채팅 시작' → 눈과 변환기가 붉게 물들고 오류 → 통신 시작 안내
async function practiceError() {
  if (stage !== 'practice' || practiceDone) return;
  practiceDone = true;
  clearInterval(ticker);

  const my = run;
  $('practice-input').blur();
  $('s-practice').classList.add('error');
  $('device').classList.add('error');
  $('practice-error').hidden = false;
  $('btn-to-chat').disabled = true;

  await sleep(CONFIG.practiceErrorMs);
  if (my === run) startNotice();
}

$('practice-form').onsubmit = async e => {
  e.preventDefault();

  const input = $('practice-input');
  const button = e.target.querySelector('button');
  const text = input.value.trim();

  if (!text || button.disabled || practiceDone) return;

  const my = run;
  input.readOnly = button.disabled = true;

  try {
    const alien = await Api.translate(text);
    if (my !== run || practiceDone) return;

    $('device').classList.add('used');
    // 변환해 본 문장의 단어는 전부 사전에 자동 등록 (뜻은 입력한 한국어 단어)
    register(alien, text.split(/\s+/));
    await typeOut(alien);
    if (my !== run) return;

    // 변환 결과를 읽을 시간을 준 뒤 오류 발생 (딱 1회 사용)
    await sleep(CONFIG.practiceDoneHoldMs);
    if (my === run) practiceError();

  } catch (err) {
    console.warn(err);
    if (my !== run) return;

    input.readOnly = button.disabled = false;
    $('practice-result').textContent =
      '신호가 불안정합니다. 다시 시도해 주세요.';
  }
};

// 바로 채팅 시작: 변환기 오류 연출을 먼저 보여준 뒤 통신 시작 안내로
$('btn-to-chat').onclick = () => practiceError();

// 안내 화면 하단 점 로딩바 (점 개수)
const NOTICE_DOTS = 22;
function buildNoticeDots() {
  const bar = document.querySelector('#s-notice .n-bar');
  if (bar.children.length) return;
  bar.style.setProperty('--n', NOTICE_DOTS);
  for (let i = 0; i < NOTICE_DOTS; i++) {
    const dot = document.createElement('i');
    dot.style.setProperty('--i', i);
    bar.append(dot);
  }
}

// 통신 시작 안내 화면 배경: 주파수 탐색 때와 같은 반짝이는 별·별똥별
const noticeSky = $('notice-sky');
noticeSky.width = 2880;
noticeSky.height = 1800;
const noticeG = noticeSky.getContext('2d');
noticeG.scale(2, 2);
let noticeT0 = 0;

(function drawNoticeSky(now) {
  requestAnimationFrame(drawNoticeSky);
  if (stage !== 'notice') return;
  noticeG.clearRect(0, 0, 1440, 900);
  drawSky((now - noticeT0) / 1000, noticeG);
})(0);

// 오류 후 '외계인이 통신을 시작했습니다' 안내 → 채팅 시작
function startNotice() {
  if (stage !== 'practice') return;

  setStage('notice');
  noticeT0 = performance.now();
  shoot = null;
  nextShoot = 1.2;
  $('s-notice').style.setProperty('--notice-sec', `${CONFIG.noticeSec}s`);
  buildNoticeDots();

  const my = run;
  sleep(CONFIG.noticeSec * 1000).then(() => {
    if (my === run) startChat();
  });
}

/* ---------- 영상 ---------- */

const video = $('video');
let videoEnd = null;   // 지금 재생 중인 영상을 끝내는 함수 (scanHeart 에서도 사용)
let videoToken = 0;    // playVideo 호출 번호: 가장 최근 호출만 화면·핸들러를 바꿀 수 있음

function playVideo(key) {
  videoEnd?.();
  const token = ++videoToken;               // 이번 호출의 번호
  const glitch = $('video-glitch');
  glitch.hidden = false;
  video.hidden = true;
  $('video-label').textContent = '';

  if (!CONFIG.videos[key]) return Promise.resolve();
  const { src } = CONFIG.videos[key];
  const loop = key === 'idle';

  return new Promise(resolve => {
    const finish = () => {
      if (token !== videoToken) return resolve();   // 지난 호출이면 핸들러 건드리지 않음
      videoEnd = null;
      video.onended = video.onerror = video.onplaying = null;
      video.hidden = true;
      glitch.hidden = false;
      resolve();
    };
    const fail = (e) => {
      if (token !== videoToken) return;              // AbortError 등 지난 호출의 실패는 무시
      if (e?.name === 'AbortError') return;
      if (loop) { setTimeout(() => token === videoToken && playVideo('idle'), 2000); return; } // idle 재시도
      finish();
    };

    videoEnd = finish;
    video.loop = loop;
    video.onplaying = () => {
      if (token !== videoToken) return;
      video.hidden = false;
      glitch.hidden = true;
    };
    video.onended = finish;
    video.onerror = fail;
    video.src = src;
    video.play().catch(fail);

    if (loop) { videoEnd = null; resolve(); }
  });
}

async function react(key) {
  const my = run;
  const p = playVideo(key);
  const token = videoToken;   // 이 반응 영상의 호출 번호
  await p;
  // 끝나기 전에 다른 영상이 호출됐으면 idle 로 덮어쓰지 않음
  if (my === run && token === videoToken) playVideo('idle');
}

/* ---------- 4. 채팅 및 사전 ---------- */

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function addMessage(who, text, { quote, registerWords = true, photo, caption } = {}) {
  const msg = el('div', `msg ${who}`);

  if (who === 'system') {
    msg.textContent = text;
  } else {
    const meta = el('div', 'meta', who === 'alien' ? '● 외계인' : '');
    const time = el('time', '', new Date().toTimeString().slice(0, 5));

    meta.append(time);
    if (who === 'me') meta.append('나');

    const bubble = el('div', 'bubble');

    if (quote) {
      const q = el('div', 'quote');

      quote.forEach(w =>
        q.append(el(
          'span',
          w.correct ? 'ok' : 'no',
          w.correct ? `${w.text} ` : `${w.text}[?] `
        ))
      );

      bubble.append(q);
    }

    if (photo) {
      bubble.classList.add('photo');

      const img = el('img');
      img.src = photo;
      img.alt = caption ? `${caption} 사진` : '인식한 물체 사진';
      bubble.append(img);
      if (caption) bubble.append(el('div', 'cap', caption));
    }

    if (text) bubble.append(el('div', '', text));
    msg.append(meta, bubble);
  }

  $('log').append(msg);
  $('log').scrollTop = $('log').scrollHeight;

  if (who === 'alien' && text && registerWords) register(text);
}

// meanings: 단어별로 미리 채울 뜻 (변환기에서 직접 변환해 본 문장은 한국어 뜻을 같이 넣음)
const onlyLetters = t => t.replace(/[^\p{L}\p{N}]/gu, '');

function register(sentence, meanings = []) {
  sentence
    .split(/\s+/)
    .map((w, i) => [w.replace(/[^\p{L}\p{N}]/gu, ''), onlyLetters(meanings[i] || '')])
    .filter(([w]) => w)
    .forEach(([word, meaning]) => {
      if (dict.has(word)) return;

      const li = el('li');
      const memo = el('input');

      memo.maxLength = 20;
      memo.placeholder = '뜻을 추측해 적기';
      memo.setAttribute('aria-label', `${word}의 뜻 메모`);

      memo.onkeydown = e => {
        if (e.key === 'Enter' && !e.isComposing) memo.blur();
      };

      // 뜻을 적으면 변환기로 확인해서 맞으면 초록, 틀리면 빨강
      memo.onchange = () => checkMeaning(word, memo);

      // 잘못 입력한 단어는 X 로 삭제
      const del = el('button', 'dict-del', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', `${word} 삭제`);
      del.onclick = () => {
        li.remove();
        dict.delete(word);
      };

      li.append(el('span', '', word), '=', memo, del);
      $('dict-list').append(li);
      dict.set(word, memo);

      if (meaning) {
        memo.value = meaning;
        checkMeaning(word, memo);
      }
    });
}


async function checkMeaning(word, memo) {
  const guess = onlyLetters(memo.value);
  const token = (memo._token = (memo._token || 0) + 1);

  memo.classList.remove('ok', 'bad');
  if (!guess) return;

  try {
    const alien = await Api.translate(guess);
    if (token !== memo._token || !memo.isConnected) return;

    memo.classList.add(onlyLetters(alien) === word ? 'ok' : 'bad');

  } catch (err) {
    console.warn('[Dict] 뜻 확인 실패:', err);
  }
}

$('dict-add').onsubmit = e => {
  e.preventDefault();

  const word = $('dict-new').value.trim().replace(/[^\p{L}\p{N}]/gu, '');

  if (!word) return;

  register(word);
  dict.get(word).focus();
  $('dict-new').value = '';
};

function closeDict() {
  $('dict').hidden = true;
  $('s-decode').classList.remove('dict-open');
}

// 최종 미션 화면에서는 사전이 화면 중앙 아래에 열리고 본문이 위로 올라감 (figma 06-1)
const toggleDict = () => {
  if (!$('dict').hidden) return closeDict();

  const final = stage === 'decode';
  $('dict').classList.toggle('final', final);
  // 최종 미션에서는 열람만 가능 (뜻 수정·단어 삭제 불가)
  dict.forEach(memo => {
    memo.readOnly = final;
    memo.placeholder = final ? '—' : '뜻을 추측해 적기';
  });
  $('s-decode').classList.toggle('dict-open', final);
  $('dict').hidden = false;
};

$('btn-dict').onclick = $('btn-dict2').onclick = toggleDict;
$('dict-close').onclick = toggleDict;

function setBusy(value) {
  busy = value;
  $('chat-send').disabled = $('btn-object').disabled = value;
  all('#examples .chip').forEach(c => { c.disabled = value; });
}

function startChat() {
  if (stage !== 'notice') return;

  setStage('chat');
  setBusy(true);

  const my = run;
  const timer = $('chat-timer');

  const startTimer = () => {
    timer.classList.remove('paused');
    countdown(CONFIG.chatSec, timer, startDecode);
  };

  // 튜토리얼 동안에는 타이머를 멈춰 두고, 끝나면 시작
  timer.classList.toggle('paused', CONFIG.tutorialOn);

  if (CONFIG.tutorialOn) timer.textContent = fmtTime(CONFIG.chatSec);
  else startTimer();

  playVideo('intro').then(async () => {
    if (my !== run) return;

    playVideo('idle');
    addMessage('alien', CONFIG.greeting);

    if (CONFIG.tutorialOn) {
      await runTutorial();
      if (my !== run) return;
      startTimer();
    }

    setBusy(false);
    $('chat-input').focus();
  });
}

/* ---------- 튜토리얼 ---------- */

// 하이라이트할 요소 (디자인 기준 1440x900 좌표로 환산해서 사용)
const TUT_TARGETS = {
  input: () => [$('chat-input'), $('chat-send')],
  object: () => [$('btn-object')],
  dict: () => [$('btn-dict')],
  myview: () => [$('my-view')],
  end: () => [document.querySelector('#s-chat .end-call')],
};

function designRect(els) {
  const app = $('app').getBoundingClientRect();
  const k = app.width / 1440;
  const rects = els.map(e => e.getBoundingClientRect());
  const l = Math.min(...rects.map(r => r.left));
  const t = Math.min(...rects.map(r => r.top));
  const r = Math.max(...rects.map(r => r.right));
  const b = Math.max(...rects.map(r => r.bottom));

  return { x: (l - app.left) / k, y: (t - app.top) / k, w: (r - l) / k, h: (b - t) / k };
}

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

function runTutorial() {
  const my = run;
  const { steps } = CONFIG.tutorial;
  const spot = $('tut-spot');
  const tip = $('tut-tip');
  const num = $('tut-num');
  let i = 0;   // 클릭 없이 바로 1단계부터 시작

  $('chat-input').blur();
  $('tutorial').hidden = false;

  return new Promise(resolve => {
    const end = () => {
      $('tutorial').hidden = true;
      resolve();
    };

    const render = () => {
      if (my !== run) return end();

      const first = i < 0;
      const last = i === steps.length - 1;

      $('tut-dots').innerHTML = steps.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('');
      $('tut-count').textContent = first ? '' : `${i + 1} / ${steps.length}`;
      $('tut-next').innerHTML =
        `${first ? '튜토리얼 시작' : last ? '게임 시작' : '다음'}<svg><use href="#i-arrow"/></svg>`;

      spot.hidden = tip.hidden = num.hidden = first;
      if (first) return $('tut-next').focus();

      const s = steps[i];
      const pad = 5;
      const t = designRect(TUT_TARGETS[s.target]());
      const R = { x: t.x - pad, y: t.y - pad, w: t.w + pad * 2, h: t.h + pad * 2 };

      Object.assign(spot.style, {
        left: `${R.x}px`, top: `${R.y}px`, width: `${R.w}px`, height: `${R.h}px`,
      });
      spot.style.borderRadius = s.target === 'end' ? '50%' : '';
      Object.assign(num.style, { left: `${R.x - 10}px`, top: `${R.y - 10}px` });
      num.textContent = i + 1;

      $('tut-step').textContent = `STEP ${i + 1} / ${steps.length}`;
      $('tut-title').textContent = s.title;
      $('tut-desc').textContent = s.desc;
      tip.className = '';

      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const gap = 22;
      let x, y;

      if (s.place === 'top') {
        x = clamp(s.align === 'right' ? R.x + R.w - w : R.x, 12, 1428 - w);
        y = R.y - gap - h;
        tip.classList.add('down');
        tip.style.setProperty('--tx', `${clamp(R.x + R.w / 2 - x, 28, w - 28)}px`);
      } else {
        x = s.place === 'left' ? R.x - gap - w : R.x + R.w + gap;
        y = clamp(R.y + R.h / 2 - h / 2, 32, 888 - h);
        tip.classList.add(s.place === 'left' ? 'right' : 'left');
        tip.style.setProperty('--ty', `${clamp(R.y + R.h / 2 - y, 20, h - 20)}px`);
      }

      Object.assign(tip.style, { left: `${x}px`, top: `${y}px` });
      $('tut-next').focus();
    };

    const next = () => {
      if (++i >= steps.length) return end();
      render();
    };

    // '다음' 버튼뿐 아니라 화면 어디를 클릭해도 다음 단계로 (건너뛰기 버튼만 예외)
    $('tut-skip').onclick = e => { e.stopPropagation(); end(); };
    $('tut-next').onclick = null;
    $('tutorial').onclick = next;

    render();
  });
}

async function sendChat(text) {
  if (!text || busy || stage !== 'chat') return;

  const my = run;
  setBusy(true);
  addMessage('me', text);

  try {
    const { result, words, reply } = await Api.judge(text);
    if (my !== run) return;

    register(words.filter(w => w.correct).map(w => w.text).join(' '));

    if (result === 'all_correct') {
      react('happy');
    } else if (result === 'partial') {
      react('surprised');
    } else {
      react('curious');
    }

    addMessage('alien', reply, { registerWords: false });

  } catch (err) {
    console.warn(err);
    if (my !== run) return;

    addMessage('system', '신호가 불안정합니다. 다시 보내 주세요.');
    $('chat-input').value = text;
  }

  setBusy(false);
}

$('chat-form').onsubmit = e => {
  e.preventDefault();

  const text = $('chat-input').value.trim();
  if (!text || busy || stage !== 'chat') return;

  $('chat-input').value = '';
  sendChat(text);
};

// 사전 버튼 왼쪽의 예시 문장: 누르면 그대로 전송
CONFIG.examples.forEach((text, i) => {
  const chip = el('button', 'chip');
  chip.type = 'button';
  chip.append(el('em', '', `예시 ${i + 1}`), el('span', '', text));
  chip.onclick = () => sendChat(text);
  $('examples').append(chip);
});

/* ---------- 내 영상 및 손하트 인식 ---------- */

// 손하트 등 일반 용도의 웹캠 프레임 추출
function grabFrame(cam, canvas) {
  canvas.width = Math.min(640, cam.videoWidth);
  canvas.height = Math.round(canvas.width * cam.videoHeight / cam.videoWidth);
  canvas.getContext('2d').drawImage(cam, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .85);
}

// 물체 인식은 기존 서버 ROI와 동일한 중앙 65% 정사각형만 전송한다.
function grabObjectRoi(cam, canvas, size = 224, ratio = 0.65) {
  const side = Math.min(cam.videoWidth, cam.videoHeight) * ratio;
  const sx = (cam.videoWidth - side) / 2;
  const sy = (cam.videoHeight - side) / 2;
  canvas.width = canvas.height = size;
  canvas.getContext('2d').drawImage(
    cam, sx, sy, side, side, 0, 0, size, size
  );
  return canvas.toDataURL('image/jpeg', 0.7);
}

let heartScan = 0;
let heartPending = false;
let heartCooldownUntil = 0;

let hands = null;
let handLandmarks = [];

// MediaPipe 초기화
function initHands() {
  if (hands) return true;

  if (typeof Hands === 'undefined') {
    console.warn('[Heart] MediaPipe 로딩 실패');
    return false;
  }

  try {
    hands = new Hands({
      locateFile: file =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`
    });

    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 0,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    hands.onResults(results => {
      handLandmarks = results.multiHandLandmarks || [];
    });

    console.log('[Heart] MediaPipe 초기화 완료');
    return true;

  } catch (err) {
    hands = null;
    console.warn('[Heart] 초기화 오류:', err);
    return false;
  }
}

// 양손 하트 판정
function isTwoHandHeart(landmarks, cam) {
  if (landmarks.length !== 2) return false;

  const [a, b] = landmarks;

  const dist = (p, q) => Math.hypot(
    (p.x - q.x) * cam.videoWidth,
    (p.y - q.y) * cam.videoHeight
  );

  const palm = (
    dist(a[0], a[9]) +
    dist(b[0], b[9])
  ) / 2;

  if (!palm) return false;

  const indexRatio = dist(a[8], b[8]) / palm;
  const thumbRatio = dist(a[4], b[4]) / palm;

  const indexY = (a[8].y + b[8].y) / 2;
  const thumbY = (a[4].y + b[4].y) / 2;

  const heightRatio =
    (thumbY - indexY) * cam.videoHeight / palm;

  const detected =
    indexRatio < 0.4 &&
    thumbRatio < 0.4 &&
    heightRatio > 0.5;

  console.log('[Heart Detail]', {
    indexRatio: indexRatio.toFixed(3),
    thumbRatio: thumbRatio.toFixed(3),
    heightRatio: heightRatio.toFixed(3),
    detected
  });

  return detected;
}

// 분할 화면에서만 손하트 인식
async function scanHeart(token) {
  if (!initHands()) return;

  let hits = 0;
  let latched = false;

  const cam = document.querySelector('#split video.me');

  console.log('[Heart] 인식 시작');

  while (
    token === heartScan &&
    stage === 'chat' &&
    !$('split').hidden
  ) {
    if (
      !busy &&
      $('capture').hidden &&
      !videoEnd &&
      !heartPending &&
      Date.now() >= heartCooldownUntil &&
      cam?.videoWidth &&
      stream?.getVideoTracks().some(
        t => t.enabled && t.readyState === 'live'
      )
    ) {
      heartPending = true;

      try {
        handLandmarks = [];

        await hands.send({ image: cam });

        if (
          token !== heartScan ||
          stage !== 'chat' ||
          $('split').hidden
        ) return;

        const detected = isTwoHandHeart(handLandmarks, cam);

        console.log(
          '[Heart]',
          '감지된 손:', handLandmarks.length,
          '손하트 여부:', detected,
          '연속 인식:', hits
        );

        if (
          busy ||
          !$('capture').hidden ||
          videoEnd ||
          !stream?.getVideoTracks().some(
            t => t.enabled && t.readyState === 'live'
          )
        ) {
          hits = 0;

        } else if (!detected) {
          hits = 0;
          latched = false;

        } else if (!latched && ++hits >= 2) {
          latched = true;
          hits = 0;

          console.log('[Heart] 손하트 인식 성공! 영상 재생');

          await heart();

          heartCooldownUntil = Date.now() + 5000;
        }

      } catch (err) {
        hits = 0;
        console.warn('[Heart] 인식 오류:', err);

      } finally {
        heartPending = false;
      }

    } else {
      hits = 0;
    }

    await sleep(500);
  }

  console.log('[Heart] 인식 종료');
}

// 분할 화면 열기
$('my-view').onclick = () => {
  $('split-alien').prepend(video);
  $('split').hidden = false;

  if (!CONFIG.mock && CONFIG.myCam) {
    scanHeart(++heartScan);
  }
};

// 분할 화면 닫기
function closeSplit() {
  heartScan++;

  $('video-label').before(video);
  $('split').hidden = true;

  if (video.src) video.play().catch(() => {});
}

document.querySelector('.split-close').onclick = closeSplit;

// 외계인 손하트 영상 재생
function heart() {
  if (stage === 'chat' && !$('split').hidden && !busy) {
    return react('heart');
  }
}

/* ---------- 물체 인식 ---------- */

// 브라우저의 공유 웹캠에서 프레임을 추출해 기존 HTTP CLIP API로 전송
let objectScan = 0;
let objectPending = false;
const OBJECT_CONFIRM_HITS = 3;

// 우측 하단 외계인 캠: 물체 인식 화면이 열려 있는 동안 stare 영상 반복
const capAlien = $('cap-alien-video');

function playCapAlien(on) {
  if (on) {
    const src = CONFIG.videos.idle.src;
    if (!capAlien.src.endsWith(src)) capAlien.src = src;
    capAlien.play().catch(() => {});
  } else {
    capAlien.pause();
  }
}

function closeCapture() {
  playCapAlien(false);
  objectScan++;
  $('capture').hidden = true;
  $('capture').classList.remove('done');
  $('cap-state').lastElementChild.textContent = '인식 중';
}

// 받침 유무에 따라 을/를
const eulReul = w => {
  const c = w.charCodeAt(w.length - 1) - 0xAC00;
  return c >= 0 && c < 11172 && c % 28 ? '을' : '를';
};

// 웹캠 화면에도 인식 완료를 표시 (figma 04-5)
async function markRecognized(name, word, confidence) {
  const label = CONFIG.objectNames?.[name] || name || '물체';
  const raw = Number(confidence);
  const pct = Number.isFinite(raw) && confidence !== null && confidence !== ''
    ? Math.round(raw <= 1 ? raw * 100 : raw)
    : null;

  $('cap-name').textContent = label;
  $('cap-pct').textContent = pct === null ? '' : `${pct}%`;
  $('cap-toast-text').textContent = `${label}${eulReul(label)} 알아봤어요`;
  $('cap-word').textContent = `${word}!`;
  $('cap-state').lastElementChild.textContent = '인식 완료';
  $('capture').classList.add('done');

  await sleep(CONFIG.recognizedHoldMs);
}

async function scanObject(token) {
  const cam = document.querySelector('#capture video.me');
  const canvas = document.createElement('canvas');
  const thumbCanvas = document.createElement('canvas');
  const active = () => token === objectScan && stage === 'chat' && !$('capture').hidden;
  const cameraReady = () => cam?.videoWidth && stream?.getVideoTracks().some(
    t => t.enabled && t.readyState === 'live'
  );

  let candidate = null;
  let hits = 0;
  let calls = 0;
  let lastCallAt = 0;
  let previousThumb = null;
  let errorBackoff = 1000;
  const sessionStartedAt = Date.now();
  const MAX_CALLS = 20;
  const MAX_SESSION_MS = 30000;
  const IDLE_RECHECK_MS = 3000;
  const SCAN_INTERVAL_MS = 1500;
  let cycleDelay = SCAN_INTERVAL_MS;

  function hasMeaningfulFrameChange() {
    thumbCanvas.width = thumbCanvas.height = 32;
    const ctx = thumbCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(cam, 0, 0, 32, 32);
    const rgba = ctx.getImageData(0, 0, 32, 32).data;
    const gray = new Uint8Array(1024);
    for (let i = 0; i < 1024; i++) {
      gray[i] = (rgba[i * 4] + rgba[i * 4 + 1] + rgba[i * 4 + 2]) / 3;
    }
    if (!previousThumb) {
      previousThumb = gray;
      return true;
    }
    let difference = 0;
    for (let i = 0; i < 1024; i++) {
      difference += Math.abs(gray[i] - previousThumb[i]);
    }
    previousThumb = gray;
    return difference / 1024 > 12;
  }

  while (active()) {
    if (document.visibilityState !== 'visible') {
      await sleep(1000);
      continue;
    }
    if (Date.now() - sessionStartedAt >= MAX_SESSION_MS || calls >= MAX_CALLS) {
      $('cap-guide').textContent = '인식 시간이 종료되었습니다. 다시 시도하려면 물체 인식 창을 닫고 다시 열어주세요.';
      return;
    }

    if (!cameraReady()) {
      candidate = null;
      hits = 0;
      $('cap-guide').textContent = '웹캠을 사용할 수 없습니다. 카메라를 확인해 주세요.';
      await sleep(500);
      continue;
    }

    if (!busy && !objectPending) {
      const changed = hasMeaningfulFrameChange();
      const idleRetryDue = Date.now() - lastCallAt >= IDLE_RECHECK_MS;
      // 후보 확인 중에는 프레임 차이와 무관하게 연속 추론한다.
      if (candidate || changed || idleRetryDue || calls === 0) {
        objectPending = true;
        try {
          $('cap-guide').textContent = '지금 화면에 물건을 보여주세요';
          const result = await Api.recognize(grabObjectRoi(cam, canvas));
          calls++;
          lastCallAt = Date.now();
          errorBackoff = 1000;
          if (!active()) return;
          console.log('[Object]', result, 'calls:', calls);
          if (!busy && cameraReady() && result?.object && result?.alien) {
            hits = candidate === result.object ? hits + 1 : 1;
            candidate = result.object;
            console.log('[Object] confirmation:', candidate, hits, '/', OBJECT_CONFIRM_HITS);
            if (hits >= OBJECT_CONFIRM_HITS) {
              await showObject(
                result.object,
                result.alien,
                result.confidence ?? result.score
              );
              return;
            }
          } else {
            candidate = null;
            hits = 0;
          }
        } catch (err) {
          if (!active()) return;
          calls++;
          lastCallAt = Date.now();
          candidate = null;
          hits = 0;
          console.warn('[Object] 인식 오류:', err);
          $('cap-guide').textContent = '신호가 불안정합니다. 다시 시도 중…';
          cycleDelay = errorBackoff;
          errorBackoff = Math.min(errorBackoff * 2, 8000);
        } finally {
          objectPending = false;
        }
      }
    }
    await sleep(cycleDelay);
    cycleDelay = SCAN_INTERVAL_MS;
  }
}

$('btn-object').onclick = () => {
  if (busy) return;
  closeDict();
  $('capture').classList.remove('done');
  $('capture').hidden = false;
  $('cap-guide').textContent = '지금 화면에 물건을 보여주세요';
  playCapAlien(true);
  document.activeElement.blur();
  if (!CONFIG.mock) scanObject(++objectScan);
};

$('cap-close').onclick = closeCapture;

// 물체 인식 결과 처리
// 인식 순간의 웹캠 화면을 가운데 정방형으로 잘라 JPEG 로 저장 (화면에 보이던 거울상 그대로)
function snapshotSquare(cam, size = 360) {
  if (!cam?.videoWidth) return null;

  const side = Math.min(cam.videoWidth, cam.videoHeight);
  const c = document.createElement('canvas');
  c.width = c.height = size;

  const g = c.getContext('2d');
  g.translate(size, 0);
  g.scale(-1, 1);
  g.drawImage(
    cam,
    (cam.videoWidth - side) / 2, (cam.videoHeight - side) / 2, side, side,
    0, 0, size, size
  );
  return c.toDataURL('image/jpeg', .85);
}

async function showObject(name, word, confidence) {
  const my = run;
  const shot = snapshotSquare(document.querySelector('#capture video.me'));

  setBusy(true);

  // 인식 완료를 웹캠 화면에서 잠깐 보여준 뒤 채팅으로 돌아감
  if (name && word && !$('capture').hidden) {
    await markRecognized(name, word, confidence);
    if (my !== run) return;
  }

  closeCapture();

  // 내가 보낸 채팅: 인식 순간의 사진 + 물체 이름
  if (shot || name) {
    addMessage('me', '', {
      photo: shot,
      caption: CONFIG.objectNames?.[name] || name,
    });
  }

  try {
    if (name && word) {
      // 물체별 반응 영상 (CONFIG.videos[물체 이름])
      const p = playVideo(name);
      const token = videoToken;

      addMessage('alien', word);


      await p;

      if (my !== run) return;

      if (token === videoToken) playVideo('idle');   // 도중에 다른 영상이 시작됐으면 덮어쓰지 않음

    } else {
      react('curious');
      addMessage('alien', CONFIG.notUnderstood);
    }

  } catch (err) {
    console.warn(err);

    if (my !== run) return;

    playVideo('idle');
    addMessage('system', '신호가 불안정합니다. 다시 시도해 주세요.');

  } finally {
    if (my === run) setBusy(false);
  }
}

// Mock 테스트용 키보드 이벤트 처리
Api.onEvent(msg => {
  if (msg.type === 'gesture' && msg.gesture === 'heart') {
    heart();
  }

  if (
    msg.type === 'object_detected' &&
    stage === 'chat' &&
    !busy &&
    !$('capture').hidden
  ) {
    showObject(
      msg.object,
      msg.alien || CONFIG.objects[msg.object],
      msg.confidence
    );
  }
});

/* ---------- 5. 최종 미션 ---------- */

function startDecode() {
  if (stage === 'decode' || stage === 'ending') return;

  setStage('decode');
  closeCapture();
  closeSplit();
  video.pause();

  $('final-message').textContent = CONFIG.finalMessage;
  $('decode-input').focus();

  countdown(
    CONFIG.decodeSec,
    $('decode-timer'),
    () => finish('')
  );
}

$('decode-form').onsubmit = e => {
  e.preventDefault();

  const text = $('decode-input').value.trim();

  if (text && stage === 'decode') {
    finish(text);
  }
};

/* ---------- 6. 최종 기록 ---------- */

async function finish(text) {
  setStage('ending');

  stream?.getTracks().forEach(t => t.stop());

  const my = run;
  $('ending-head').textContent = '기록을 불러오는 중…';

  const success = text ? await Api.decode(text) : false;   // 서버(Gemini) 판정 또는 로컬 규칙 중 하나라도 맞으면 성공

  await sleep(2000);
  if (my !== run) return;

  $('s-ending').classList.add(success ? 'success' : 'fail');

  $('ending-signal').textContent = CONFIG.finalMessage;

  $('ending-head').textContent = success
    ? '100년 전, 한 사람이 이 신호를'
    : '100년 전, 인류는 이 신호를';

  $('ending-quote').textContent = `「${text || '기록 없음'}」`;
  $('ending-quote').hidden = false;

  $('ending-body').textContent = success
    ? '(으)로 완벽히 해독해냈다.\n덕분에 인류는 100년 동안 그날을 위해 모든 대비를 끝낸 후 그들을 맞이할 수 있었다.'
    : '(으)로 기록했다.\n예고를 알아차리지 못한 탓에 인류는 아무런 준비를 하지 못한 상태로 그들을 만나게 되었다.';

  $('btn-restart').hidden = false;
  $('btn-show-rules').hidden = false;
  lastInput = Date.now();   // 이때부터 60초 무반응이면 처음으로
}

/* ---------- 단축키 ---------- */

addEventListener('keydown', e => {
  if (e.shiftKey && e.key === 'Escape') return reset();

  if (e.key === 'Escape') {
    closeRules();
    closeCapture();
    closeSplit();
    closeDict();
  }

  if (e.target.tagName === 'INPUT') return;

  if (e.key === 'h') heart();
});

/* ---------- 엔딩: 규칙 확인 ---------- */

function closeRules() {
  $('rules-modal').hidden = true;
}

$('btn-show-rules').onclick = () => { $('rules-modal').hidden = false; };
$('rm-close').onclick = $('rm-ok').onclick = closeRules;
$('rules-modal').onclick = e => {
  if (e.target === $('rules-modal')) closeRules();
};
