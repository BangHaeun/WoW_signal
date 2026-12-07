const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));

let stage = 'intro';          // intro | practice | chat | decode | ending
let run = 0;                  // 화면이 바뀌면 증가 → 늦게 도착한 응답은 버림
let ticker = null;
let busy = false;             // 판정·물체 연출 중
const lastSeen = {};
const dict = new Map();

function setStage(name) {
  stage = name;
  run++;
  clearInterval(ticker);
  const screen = name === 'decode' ? 'chat' : name;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === `s-${screen}`));
}

function countdown(sec, el, done) {
  clearInterval(ticker);
  const end = Date.now() + sec * 1000;
  const tick = () => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (!left) { clearInterval(ticker); done(); }
  };
  ticker = setInterval(tick, 200);
  tick();
}

/* ---------- 1. 인트로 ---------- */
const wave = $('wave').getContext('2d');
let amp = 8;
(function draw(t) {
  if (stage === 'intro') {
    wave.clearRect(0, 0, 900, 160);
    wave.strokeStyle = '#7cffb2';
    wave.beginPath();
    for (let x = 0; x <= 900; x += 4) {
      const envelope = Math.exp(-(((x - 450) / 160) ** 2));
      const y = 80 + Math.sin(x / 11 + t / 120) * amp * envelope + (Math.random() - .5) * 8;
      x ? wave.lineTo(x, y) : wave.moveTo(x, y);
    }
    wave.stroke();
  }
  requestAnimationFrame(draw);
})(0);

// 지능 확인 신호 2단계 (문제 내용은 임시안)
const PUZZLES = [
  { text: '지능 확인 신호 1/2\n●　●●　●●●　다음은?', options: ['●●', '●●●●', '●●●●●●'], answer: '●●●●' },
  { text: '지능 확인 신호 2/2\n2 · 3 · 5 · 7 · ?', options: ['9', '10', '11'], answer: '11' },
];

function askPuzzle(p) {
  return new Promise(resolve => {
    $('intro-text').textContent = p.text;
    $('intro-text').style.whiteSpace = 'pre-line';
    $('intro-actions').replaceChildren(...p.options.map(o => {
      const b = document.createElement('button');
      b.className = 'ghost';
      b.textContent = o;
      b.onclick = () => {
        if (o === p.answer) resolve();
        else $('intro-text').textContent = `${p.text}\n신호가 일치하지 않습니다. 다시 응답하세요.`;
      };
      return b;
    }));
  });
}

$('btn-start').onclick = async () => {
  $('intro-actions').replaceChildren();
  $('intro-text').textContent = '주파수 탐색 중…';
  for (let i = 0; i <= 20; i++) {
    $('freq').textContent = `${(1419.4 + i * 0.0528).toFixed(3)} MHz`;
    await sleep(150);
  }
  $('freq').textContent = '1420.456 MHz';
  amp = 65;
  $('intro-title').textContent = '신호 감지 완료';
  $('intro-text').textContent = '규칙적인 신호가 수신되었습니다.';
  await sleep(2500);
  for (const p of PUZZLES) await askPuzzle(p);
  $('intro-actions').replaceChildren();
  $('intro-text').textContent = '지능 확인 완료. 상대가 응답합니다.';
  await sleep(1500);
  startPractice();
};

/* ---------- 2. 외계어 변환기 ---------- */
function startPractice() {
  setStage('practice');
  $('practice-input').focus();
  countdown(CONFIG.practiceSec, $('practice-timer'), startChat);
}

$('practice-form').onsubmit = async e => {
  e.preventDefault();
  const input = $('practice-input'), button = e.target.querySelector('button');
  const text = input.value.trim();
  if (!text || input.disabled) return;
  const my = run;
  input.disabled = button.disabled = true;
  try {
    const alien = await Api.translate(text);
    if (my === run) $('practice-result').textContent = alien;
  } catch (err) {
    console.warn(err);
    if (my !== run) return;
    input.disabled = button.disabled = false;   // 실패하면 기회 유지
    $('practice-result').textContent = '신호가 불안정합니다. 다시 시도해 주세요.';
  }
};
$('btn-to-chat').onclick = () => startChat();

/* ---------- 영상 ---------- */
const video = $('video');
let videoEnd = null;

function playVideo(key) {
  videoEnd?.();
  const { src, label } = CONFIG.videos[key];
  const loop = key === 'idle';
  $('video-label').textContent = label;
  $('video-fallback').hidden = false;
  return new Promise(resolve => {
    let timer = null;
    const finish = () => {
      clearTimeout(timer);
      videoEnd = null;
      video.onended = video.onerror = video.onplaying = null;
      resolve();
    };
    const fail = () => {                          // 영상 파일이 없을 때
      clearTimeout(timer);
      if (!loop) timer = setTimeout(finish, 2500);
    };
    videoEnd = finish;
    video.loop = loop;
    video.onplaying = () => { $('video-fallback').hidden = true; };
    video.onended = finish;
    video.onerror = fail;
    video.src = src;
    video.play().catch(fail);
    if (loop) { videoEnd = null; resolve(); }
  });
}

