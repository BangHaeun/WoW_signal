
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const all = sel => document.querySelectorAll(sel);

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

let lastInput = Date.now();

['pointerdown', 'keydown'].forEach(t =>
  addEventListener(t, () => { lastInput = Date.now(); })
);

setInterval(() => {
  if (
    ['arrived', 'access', 'rules'].includes(stage) &&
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

/* ---------- 1. 주파수 탐색 ---------- */

const PHASES = [
  {
    badge: 'SCANNING',
    title: '주파수 탐색 중…',
    sub: '주변 우주의 전파 신호를 분석하고 있습니다.',
    wave: 'noise',
    sec: 4,
  },
  {
    badge: 'SEARCH COMPLETE',
    title: '주파수 탐색 완료',
    sub: '중성 수소선의 주파수를 찾았습니다.',
    wave: 'slow',
    sec: 3,
    check: true,
    freq: '1420.40575',
  },
  {
    badge: 'SIGNAL DETECTED',
    title: '유효 신호 감지',
    sub: '주변 전파 신호 중 통신 가능성이 있는 신호를 찾는 중입니다.',
    wave: 'fall',
    sec: 4,
  },
  {
    badge: 'SYNCING',
    title: '송신 주파수 동기화 중…',
    sub: '상대 신호와 주파수를 맞추고 있습니다.',
    wave: 'fast',
    sec: 3,
    foot: 'SYNCHRONIZING…',
  },
  {
    badge: 'CONNECTION ESTABLISHED',
    title: '주파수 동기화 완료',
    sub: '1420.4058 MHz와 연결합니다.',
    wave: 'fast',
    sec: 3,
    foot: '외부 신호의 응답을 기다리는 중...',
    solid: true,
  },
];

const scope = $('scope').getContext('2d');
let wave = 'noise';

(function draw(t) {
  requestAnimationFrame(draw);
  if (stage !== 'search') return;

  scope.clearRect(0, 0, 760, 260);

  if (wave === 'fall') {
    for (let i = 0; i < 900; i++) {
      scope.fillStyle = 'rgba(140,224,112,.2)';
      scope.fillRect(Math.random() * 760, Math.random() * 190, 2, 2);
    }

    for (let i = 0; i < 500; i++) {
      scope.fillStyle = Math.random() < .2 ? '#e8ffe0' : '#5fae48';
      scope.fillRect(
        385 + (Math.random() - .5) * Math.random() * 60,
        Math.random() * 190, 2, 2
      );
    }
    return;
  }

  scope.strokeStyle = wave === 'noise' ? '#777' : '#8ce070';
  scope.lineWidth = 2;
  scope.beginPath();

  for (let x = 0; x <= 720; x += 4) {
    const y = 60 + (
      wave === 'noise'
        ? (Math.random() - .5) * 16
        : Math.sin(x / (wave === 'slow' ? 19 : 12.7) - t / 180)
          * (wave === 'slow' ? 24 : 34)
    );

    x ? scope.lineTo(x + 20, y) : scope.moveTo(20, y);
  }

  scope.stroke();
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

$('btn-start').onclick = async () => {
  setStage('search');
  openCamera();

  const my = run;

  for (const p of PHASES) {
    $('p-badge').textContent = p.badge;
    $('p-badge').classList.toggle('solid', !!p.solid);
    $('p-title').textContent = p.title;
    $('p-sub').textContent = p.sub;
    $('p-check').hidden = !p.check;
    $('p-foot').textContent = p.foot || '';
    $('p-freq').classList.toggle('locked', !!p.freq);
    $('p-freq').innerHTML = '';
    wave = p.wave;

    const steps = p.sec * 10;

    for (let i = 0; i < steps; i++) {
      if (p.freq) {
        $('p-freq').innerHTML = `${p.freq}<small>MHz</small>`;
      } else if (p.wave === 'noise') {
        $('p-freq').innerHTML =
          `${(1380 + 40 * i / steps).toFixed(2)}<small>MHz</small>`;
      }

      await sleep(100);
      if (my !== run) return;
    }
  }

  setStage('arrived');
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

$('btn-rules').onclick = () => {
  setStage('practice');
  $('practice-input').focus();
  countdown(CONFIG.practiceSec, $('practice-timer'), startChat);
};

async function typeOut(text) {
  const my = run;

  for (let i = 1; i <= text.length && my === run; i++) {
    $('practice-result').textContent = text.slice(0, i);
    await sleep(60);
  }
}

$('practice-form').onsubmit = async e => {
  e.preventDefault();

  const input = $('practice-input');
  const button = e.target.querySelector('button');
  const text = input.value.trim();

  if (!text || button.disabled) return;

  const my = run;
  input.readOnly = button.disabled = true;

  try {
    const alien = await Api.translate(text);
    if (my !== run) return;

    typeOut(alien);

  } catch (err) {
    console.warn(err);
    if (my !== run) return;

    input.readOnly = button.disabled = false;
    $('practice-result').textContent =
      '신호가 불안정합니다. 다시 시도해 주세요.';
  }
};

$('btn-to-chat').onclick = () => startChat();

/* ---------- 영상 ---------- */

const video = $('video');
let videoEnd = null;

function playVideo(key) {
  videoEnd?.();

  if (!CONFIG.videos[key]) return Promise.resolve();

  const { src, label } = CONFIG.videos[key];
  const loop = key === 'idle';

  video.hidden = true;
  $('video-label').textContent = '';

  return new Promise(resolve => {
    let timer = null;

    const finish = () => {
      clearTimeout(timer);
      videoEnd = null;
      video.onended = video.onerror = video.onplaying = null;
      resolve();
    };

    const fail = () => {
      clearTimeout(timer);
      if (loop) return;

      $('video-label').textContent = `[영상 자리] ${label}`;
      timer = setTimeout(finish, 2500);
    };

    videoEnd = finish;
    video.loop = loop;
    video.onplaying = () => { video.hidden = false; };
    video.onended = finish;
    video.onerror = fail;
    video.src = src;
    video.play().catch(fail);

    if (loop) {
      videoEnd = null;
      resolve();
    }
  });
}

async function react(key) {
  const my = run;
  await playVideo(key);
  if (my === run) playVideo('idle');
}

/* ---------- 4. 채팅 및 사전 ---------- */

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function addMessage(who, text, { quote, registerWords = true } = {}) {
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

    if (text) bubble.append(el('div', '', text));
    msg.append(meta, bubble);
  }

  $('log').append(msg);
  $('log').scrollTop = $('log').scrollHeight;

  if (who === 'alien' && text && registerWords) register(text);
}

function register(sentence) {
  sentence
    .split(/\s+/)
    .map(w => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
    .forEach(word => {
      if (dict.has(word)) return;

      const li = el('li');
      const memo = el('input');

      memo.maxLength = 20;
      memo.placeholder = '뜻을 추측해 적기';
      memo.setAttribute('aria-label', `${word}의 뜻 메모`);

      memo.onkeydown = e => {
        if (e.key === 'Enter' && !e.isComposing) memo.blur();
      };

      li.append(el('span', '', word), '=', memo);
      $('dict-list').append(li);
      dict.set(word, memo);
    });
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
  $('s-decode').classList.toggle('dict-open', final);
  $('dict').hidden = false;
};

$('btn-dict').onclick = $('btn-dict2').onclick = toggleDict;
$('dict-close').onclick = toggleDict;

function setBusy(value) {
  busy = value;
  $('chat-send').disabled = $('btn-object').disabled = value;
}

function startChat() {
  if (stage !== 'practice') return;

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
  const { intro, steps } = CONFIG.tutorial;
  const spot = $('tut-spot');
  const tip = $('tut-tip');
  const num = $('tut-num');
  let i = -1;   // -1 = 외계인 인사 화면

  // 외계인 인사 아래에 안내 말풍선 (figma T0)
  const card = el('div', 'msg tut');
  const bubble = el('div', 'bubble');
  bubble.append(el('b', '', intro.title), el('span', '', intro.desc));
  card.append(bubble);
  $('log').append(card);
  $('log').scrollTop = $('log').scrollHeight;

  $('chat-input').blur();
  $('tutorial').hidden = false;

  return new Promise(resolve => {
    const end = () => {
      $('tutorial').hidden = true;
      card.remove();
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

    $('tut-skip').onclick = end;
    $('tut-next').onclick = () => {
      if (++i >= steps.length) return end();
      render();
    };

    render();
  });
}

$('chat-form').onsubmit = async e => {
  e.preventDefault();

  const text = $('chat-input').value.trim();
  if (!text || busy || stage !== 'chat') return;

  const my = run;
  setBusy(true);
  $('chat-input').value = '';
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
};

/* ---------- 내 영상 및 손하트 인식 ---------- */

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

function closeCapture() {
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
  const active = () => token === objectScan && stage === 'chat' && !$('capture').hidden;
  const cameraReady = () => cam?.videoWidth && stream?.getVideoTracks().some(
    t => t.enabled && t.readyState === 'live'
  );

  let candidate = null;
  let hits = 0;
  while (active()) {
    if (!busy && !objectPending && cameraReady()) {
      objectPending = true;
      try {
        $('cap-guide').textContent = '지금 화면에 물건을 보여주세요';
        canvas.width = Math.min(640, cam.videoWidth);
        canvas.height = Math.round(canvas.width * cam.videoHeight / cam.videoWidth);
        canvas.getContext('2d').drawImage(cam, 0, 0, canvas.width, canvas.height);
        const result = await Api.recognize(canvas.toDataURL('image/jpeg', .85));
        if (!active()) return;
        console.log('[Object]', result);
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
        candidate = null;
        hits = 0;
        console.warn('[Object] 인식 오류:', err);
        $('cap-guide').textContent = '신호가 불안정합니다. 다시 시도 중…';
      } finally {
        objectPending = false;
      }
    } else if (!cameraReady()) {
      candidate = null;
      hits = 0;
      $('cap-guide').textContent = '웹캠을 사용할 수 없습니다. 카메라를 확인해 주세요.';
    }
    await sleep(1000);
  }
}

$('btn-object').onclick = () => {
  if (busy) return;
  closeDict();
  $('capture').classList.remove('done');
  $('capture').hidden = false;
  $('cap-guide').textContent = '지금 화면에 물건을 보여주세요';
  document.activeElement.blur();
  if (!CONFIG.mock) scanObject(++objectScan);
};

$('cap-close').onclick = closeCapture;

// 물체 인식 결과 처리
async function showObject(name, word, confidence) {
  const my = run;

  setBusy(true);

  // 인식 완료를 웹캠 화면에서 잠깐 보여준 뒤 채팅으로 돌아감
  if (name && word && !$('capture').hidden) {
    await markRecognized(name, word, confidence);
    if (my !== run) return;
  }

  closeCapture();
  addMessage('system', '물체를 인식했습니다.');

  try {
    await playVideo('peek');

    if (my !== run) return;

    if (name && word) {
      if (CONFIG.videos[name]) {
        await playVideo(name);
      }

      if (my !== run) return;

      addMessage('alien', word);
      playVideo('idle');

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
  dict.forEach(memo => { memo.placeholder = '탭해서 추측한 뜻 메모'; });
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

  const success = text ? await Api.decode(text) : false;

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

  setTimeout(reset, CONFIG.endingResetSec * 1000);
}

/* ---------- 단축키 ---------- */

addEventListener('keydown', e => {
  if (e.shiftKey && e.key === 'Escape') return reset();

  if (e.key === 'Escape') {
    closeCapture();
    closeSplit();
    closeDict();
  }

  if (e.target.tagName === 'INPUT') return;

  if (e.key === 'h') heart();
});
