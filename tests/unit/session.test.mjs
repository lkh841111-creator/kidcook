import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../../js/core/session.js';
test('단계별 시간과 곰 도움 횟수', () => {
  const s = createSession();
  s.start('prep', 0); s.assist(); s.end(4000);
  s.start('sauce', 5000); s.cancel(); s.end(9000);
  s.start('prep', 10000); s.end(12000);
  assert.deepEqual(s.summary(), [{ id: 'prep', count: 2, lastMs: 2000, totalMs: 6000, lastAssists: 0, assists: 1, avgMs: 3000 }]);
  s.round(); assert.equal(s.rounds, 1); s.reset(); assert.deepEqual([s.rounds, s.summary()], [0, []]);
});
