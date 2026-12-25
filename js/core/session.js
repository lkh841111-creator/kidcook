// 관찰 요약. 메모리에만 두고 저장하거나 보내지 않는다.
export function createSession() {
  let rows = new Map(), cur = null, rounds = 0;
  return {
    start(id, now) { cur = { id, from: now, assists: 0 }; },
    assist() { if (cur) cur.assists++; },
    end(now) {
      if (!cur) return;
      const r = rows.get(cur.id) ?? { id: cur.id, count: 0, lastMs: 0, totalMs: 0, lastAssists: 0, assists: 0 };
      r.count++;
      r.lastMs = Math.max(0, now - cur.from); r.totalMs += r.lastMs;
      r.lastAssists = cur.assists; r.assists += cur.assists;
      rows.set(cur.id, r);
      cur = null;
    },
    cancel() { cur = null; },
    round() { rounds++; },
    get rounds() { return rounds; },
    // [{id, count, lastMs, avgMs, totalMs, lastAssists, assists}] 단계가 처음 나온 순서
    summary: () => [...rows.values()].map((r) => ({ ...r, avgMs: r.totalMs / r.count })),
    reset() { rows = new Map(); cur = null; rounds = 0; },
  };
}
