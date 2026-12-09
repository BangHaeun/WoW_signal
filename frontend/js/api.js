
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

  function gradeLocally(text) {
    const t = text.replace(/\s/g, '');
    return /(백|100)년(이)?(뒤|후)|(한|1|일)세기(가지난)?(뒤|후)/.test(t)
      && /지구에/.test(t)
      && /만나|만난|만날|만남|대면|조우/.test(t)
      && !/않|못만|안만/.test(t);
  }

  let mockShots = 0;

  return {
    async recognize(image) {
      if (CONFIG.mock) {
        const keys = Object.keys(CONFIG.objects);
        const name = keys[mockShots++ % keys.length];
        return {
          object: name,
          alien: CONFIG.objects[name],
        };
      }

      // 백엔드에서 물체 ID와 변환된 외계어를 함께 받음
      return await post('/api/recognize', { image }, 15000);
    },

    recognizeHeart: image => post('/api/heart', { image }, 15000),

    judge: text => CONFIG.mock
      ? Promise.resolve(Mock.judge(text))
      : post('/api/judge', { text }),

    async translate(text) {
      if (CONFIG.mock) return Mock.translate(text);
      return (await post('/api/translate', { text })).alien;
    },

    async decode(text) {
      if (!CONFIG.mock) {
        try {
          return (await post('/api/decode', { text })).success === true;
        } catch (e) {
          console.warn(e);
        }
      }
      return gradeLocally(text);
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
            });
          }
        });
        return;
      }

      // 브라우저 촬영 모드에서는 WebSocket 불필요
      if (CONFIG.camera !== 'server') return;

      const connect = () => {
        const ws = new WebSocket(
          `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/events`
        );

        ws.onmessage = e => {
          try {
            handler(JSON.parse(e.data));
          } catch (err) {
            console.warn(err);
          }
        };

        ws.onclose = () => setTimeout(connect, 2000);
      };

      connect();
    },
  };
})();
