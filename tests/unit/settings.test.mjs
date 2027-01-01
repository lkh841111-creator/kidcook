import test from 'node:test';
import assert from 'node:assert/strict';
import { basePath, createSettings } from '../../js/core/settings.js';
import { REST_MS, createRounds } from '../../js/core/rounds.js';

const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
const MIN = 60000, T0 = new Date(2026, 11, 25, 15, 0).getTime();
function make(limit = 3) {
  const s = createSettings({ storage: memory(), path: '/kidcook/' });
  s.set('limit', limit);
  const c = { t: T0 };
  return { s, c, r: createRounds(s, () => c.t) };
}

test('저장 이름에 경로가 들어가고 다른 주소의 저장분을 건드리지 않는다', () => {
  assert.equal(basePath('/kidcook/index.html'), '/kidcook/');
  assert.equal(basePath('/'), '/');
  const st = memory({ 'kidcook:/kidcook-test/': '{"limit":1}', other: 'x' });
  const s = createSettings({ storage: st, path: '/kidcook/' });
  s.set('sound', false);
  assert.equal(st.m.get('kidcook:/kidcook-test/'), '{"limit":1}');
  assert.equal(st.m.get('other'), 'x');
  assert.equal(createSettings({ storage: st, path: '/kidcook/' }).get('sound'), false);
  assert.equal(createSettings({ storage: st, path: '/kidcook-test/' }).get('limit'), 1);
});
test('깨진 값, 막힌 저장소는 기본값', () => {
  const s = createSettings({ storage: memory({ 'kidcook:/': '{"limit":99,"sound":"yes","rounds":2}' }), path: '/' });
  assert.deepEqual([s.get('limit'), s.get('sound'), s.get('rounds')], [3, true, 2]);
  assert.equal(createSettings({ storage: memory({ 'kidcook:/': '{' }), path: '/' }).get('limit'), 3);
  const no = { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); } };
  const b = createSettings({ storage: no, path: '/' }); b.set('limit', 1); assert.equal(b.get('limit'), 1);
  assert.throws(() => b.set('limit', 2)); assert.throws(() => b.set('name', 'x'));
});
test('배경음악과 요리별 판 수: 기본값, 저장, 잘못된 값', () => {
  const st = memory(), s = createSettings({ storage: st, path: '/' });
  assert.equal(s.get('music'), true); assert.deepEqual(s.get('plays'), {});
  s.patch({ music: false, plays: { pizza: 2 } });
  const t = createSettings({ storage: st, path: '/' }); assert.equal(t.get('music'), false); assert.deepEqual(t.get('plays'), { pizza: 2 });
  assert.deepEqual(createSettings({ storage: memory(), path: '/' }).get('plays'), {}, '기본값이 물들지 않는다');
  for (const v of [null, [], 3, { pizza: -1 }, { pizza: 1.5 }, { pizza: '2' }]) {
    assert.throws(() => s.set('plays', v));
    assert.deepEqual(createSettings({ storage: memory({ 'kidcook:/': JSON.stringify({ plays: v, music: 'on' }) }), path: '/' }).get('plays'), {});
  }
  assert.throws(() => s.set('music', 1));
});
test('1차 판에서 저장한 값을 그대로 읽는다', () => {
  const s = createSettings({ storage: memory({ 'kidcook:/': '{"sound":false,"limit":1,"guideSeen":true,"rounds":1,"lastDone":5}' }), path: '/' });
  assert.deepEqual([s.get('sound'), s.get('limit'), s.get('guideSeen'), s.get('rounds'), s.get('music')], [false, 1, true, 1, true]);
});
test('바뀐 값만 알린다', () => {
  const s = createSettings({ storage: memory() }); const log = []; const off = s.subscribe((k, v) => log.push([k, v]));
  s.set('sound', true); s.set('sound', false); off(); s.set('sound', true);
  assert.deepEqual(log, [['sound', false]]);
});
test('3판째에 쉬고, 30분 뒤 판 수가 0', () => {
  const { s, c, r } = make();
  assert.deepEqual([r.complete(), r.complete(), r.complete()], [false, false, true]);
  assert.ok(r.resting());
  c.t += REST_MS - 1; assert.ok(r.resting());
  c.t += 1; assert.ok(!r.resting()); assert.equal(s.get('rounds'), 0);
});
test('제한 없음과 1판', () => {
  const a = make(0); for (let i = 0; i < 9; i++) assert.equal(a.r.complete(), false);
  assert.equal(make(1).r.complete(), true);
});
test('한도 전이라도 마지막 완료 뒤 30분이 지나면 0', () => {
  const { s, c, r } = make(); r.complete(); r.complete(); c.t += REST_MS - 1; r.refresh(); assert.equal(s.get('rounds'), 2);
  c.t += 1; r.refresh(); assert.equal(s.get('rounds'), 0);
});
test('시각이 과거로 바뀌면 30분을 다시 센다', () => {
  const { c, r } = make(1); r.complete(); c.t += 29 * MIN; c.t -= 24 * 60 * MIN;
  assert.ok(r.resting()); c.t += 29 * MIN; assert.ok(r.resting()); c.t += MIN; assert.ok(!r.resting());
});
test('한 판 더: 한 판 뒤 다시 쉰다(오래 쉰 뒤에도)', () => {
  for (const limit of [1, 3]) {
    const { s, c, r } = make(limit); for (let i = 0; i < limit; i++) r.complete();
    r.endToday(); c.t += 5 * 60 * MIN; r.more();
    assert.ok(!r.resting()); assert.equal(s.get('rounds'), limit - 1); assert.equal(r.complete(), true);
  }
});
test('오늘은 끝: 다음 날 0시까지', () => {
  const { c, r } = make(1); r.complete(); r.endToday();
  c.t = new Date(2026, 11, 25, 23, 59, 59).getTime(); assert.ok(r.resting());
  c.t = new Date(2026, 11, 26, 0, 0, 0).getTime(); assert.ok(!r.resting());
});
