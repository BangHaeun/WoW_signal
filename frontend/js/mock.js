// ?mock 전용 가짜 서버. 실제 변환·판정은 backend/가 담당합니다.
const Mock = (() => {
  const CHO = 19, JUNG = 21, JONG = 28, BASE = 0xAC00, RIEUL = 5;
  const V = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
  const SPLIT = { ㅐ:'ㅏㅣ', ㅔ:'ㅓㅣ', ㅒ:'ㅑㅣ', ㅖ:'ㅕㅣ', ㅘ:'ㅗㅏ', ㅝ:'ㅜㅓ', ㅚ:'ㅗㅣ', ㅟ:'ㅜㅣ', ㅢ:'ㅡㅣ',
    // 기획서에 없는 ㅙ·ㅞ는 임시 규칙
    ㅙ:'ㅗㅐ', ㅞ:'ㅜㅔ' };
  const FLIP = { ㅏ:'ㅜ', ㅜ:'ㅏ', ㅓ:'ㅗ', ㅗ:'ㅓ', ㅑ:'ㅠ', ㅠ:'ㅑ', ㅕ:'ㅛ', ㅛ:'ㅕ', ㅣ:'ㅡ', ㅡ:'ㅣ', ㅐ:'ㅜ', ㅔ:'ㅗ' };
  const make = (c, v, j) => String.fromCharCode(BASE + (c * JUNG + V.indexOf(v)) * JONG + j);
  const parts = ch => {
    const n = ch.charCodeAt(0) - BASE;
    if (n < 0 || n >= CHO * JUNG * JONG) return null;
    return { c: Math.floor(n / (JUNG * JONG)), v: V[Math.floor(n / JONG) % JUNG], j: n % JONG };
  };
  const translate = text => [...text].map(ch => {
    const p = parts(ch);
    if (!p) return ch;
    const [a, b] = SPLIT[p.v] || p.v + p.v;
    return make(p.c, FLIP[a], 0) + make(RIEUL, FLIP[b], p.j);
  }).join('');
  const PAIRS = new Set(Object.values(SPLIT).map(([a, b]) => FLIP[a] + FLIP[b]));
  const isAlienWord = word => {
    const s = [...word.replace(/[^가-힣]/g, '')];
    if (!s.length || s.length % 2) return false;
    return s.every((ch, i) => {
      if (i % 2) return true;
      const a = parts(ch), b = parts(s[i + 1]);
      return a.j === 0 && b.c === RIEUL && (a.v === b.v || PAIRS.has(a.v + b.v));
    });
  };
  const judge = text => {
    const words = text.trim().split(/\s+/).map(w => ({ text: w, correct: isAlienWord(w) }));
    const n = words.filter(w => w.correct).length;
    if (!n) return { result: 'korean', words, reply: null };
    const result = n === words.length ? 'all_correct' : 'partial';
    return { result, words, reply: translate('반가워 지구 친구') };
  };
  return { translate, judge };
})();
