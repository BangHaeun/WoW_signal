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
  $('dict').hidden = true;
}

function countdown(sec, el, done) {
  clearInterval(ticker);
  const end = Date.now() + sec * 1000;

  const tick = () => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    el.textContent =
      `${String(Math.floor(left / 60)).padStart(2, '0')}:` +
      `${String(left % 60).padStart(2, '0')}`;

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

  if (b.classList.contains('end-call')) reset();
  else if (b.dataset.k) {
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
        Math.random() * 190,
        3, 3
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
    CONFIG.camera !== 'browser' ||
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

let practiced = '';

$('btn-rules').onclick = () => {
  setStage('practice');
  $('practice-input').focus();
  countdown(CONFIG.practiceSec, $('practice-timer'), startChat);
};

async function typeOut(text) {
  const my = run;
  $('btn-replay').disabled = true;

  for (let i = 1; i <= text.length && my === run; i++) {
    $('practice-result').textContent = text.slice(0, i);
    await sleep(60);
  }

  $('btn-replay').disabled = false;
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

    practiced = alien;
    typeOut(alien);
  } catch (err) {
    console.warn(err);
    if (my !== run) return;

    input.readOnly = button.disabled = false;
    $('practice-result').textContent =
      '신호가 불안정합니다. 다시 시도해 주세요.';
  }
};

$('btn-replay').onclick = () => typeOut(practiced);
$('btn-to-chat').onclick = () => startChat();

/* ---------- 영상 ---------- */

const video = $('video');
let videoEnd = null;

function playVideo(key) {
  videoEnd?.();
  if (!CONFIG.videos[key]) return Promise.resolve();   // 예: idle 없음 → 마지막 프레임 유지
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

const toggleDict = () => { $('dict').hidden = !$('dict').hidden; };
$('btn-dict').onclick = $('btn-dict2').onclick = toggleDict;
$('dict-close').onclick = toggleDict;

function setBusy(value) {
  busy = value;
  $('chat-send').disabled = $('btn-object').disabled = value;
}

function startChat() {
  if (stage !== 'practice') return;

  setStage('chat');
  setBusy(true);                       // 인트로 영상 동안 입력 잠금
  const my = run;
  countdown(CONFIG.chatSec, $('chat-timer'), startDecode);
  playVideo('intro').then(() => {
    if (my !== run) return;
    setBusy(false);
    playVideo('idle');
    addMessage('alien', CONFIG.greeting);
    $('chat-input').focus();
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
    register(words.filter(w => w.correct).map(w => w.text).join(' '));   // 대화에 등장한 단어 기록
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

/* ---------- 내 영상 ---------- */

let heartScan = 0;
let heartPending = false;
let heartCooldownUntil = 0;

async function scanHeart(token) {
  let hits = 0;
  let latched = false;
  const canvas = document.createElement('canvas');
  const cam = document.querySelector('#split video.me');
  while (token === heartScan && stage === 'chat' && !$('split').hidden) {
    if (!busy && !videoEnd && !heartPending && Date.now() >= heartCooldownUntil &&
        cam?.videoWidth && stream?.getVideoTracks().some(t => t.enabled && t.readyState === 'live')) {
      heartPending = true;
      try {
        canvas.width = Math.min(640, cam.videoWidth);
        canvas.height = Math.round(canvas.width * cam.videoHeight / cam.videoWidth);
        canvas.getContext('2d').drawImage(cam, 0, 0, canvas.width, canvas.height);
        const result = await Api.recognizeHeart(canvas.toDataURL('image/jpeg', .8));
        if (token !== heartScan || stage !== 'chat' || $('split').hidden) return;
        if (busy || videoEnd || !stream?.getVideoTracks().some(t => t.enabled && t.readyState === 'live')) {
          hits = 0;
        } else if (!result.heart) {
          hits = 0;
          latched = false;
        } else if (!latched && ++hits >= 2) {
          latched = true;
          hits = 0;
          await heart();
          heartCooldownUntil = Date.now() + 5000;
        }
      } catch (err) {
        hits = 0;
        console.warn('Heart recognition:', err);
      } finally {
        heartPending = false;
      }
    } else {
      hits = 0;
    }
    await sleep(1000);
  }
}


$('my-view').onclick = () => {
  $('split-alien').prepend(video);
  $('split').hidden = false;
  if (!CONFIG.mock && CONFIG.camera === 'browser') scanHeart(++heartScan);
};

function closeSplit() {
  heartScan++;
  $('video-label').before(video);
  $('split').hidden = true;
  if (video.src) video.play().catch(() => {});
}

document.querySelector('.split-close').onclick = closeSplit;

function heart() {
  if (stage === 'chat' && !$('split').hidden && !busy) {
    return react('heart');
  }
}

/* ---------- 물체 촬영 ---------- */

let shot = null;
let delay = null;

function showCapture(taken) {
  $('shot').hidden = !taken;
  $('finder').hidden = taken;
  $('cap-done').hidden = !taken;
  $('cap-live').hidden = taken || CONFIG.camera !== 'browser';

  $('cap-guide').textContent = taken
    ? '이 사진을 외계인에게 보낼까요?'
    : CONFIG.camera !== 'browser'
      ? '지금 화면에 물건을 보여주세요'
      : stream
        ? '네모 안에 물건을 맞춰 주세요'
        : '웹캠을 사용할 수 없습니다. 진행 요원에게 알려 주세요.';

  $('cap-shoot').disabled = $('cap-delay').disabled = !stream;
}

function closeCapture() {
  clearTimeout(delay);
  $('capture').hidden = true;
}

$('btn-object').onclick = () => {
  if (busy) return;

  $('dict').hidden = true;
  $('capture').hidden = false;
  document.activeElement.blur();
  showCapture(false);
};

function shoot() {
  clearTimeout(delay);

  const cam = document.querySelector('#capture video');
  if (!cam.videoWidth) return;

  const c = el('canvas');
  c.width = cam.videoWidth;
  c.height = cam.videoHeight;

  c.getContext('2d').drawImage(cam, 0, 0);

  shot = c.toDataURL('image/jpeg', .85);
  $('shot').src = shot;

  showCapture(true);
}

$('cap-shoot').onclick = shoot;

$('cap-delay').onclick = () => {
  let n = 3;
  clearTimeout(delay);

  (function tick() {
    if (!n) return shoot();

    $('cap-guide').textContent = `${n--}초 뒤 촬영합니다`;
    delay = setTimeout(tick, 1000);
  })();
};

$('cap-retake').onclick = () => showCapture(false);
$('cap-close').onclick = closeCapture;

/* ---------- 물체 인식 결과 처리 ---------- */

// 백엔드 응답:
// { object: "doll", alien: "으린효룡", score: 0.8 }

async function showObject(pending) {
  const my = run;

  setBusy(true);
  closeCapture();

  try {
    const [result] = await Promise.all([
      pending,
      playVideo('peek'),
    ]);

    if (my !== run) return;

    const name = result?.object;
    const word = result?.alien;

    if (name && word) {
      // 해당 물체 영상이 등록된 경우에만 재생
      if (CONFIG.videos[name]) {
        await playVideo(name);
      }

      if (my !== run) return;

      // Python lang.py에서 변환한 외계어를 그대로 출력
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
    addMessage('system', '신호가 불안정합니다. 다시 보내 주세요.');
  } finally {
    if (my === run) setBusy(false);
  }
}

$('cap-send').onclick = () => {
  if (busy || !shot) return;

  addMessage('system', '물체 사진을 보냈습니다.');
  showObject(Api.recognize(shot));
};

// 서버 카메라 방식용 이벤트
Api.onEvent(msg => {
  if (msg.type === 'gesture' && msg.gesture === 'heart') {
    heart();
  }

  if (
    msg.type === 'object_detected' &&
    CONFIG.camera === 'server' &&
    stage === 'chat' &&
    !busy &&
    !$('capture').hidden
  ) {
    showObject({
      object: msg.object,
      alien: msg.alien,
    });
  }
});

/* ---------- 5. 최종 미션 ---------- */

function startDecode() {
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
    $('dict').hidden = true;
  }

  if (e.target.tagName === 'INPUT') return;

  if (
    e.code === 'Space' &&
    !$('capture').hidden &&
    !$('cap-live').hidden &&
    stream
  ) {
    e.preventDefault();
    shoot();
  }

  if (e.key === 'h') heart();
});
