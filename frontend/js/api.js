
const Api = (() => {
  async function post(url, body, timeoutMs = 10000) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`${url} ${res.status}`);
    return res.json();
  }

  // 최종 미션 로컬 채점: '백 년 뒤 우리는 지구에서 직접 만나게 될 것이다.' 의 세 요소
  // (100년 뒤 · 지구 · 직접 만남)가 모두 있고, 만나지 않는다는 부정이 없으면 정답
  function gradeLocally(text) {
    const t = text.replace(/[\s.,!?~'"“”‘’·…]/g, '');
    const time = /(백|100)년.{0,6}(뒤|후|지나|지난|이따|있다가)|(한|1|일)세기.{0,6}(뒤|후|지나|지난)/.test(t);
    const place = /지구/.test(t);
    const meet = /만나|만난|만날|만남|만났|대면|조우|마주/.test(t);
    const negated = /않|못만|안만|못마주|만나지못|만날수없|만나지않/.test(t);
    return time && place && meet && !negated;
  }

  return {
    recognize: image => post('/api/recognize', { image }, 15000),
    heart: image => post('/api/heart', { image }, 15000),   // → { heart: bool, score }

    judge: text => CONFIG.mock
      ? Promise.resolve(Mock.judge(text))
      : post('/api/judge', { text }),

    async translate(text) {
      if (CONFIG.mock) return Mock.translate(text);
      return (await post('/api/translate', { text })).alien;
    },

    // 서버(Gemini)는 API 키 누락·오류·응답 이상일 때도 { success: false } 를 돌려주므로
    // 서버가 실패라고 해도 로컬 규칙으로 한 번 더 확인해서, 둘 중 하나라도 맞으면 정답
    async decode(text) {
      const local = gradeLocally(text);
      if (CONFIG.mock || local) {
        console.log('[Decode] 로컬 판정:', local);
        return local;
      }
      try {
        const res = await post('/api/decode', { text }, 15000);
        console.log('[Decode] 서버 판정:', res);
        return res?.success === true || res?.success === 'true';
      } catch (e) {
        console.warn('[Decode] 서버 판정 실패, 로컬 판정 사용:', e);
        return false;
      }
    },

    onEvent(handler) {
      if (CONFIG.mock) {
        const keys = Object.keys(CONFIG.objects);
        addEventListener('keydown', e => {
          if (e.target.tagName !== 'INPUT' && keys[e.key - 1]) {
            const name = keys[e.key - 1];
            handler({
              type: 'object_detected',
              object: name,
              alien: CONFIG.objects[name],
              confidence: 0.96,
            });
          }
        });
        return;
      }

    },
  };
})();
