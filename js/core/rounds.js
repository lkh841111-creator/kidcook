// 판 수와 쉬는 시간. 여기만 기기 시각(wall)으로 비교한다.
export const REST_MS = 30 * 60 * 1000;

export function createRounds(settings, wall = () => Date.now()) {
  const g = (k) => settings.get(k);
  const clear = { rounds: 0, restFrom: 0, restUntil: 0 };

  // 지금 쉬는 중인지. 부를 때마다 시각을 다시 맞춘다.
  function resting() {
    const now = wall();
    if (!g('restUntil')) return false;
    if (now < g('restFrom')) { // 시계가 과거로 바뀜: 30분을 다시 센다
      settings.patch({ restFrom: now, restUntil: now + REST_MS });
      return true;
    }
    if (now >= g('restUntil')) { settings.patch({ ...clear, lastDone: 0 }); return false; }
    return true;
  }
  // 마지막 완료 뒤 30분이 지나면 판 수를 0 으로
  function refresh() {
    if (resting()) return;
    const now = wall(), last = g('lastDone');
    if (!g('rounds')) return;
    if (last > now) settings.patch({ lastDone: now });
    else if (now - last >= REST_MS) settings.patch({ rounds: 0 });
  }
  return {
    resting, refresh,
    // 한 판 완료. 쉬어야 하면 true.
    complete() {
      refresh();
      const now = wall(), rounds = g('rounds') + 1, limit = g('limit');
      const rest = limit > 0 && rounds >= limit;
      settings.patch({ rounds, lastDone: now, ...(rest ? { restFrom: now, restUntil: now + REST_MS } : {}) });
      return rest;
    },
    more() {
      settings.patch({ ...clear, rounds: Math.max(0, g('limit') - 1), lastDone: wall() });
    },
    endToday() {
      const now = wall(), d = new Date(now);
      const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      settings.patch({ restFrom: now, restUntil: midnight });
    },
  };
}
