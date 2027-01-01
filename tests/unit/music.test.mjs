import test from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC_LEVEL, MUSIC_SR, PASSES, SONGS, SONG_NAMES, arrange, createMusic, renderSong } from '../../js/core/music.js';

test('다섯 곡: 32마디, 강박에 반음 충돌 없음, 바퀴마다 편성이 다름', () => {
  assert.deepEqual(SONG_NAMES, ['title', 'cook', 'bake', 'party', 'night']);
  for (const n of SONG_NAMES) {
    for (let p = 0; p < PASSES; p++) {
      const a = arrange(n, p), beat = new Map();
      assert.equal(a.bars, 32);
      for (const e of a.events) {
        assert.ok(e.t >= 0 && e.t < a.sec && e.v > 0 && e.v <= 1.4, `${n} ${e.t} ${e.v}`);
        if (e.strong && e.m) { const k = e.bar * 2 + Math.round(((e.t % a.barSec) / a.barSec) * 2) % 2; beat.set(k, [...(beat.get(k) ?? []), e]); }
      }
      for (const [k, list] of beat) for (const x of list) for (const y of list) assert.ok(![1, 11].includes(Math.abs(x.m - y.m) % 12), `${n} ${p}바퀴 ${k}: ${x.inst}${x.m} ${y.inst}${y.m}`);
    }
    assert.notDeepEqual(arrange(n, 0).events.map((e) => e.inst + e.m), arrange(n, 2).events.map((e) => e.inst + e.m));
  }
});
test('크기: 깨짐 없고 곡 안에서 고르며 효과음보다 작다', () => {
  for (const n of SONG_NAMES) {
    const x = renderSong(n, arrange(n).sec), W = MUSIC_SR * 4, lv = [];
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i + W <= x.length; i += W) { let e = 0; for (let k = 0; k < W; k++) e += x[i + k] ** 2; lv.push(10 * Math.log10(e / W)); }
    assert.ok(peak * MUSIC_LEVEL < 0.32, `${n} 최대 ${peak * MUSIC_LEVEL}`);
    assert.ok(Math.max(...lv) - Math.min(...lv) < 9, `${n} 크기 변화 ${Math.min(...lv)}~${Math.max(...lv)}`);
  }
});

function fake() {
  const param = () => ({ value: 1, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; }, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
  const ctx = {
    currentTime: 0, state: 'running', starts: [],
    createGain: () => ({ gain: param(), connect() {}, disconnect() { this.off = true; } }),
    createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => ({ connect() {}, start(t) { ctx.starts.push(t); }, stop() {} }),
  };
  return ctx;
}
function rig() {
  const r = { ctx: fake(), on: true, tick: null };
  r.music = createMusic({ getCtx: () => r.ctx, getOut: () => ({}), allowed: () => r.on && r.ctx.state === 'running', setTimer: (f) => { r.tick = f; return 1; }, clearTimer: () => { r.tick = null; } });
  r.run = (sec) => { for (let i = 0; i < sec / 0.07; i++) { r.ctx.currentTime += 0.07; r.tick?.(); } };
  return r;
}
test('예약은 조금 앞서 하고, 타이머가 밀려도 몰아서 울리지 않는다', () => {
  const r = rig();
  r.music.play('cook');
  r.run(2);
  assert.ok(r.ctx.starts.length > 5);
  assert.ok(r.ctx.starts.every((t) => t >= 0));
  const before = r.ctx.starts.length;
  r.ctx.currentTime += 20; // 20초 동안 타이머가 멈췄다
  r.tick();
  const burst = r.ctx.starts.slice(before);
  assert.ok(burst.length < 12, `한꺼번에 ${burst.length}개`);
  assert.ok(burst.every((t) => t >= r.ctx.currentTime), '지난 시각에 예약하지 않는다');
});
test('멈춤 뒤에는 그 마디부터, 컨텍스트가 바뀌어도 이어진다', () => {
  const r = rig();
  r.music.play('bake');
  r.run(6);
  const bar = r.music.state().bar;
  assert.ok(bar >= 2);
  r.on = false; r.music.update();
  assert.equal(r.music.state().playing, null);
  const n = r.ctx.starts.length;
  r.run(3);
  assert.equal(r.ctx.starts.length, n, '멈춘 동안 예약하지 않는다');
  r.on = true; r.music.update(); r.run(0.3);
  assert.ok(r.music.state().bar >= bar && r.music.state().bar <= bar + 1);
  r.ctx = fake(); r.run(0.5); // 소리 다시 켜기
  assert.equal(r.music.state().playing, 'bake');
  assert.ok(r.ctx.starts.length > 0);
  r.music.play('party'); r.music.play('party');
  assert.equal(r.music.state().playing, 'party');
  r.music.play(null);
  assert.equal(r.music.state().playing, null);
  assert.equal(r.tick, null);
});
test('자장가는 몇 분 뒤 사라지고 다시 시작하지 않는다', () => {
  const r = rig(), { fadeAt, fadeFor } = SONGS.night;
  r.music.play('night');
  r.run(fadeAt + fadeFor - 5);
  assert.equal(r.music.state().playing, 'night');
  r.run(10);
  assert.equal(r.music.state().playing, null);
  r.music.play('night'); r.run(2);
  assert.equal(r.music.state().playing, null);
});
