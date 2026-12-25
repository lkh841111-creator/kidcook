// 오프라인 저장(부록 10장). VERSION 줄은 tools/build.mjs 가 바꾼다. 손으로 고치지 않는다.
const VERSION = 'v5-9d07bcf4';
importScripts('./sw-manifest.js'); // self.KIDCOOK = { version, files: { 경로: 내용 해시 } }

const SCOPE = new URL(self.registration.scope);
// 같은 계정의 다른 게임과 저장 공간을 함께 쓴다. 자기 경로와 완전히 같은 이름만 만들고 지운다.
const PREFIX = `kidcook:${SCOPE.pathname}:`;
const CACHE = PREFIX + VERSION;
const { files, version: LISTED } = self.KIDCOOK;
// 배포 직후 sw.js 와 목록이 다른 버전으로 섞여 오면 설치하지 않는다(쓰던 저장분을 지킨다)
if (LISTED !== VERSION) throw new Error('버전 섞임');
const urlOf = (path) => new URL(path, SCOPE).href;
const INDEX = urlOf('index.html');
const known = new Map(Object.entries(files).map(([p, h]) => [urlOf(p), h]));

async function hashOf(res) {
  const d = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
  return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}
// 브라우저 캐시를 건너뛰어 받고, 이번 버전의 내용이 맞는지 확인한다.
// 배포가 퍼지는 동안에는 옛 파일이 섞여 올 수 있다.
async function fetchFile(url, hash) {
  const res = await fetch(new Request(url, { cache: 'reload', credentials: 'same-origin' }));
  if (!res.ok || res.redirected) throw new Error(`${res.status} ${url}`);
  if ((await hashOf(res)) !== hash) throw new Error(`다른 버전의 파일 ${url}`);
  return res;
}
const mine = async () => (await caches.keys()).filter((k) => k.startsWith(PREFIX) && !k.slice(PREFIX.length).includes('/'));

async function install() {
  const cache = await caches.open(CACHE);
  const olds = await Promise.all((await mine()).filter((k) => k !== CACHE).map((k) => caches.open(k)));
  const queue = [...known];
  const work = async () => {
    for (let job; (job = queue.shift());) {
      const [url, hash] = job;
      const has = await cache.match(url);
      if (has && (await hashOf(has)) === hash) continue;
      let res = null;
      for (const o of olds) { // 바뀌지 않은 파일은 이전 버전 것을 옮겨 쓴다
        const r = await o.match(url);
        if (r && (await hashOf(r)) === hash) { res = r; break; }
      }
      await cache.put(url, res ?? (await fetchFile(url, hash)));
    }
  };
  // 하나라도 실패하면 설치 전체가 실패하고, 이전 버전이 그대로 남는다
  try { await Promise.all([1, 2, 3, 4, 5, 6].map(work)); } catch (e) { queue.length = 0; throw e; }
}

self.addEventListener('install', (e) => e.waitUntil(install()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await mine()) if (k !== CACHE) await caches.delete(k);
  // clients.claim 은 하지 않는다: 첫 방문 중에 주인이 바뀌어 새로고침되는 일이 없게
})()));

self.addEventListener('message', (e) => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data?.type === 'STATUS') {
    e.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      const have = new Set((await cache.keys()).map((r) => r.url));
      e.ports[0]?.postMessage({ version: VERSION, ready: [...known.keys()].every((u) => have.has(u)) });
    })());
  }
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  url.search = ''; url.hash = '';
  const key = url.href === SCOPE.href ? INDEX : url.href;
  if (!known.has(key)) return; // 목록에 없는 것(시험용 페이지 등)은 관여하지 않는다
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(key);
    if (hit) return hit;
    // 저장분이 지워졌으면 인터넷에서 받고 다시 채운다
    try {
      const res = await fetchFile(key, known.get(key));
      e.waitUntil(cache.put(key, res.clone()));
      return res;
    } catch {
      return fetch(key, { credentials: 'same-origin' });
    }
  })());
});
