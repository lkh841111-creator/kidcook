// 비상용. 저장분 때문에 게임이 고장 났을 때 이 파일의 내용을 sw.js 에 그대로 덮어써서 배포한다.
// 오프라인 기능을 해제하고 자기 경로의 저장분만 지운다. 부모 설정과 판 수는 지우지 않는다.
// 고친 뒤에는 원래 sw.js 를 되돌리고 npm run build 로 새 버전 번호를 붙여 배포한다.
const PREFIX = `kidcook:${new URL(self.registration.scope).pathname}:`;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) {
    if (k.startsWith(PREFIX) && !k.slice(PREFIX.length).includes('/')) await caches.delete(k);
  }
  await self.registration.unregister();
})()));
