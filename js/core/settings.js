// 기기에 남기는 값은 여기 있는 것이 전부다. 저장 이름에 경로를 넣어 같은 계정의 다른 사이트와 섞이지 않게 한다.
export const DEFAULTS = {
  sound: true, ignoreMute: false, limit: 3, guideSeen: false,
  rounds: 0, lastDone: 0, restFrom: 0, restUntil: 0,
};
const time = (v) => Number.isFinite(v) && v >= 0;
const VALID = {
  sound: (v) => typeof v === 'boolean',
  ignoreMute: (v) => typeof v === 'boolean',
  limit: (v) => v === 0 || v === 1 || v === 3,
  guideSeen: (v) => typeof v === 'boolean',
  rounds: (v) => Number.isInteger(v) && v >= 0,
  lastDone: time, restFrom: time, restUntil: time,
};

export function basePath(pathname) {
  return pathname.replace(/[^/]*$/, '') || '/';
}

export function createSettings({ storage, path = '/' } = {}) {
  const key = 'kidcook:' + path;
  const data = { ...DEFAULTS };
  const subs = new Set();
  try {
    const raw = JSON.parse(storage?.getItem(key) || '{}');
    for (const k of Object.keys(DEFAULTS)) if (raw && k in raw && VALID[k](raw[k])) data[k] = raw[k];
  } catch { /* 저장이 막혀 있거나 깨졌으면 기본값 */ }
  const save = () => { try { storage?.setItem(key, JSON.stringify(data)); } catch { /* 메모리로만 */ } };
  const api = {
    key,
    get(k) { if (!(k in DEFAULTS)) throw new Error('없는 설정: ' + k); return data[k]; },
    set(k, v) { api.patch({ [k]: v }); },
    patch(obj) {
      const changed = [];
      for (const [k, v] of Object.entries(obj)) {
        if (!(k in DEFAULTS)) throw new Error('없는 설정: ' + k);
        if (!VALID[k](v)) throw new Error(`설정 값이 잘못됨: ${k}=${v}`);
        if (data[k] !== v) { data[k] = v; changed.push(k); }
      }
      if (!changed.length) return;
      save();
      for (const f of [...subs]) for (const k of changed) f(k, data[k]);
    },
    all: () => ({ ...data }),
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
  return api;
}
