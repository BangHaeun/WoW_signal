// ?mock 전용 가짜 서버. 실제 변환·판정은 backend/가 담당합니다.
const Mock = (() => {
  const CHO = 19, JUNG = 21, JONG = 28, BASE = 0xAC00, RIEUL = 5;
  const V = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
  // 한글 암호 변환 규칙표: ① 겹모음 분해 (뒤집기 전 상태, translate 에서 각 모음에 개별로 뒤집음)
  const SPLIT = { ㅐ:'ㅏㅣ', ㅔ:'ㅓㅣ', ㅒ:'ㅑㅣ', ㅖ:'ㅕㅣ', ㅘ:'ㅗㅏ', ㅝ:'ㅜㅓ', ㅚ:'ㅗㅣ', ㅟ:'ㅜㅣ', ㅢ:'ㅡㅣ', ㅙ:'ㅗㅐ', ㅞ:'ㅜㅔ' };
  const FLIP = { ㅏ:'ㅜ', ㅜ:'ㅏ', ㅓ:'ㅗ', ㅗ:'ㅓ', ㅑ:'ㅠ', ㅠ:'ㅑ', ㅕ:'ㅛ', ㅛ:'ㅕ', ㅣ:'ㅡ', ㅡ:'ㅣ', ㅐ:'ㅐ', ㅔ:'ㅔ' };
  const make = (c, v, j) => String.fromCharCode(BASE + (c * JUNG + V.indexOf(v)) * JONG + j);
  const parts = ch => {
    const n = ch.charCodeAt(0) - BASE;
    if (n < 0 || n >= CHO * JUNG * JONG) return null;
    return { c: Math.floor(n / (JUNG * JONG)), v: V[Math.floor(n / JONG) % JUNG], j: n % JONG };
  };
  // ② 된소리 자음은 일반 자음과 같게 (ㄲ→ㄱ, ㄸ→ㄷ, ㅃ→ㅂ, ㅆ→ㅅ, ㅉ→ㅈ)
  const PLAIN_CHO = { 1: 0, 4: 3, 8: 7, 10: 9, 13: 12 };   // 초성 번호
  const PLAIN_JONG = { 2: 1, 20: 19 };                     // 받침 ㄲ→ㄱ, ㅆ→ㅅ
  // ③ 겹받침은 하나씩 나눠 첫 글자·마지막 글자의 받침으로 (예: 닭 → 둘룩)
  const SPLIT_JONG = { 3: [1, 19], 5: [4, 22], 6: [4, 27], 9: [8, 1], 10: [8, 16], 11: [8, 17],
    12: [8, 19], 13: [8, 25], 14: [8, 26], 15: [8, 27], 18: [17, 19] };
  const JOIN_JONG = new Map(Object.entries(SPLIT_JONG).map(([j, [a, b]]) => [`${a},${b}`, +j]));
  const translate = text => [...text].map(ch => {
    const p = parts(ch);
    if (!p) return ch;
    const c = PLAIN_CHO[p.c] ?? p.c;
    const j = PLAIN_JONG[p.j] ?? p.j;
    const [j1, j2] = SPLIT_JONG[j] || [0, j];
    const [a, b] = SPLIT[p.v] || p.v + p.v;
    return make(c, FLIP[a], j1) + make(RIEUL, FLIP[b], j2);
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
      if (!a || !b || b.c !== RIEUL) return null;
      const v = reverse.get(a.v + b.v);
      if (!v) return null;
      // 첫 글자에 받침이 있으면 겹받침의 앞부분이어야 함
      const j = a.j ? JOIN_JONG.get(`${a.j},${b.j}`) : b.j;
      if (j === undefined) return null;
      out += make(a.c, v, j);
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
