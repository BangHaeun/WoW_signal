// ?mock 전용 가짜 서버. 실제 변환·판정은 backend/가 담당합니다.
const Mock = (() => {
  const CHO = 19, JUNG = 21, JONG = 28, BASE = 0xAC00, RIEUL = 5;
  const V = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
  const SPLIT = { ㅐ:'ㅜㅡ', ㅔ:'ㅗㅡ', ㅒ:'ㅠㅡ', ㅖ:'ㅛㅡ', ㅘ:'ㅓㅜ', ㅝ:'ㅏㅗ', ㅚ:'ㅓㅡ', ㅟ:'ㅏㅡ', ㅢ:'ㅣㅡ', ㅙ:'ㅓㅐ', ㅞ:'ㅏㅔ' };
  const FLIP = { ㅏ:'ㅜ', ㅜ:'ㅏ', ㅓ:'ㅗ', ㅗ:'ㅓ', ㅑ:'ㅠ', ㅠ:'ㅑ', ㅕ:'ㅛ', ㅛ:'ㅕ', ㅣ:'ㅡ', ㅡ:'ㅣ', ㅐ:'ㅐ', ㅔ:'ㅔ' };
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
  const reverse = new Map(V.map(v => {
    const [a, b] = SPLIT[v] || v + v;
    return [FLIP[a] + FLIP[b], v];
  }));
  const decodeWord = word => {
    if (!word.length || word.length % 2) return null;
    let out = '';
    for (let i = 0; i < word.length; i += 2) {
      const a = parts(word[i]), b = parts(word[i + 1]);
      if (!a || !b || a.j !== 0 || b.c !== RIEUL) return null;
      const v = reverse.get(a.v + b.v);
      if (!v) return null;
      out += make(a.c, v, b.j);
    }
    return out;
  };
  const judge = text => {
    const segments = text.trim() ? text.trim().split(/\s+/) : [];
    const decoded = segments.map(decodeWord);
    const words = segments.map((text, i) => ({ text, correct: decoded[i] !== null }));
    const success = words.filter(w => w.correct).length;
    const total = words.length;
    const ratio = total ? success / total : 0;
    const result = ratio === 1 ? 'all_correct' : success ? 'partial' : 'all_wrong';
    return { result, words, reply: decoded.map(w => w ?? '???').join(' '), ratio, success, total };
  };
  return { translate, judge };
})();