async function react(key) {
  const my = run;
  await playVideo(key);
  if (my === run) playVideo('idle');
}

/* ---------- 채팅 · 사전 ---------- */
function addMessage(who, text, { quote, extra } = {}) {
  const div = document.createElement('div');
  div.className = `msg ${who}${extra ? ` ${extra}` : ''}`;
  if (quote) {
    const q = document.createElement('div');
    q.className = 'quote';
    quote.forEach(w => {
      const s = document.createElement('span');
      s.className = w.correct ? 'ok' : 'no';
      s.textContent = w.correct ? `${w.text} ` : `${w.text}[?] `;
      q.append(s);
    });
    div.append(q);
  }
  if (text) {
    const body = document.createElement('div');
    if (who === 'alien') body.className = 'alien';
    body.textContent = text;
    div.append(body);
  }
  $('log').append(div);
  $('log').scrollTop = $('log').scrollHeight;
  if (who === 'alien' && text) register(text);
}

function register(sentence) {
  sentence.split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean).forEach(word => {
    if (dict.has(word)) return;
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'alien';
    name.textContent = `${word} =`;
    const memo = document.createElement('input');
    memo.maxLength = 20;
    memo.setAttribute('aria-label', `${word}의 뜻 메모`);
    memo.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) memo.blur(); };
    li.append(name, memo);
    $('dict-list').append(li);
    dict.set(word, memo);
  });
}

function setBusy(value) {
  busy = value;
  $('chat-send').disabled = value;
}

function startChat() {
  if (stage !== 'practice') return;
  setStage('chat');
  setBusy(false);
  playVideo('idle');
  addMessage('system', '외계인과 연결되었습니다.');
  addMessage('alien', CONFIG.greeting);
  $('chat-input').focus();
  countdown(CONFIG.chatSec, $('chat-timer'), startDecode);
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
    if (result === 'all_correct') {
      react('happy');
      addMessage('alien', reply);
    } else if (result === 'partial') {
      react('surprised');
      addMessage('alien', reply, { quote: words });
    } else if (result === 'all_wrong') {
      react('curious');
      addMessage('alien', '', { quote: words });
      addMessage('alien', CONFIG.notUnderstood);
    } else {                                     // korean
      react('curious');
      addMessage('alien', CONFIG.notUnderstood);
    }
  } catch (err) {
    console.warn(err);
    if (my !== run) return;
    addMessage('system', '신호가 불안정합니다. 다시 보내 주세요.');
    $('chat-input').value = text;
  }
  setBusy(false);
};

/* ---------- 물체 인식 ---------- */
Api.onObject(async name => {
  const word = CONFIG.objects[name];
  const now = Date.now();
  if (!word || stage !== 'chat' || busy) return;
  if (now - (lastSeen[name] || 0) < CONFIG.objectCooldownSec * 1000) return;
  lastSeen[name] = now;
  const my = run;
  setBusy(true);
  $('show-guide').hidden = true;
  await playVideo('peek');
  if (my !== run) return;
  await playVideo(name);
  if (my !== run) return;
  addMessage('alien', word);
  playVideo('idle');
  $('show-guide').hidden = false;
  setBusy(false);
});

/* ---------- 4. 최종 미션 ---------- */
function startDecode() {
  setStage('decode');
  playVideo('idle');
  $('show-guide').hidden = true;
  $('chat-form').hidden = true;
  $('chat-timer').textContent = '';
  addMessage('system', '일반 통신이 종료되었습니다.');
  addMessage('alien', CONFIG.finalMessage, { extra: 'final' });
  $('decode-form').hidden = false;
  $('decode-input').focus();
  countdown(CONFIG.decodeSec, $('decode-timer'), () => finish(''));
}

$('decode-form').onsubmit = e => {
  e.preventDefault();
  const text = $('decode-input').value.trim();
  if (text && stage === 'decode') finish(text);
};

/* ---------- 5. 기록 ---------- */
async function finish(text) {
  setStage('ending');
  videoEnd?.();
  video.pause();
  const my = run;
  $('ending-text').textContent = '기록을 불러오는 중…';
  const success = text ? await Api.decode(text) : false;
  await sleep(2000);
  if (my !== run) return;
  const said = text || '기록 없음';
  $('ending-text').textContent = success
    ? `100년 전, 한 사람이 이 신호를 「${said}」(으)로 완벽히 해독해냈다.\n덕분에 인류는 100년 동안 그날을 위해 모든 대비를 끝낸 후 그들을 맞이할 수 있었다.`
    : `100년 전, 인류는 이 신호를 「${said}」(으)로 기록했다.\n예고를 알아차리지 못한 탓에 인류는 아무런 준비를 하지 못한 상태로 그들을 만나게 되었다.`;
  $('btn-restart').hidden = false;
  countdown(CONFIG.endingResetSec, { set textContent(_) {} }, () => location.reload());
}

// 다음 관람객: 새로고침으로 전체 초기화. 진행 요원용 Shift+Esc
$('btn-restart').onclick = () => location.reload();
addEventListener('keydown', e => { if (e.shiftKey && e.key === 'Escape') location.reload(); });
